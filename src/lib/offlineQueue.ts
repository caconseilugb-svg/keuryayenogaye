import { supabase } from './supabase'
import { isNetworkError } from './errors'
import type { SaleInput } from '../types'

/**
 * File d'attente des ventes enregistrées sans réseau.
 * - Stockée sur l'appareil (localStorage), par utilisatrice.
 * - Chaque vente a son identifiant créé côté appareil : si l'envoi est répété (coupure au mauvais moment),
 *   la base refuse le doublon (code 23505) et on le considère comme déjà envoyé.
 */
export interface PendingSale {
  id: string
  user_id: string
  sold_at: string
  row: SaleInput
}

const KEY = 'kb_pending_sales'
const CHANGED = 'kb-queue-changed'
const SYNCED = 'kb-queue-synced'

let currentUser: string | null = null

/** Utilisatrice connectée (renseignée par AuthProvider) : seules ses ventes en attente sont visibles. */
export function setQueueUser(id: string | null) {
  currentUser = id
  window.dispatchEvent(new Event(CHANGED))
}
export const getQueueUser = () => currentUser

export function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  // Secours pour les très vieux navigateurs
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16)
  })
}

function readAll(): PendingSale[] {
  try {
    const raw = localStorage.getItem(KEY)
    const list = raw ? (JSON.parse(raw) as unknown) : []
    return Array.isArray(list) ? (list as PendingSale[]) : []
  } catch {
    return []
  }
}

function writeAll(list: PendingSale[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list))
  } catch {
    /* stockage plein ou bloqué : on ne peut rien faire de plus */
  }
  window.dispatchEvent(new Event(CHANGED))
}

/** Ventes en attente de l'utilisatrice connectée. */
export function getPending(): PendingSale[] {
  return readAll().filter((p) => p.user_id === currentUser)
}

export function addPending(p: PendingSale) {
  writeAll([...readAll().filter((x) => x.id !== p.id), p])
}

export function removePending(id: string) {
  writeAll(readAll().filter((p) => p.id !== id))
}

/** S'abonne aux changements de la file (retourne la fonction de désabonnement). */
export function onQueueChange(cb: () => void): () => void {
  window.addEventListener(CHANGED, cb)
  window.addEventListener('storage', cb)
  return () => {
    window.removeEventListener(CHANGED, cb)
    window.removeEventListener('storage', cb)
  }
}

/** S'abonne à « des ventes viennent d'être envoyées » (pour recharger les listes). */
export function onQueueSynced(cb: () => void): () => void {
  window.addEventListener(SYNCED, cb)
  return () => window.removeEventListener(SYNCED, cb)
}

let flushing = false

/** Envoie les ventes en attente. Renvoie le nombre de ventes envoyées. */
export async function flushPending(): Promise<number> {
  if (flushing || !currentUser || (typeof navigator !== 'undefined' && !navigator.onLine)) return 0
  flushing = true
  let sent = 0
  try {
    for (const p of getPending()) {
      const { error } = await supabase.from('sales').insert({ ...p.row, id: p.id, sold_at: p.sold_at })
      if (!error || error.code === '23505') {
        removePending(p.id)
        sent++
      } else if (isNetworkError(error.message)) {
        break // le réseau est reparti : on réessaiera plus tard
      }
      // autre refus (session expirée, etc.) : la vente reste en attente, on passe à la suivante
    }
  } finally {
    flushing = false
  }
  if (sent > 0) window.dispatchEvent(new Event(SYNCED))
  return sent
}