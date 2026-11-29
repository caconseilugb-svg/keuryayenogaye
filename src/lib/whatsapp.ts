import { fcfa } from './format'
import type { Shop } from './receipt'

const PHONES_KEY = 'kb_customer_phones'

/** Numéros WhatsApp des clientes (nom en minuscules → numéro), mémorisés sur l'appareil. */
export function loadPhones(): Record<string, string> {
  try {
    const v = JSON.parse(localStorage.getItem(PHONES_KEY) ?? '{}') as unknown
    return v && typeof v === 'object' ? (v as Record<string, string>) : {}
  } catch {
    return {}
  }
}

export function savePhone(name: string, phone: string) {
  const all = loadPhones()
  const key = name.trim().toLowerCase()
  if (phone.trim()) all[key] = phone.trim()
  else delete all[key]
  try {
    localStorage.setItem(PHONES_KEY, JSON.stringify(all))
  } catch {
    /* ignoré */
  }
}

/** Numéro au format international sans « + » (ex. 221771234567), ou null s'il est invalide. Un numéro à 9 chiffres est considéré comme sénégalais. */
export function toWaNumber(input: string): string | null {
  let digits = input.replace(/\D/g, '')
  if (digits.startsWith('00')) digits = digits.slice(2)
  if (digits.length === 9) digits = '221' + digits
  return digits.length >= 10 && digits.length <= 15 ? digits : null
}

export interface RelanceInput {
  name: string
  due: number
  /** Noms des produits restant à payer */
  items: string[]
  shop: Shop
}

/** Message de relance prêt à envoyer. */
export function relanceMessage({ name, due, items, shop }: RelanceInput): string {
  const first = name.trim().split(/\s+/)[0]
  const unique = [...new Set(items)]
  const what = unique.length === 0 ? '' : ` (${unique.slice(0, 3).join(', ')}${unique.length > 3 ? '…' : ''})`
  const pay = [shop.wave?.trim() && `• Wave : ${shop.wave.trim()}`, shop.orange?.trim() && `• Orange Money : ${shop.orange.trim()}`].filter(Boolean)
  return [
    first ? `Bonjour ${first},` : 'Bonjour,',
    `Petit rappel : il reste ${fcfa(due)} à régler pour votre commande chez ${shop.name}${what}.`,
    ...(pay.length ? ['Vous pouvez payer par :', ...(pay as string[])] : []),
    'Merci beaucoup et à très bientôt !',
  ].join('\n')
}

/** Lien WhatsApp : vers la cliente si on a son numéro, sinon WhatsApp laisse choisir le contact. */
export function waLink(phone: string | null, text: string): string {
  return `https://wa.me/${phone ?? ''}?text=${encodeURIComponent(text)}`
}