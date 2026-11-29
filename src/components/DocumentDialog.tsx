import { useEffect, useMemo, useState } from 'react'
import { fcfa } from '../lib/format'
import {
  buildDocumentPdf,
  computeTotals,
  DEFAULT_SHOP,
  docFileName,
  docNumber,
  DOC_LABEL,
  downloadPdf,
  sharePdf,
  type DocKind,
  type Shop,
} from '../lib/receipt'
import { useFeedback } from './feedback'
import { Icon } from './ui'
import type { Sale } from '../types'

const SHOP_KEY = 'kb_shop'

function loadShop(): Shop {
  try {
    const raw = localStorage.getItem(SHOP_KEY)
    if (raw) return { ...DEFAULT_SHOP, ...(JSON.parse(raw) as Partial<Shop>) }
  } catch {
    /* ignoré : valeurs par défaut */
  }
  return DEFAULT_SHOP
}

function saveShop(shop: Shop) {
  try {
    localStorage.setItem(SHOP_KEY, JSON.stringify(shop))
  } catch {
    /* ignoré */
  }
}

interface Props {
  /** Vente choisie dans le journal */
  sale: Sale
  /** Toutes les ventes du jour affiché (pour regrouper celles de la même cliente) */
  daySales: Sale[]
  onClose: () => void
}

/** Fenêtre de création d'un reçu ou d'une facture PDF à partir d'une vente. */
export default function DocumentDialog({ sale, daySales, onClose }: Props) {
  const { toast } = useFeedback()
  const [kind, setKind] = useState<DocKind>('receipt')
  const [shop, setShop] = useState<Shop>(loadShop)
  const [customer, setCustomer] = useState(sale.customer ?? '')
  const sameCustomer = useMemo(() => {
    const name = sale.customer?.trim().toLowerCase()
    return name ? daySales.filter((s) => s.customer?.trim().toLowerCase() === name) : []
  }, [sale, daySales])
  const [grouped, setGrouped] = useState(sameCustomer.length > 1)
  const [busy, setBusy] = useState(false)

  const sales = grouped && sameCustomer.length > 0 ? sameCustomer : [sale]
  const totals = computeTotals(sales)
  const data = { kind, shop, customer, sales }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const setField = (k: keyof Shop, v: string) => setShop((s) => ({ ...s, [k]: v }))

  function download() {
    saveShop(shop)
    downloadPdf(docFileName(data), buildDocumentPdf(data))
    toast(`${DOC_LABEL[kind] === 'REÇU' ? 'Reçu' : 'Facture'} téléchargé(e)`)
  }

  async function share() {
    saveShop(shop)
    setBusy(true)
    const ok = await sharePdf(docFileName(data), buildDocumentPdf(data), `${DOC_LABEL[kind]} ${docNumber(kind, sales)}`)
    setBusy(false)
    if (!ok) {
      // Partage de fichiers non pris en charge (ordinateur, vieux navigateur) : on télécharge à la place
      downloadPdf(docFileName(data), buildDocumentPdf(data))
      toast('Partage indisponible ici : le PDF a été téléchargé')
    }
  }

  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'

  return (
    <div className="fixed inset-0 z-[55] flex items-end sm:items-center justify-center bg-black/40 p-0 sm:p-4 no-print" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="doc-title"
        onClick={(e) => e.stopPropagation()}
        className="card w-full sm:max-w-md max-h-[92dvh] overflow-y-auto rounded-b-none sm:rounded-b-2xl p-5 space-y-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
      >
        <div className="flex items-center justify-between">
          <h2 id="doc-title" className="font-bold">Reçu ou facture PDF</h2>
          <button onClick={onClose} className="text-sm font-semibold text-stone-500 px-3 py-2 -mr-2" aria-label="Fermer">
            Fermer
          </button>
        </div>

        <div className="flex bg-stone-200/70 p-1 rounded-xl" role="group" aria-label="Type de document">
          {(['receipt', 'invoice'] as DocKind[]).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={kind === k}
              onClick={() => setKind(k)}
              className={`flex-1 py-2.5 rounded-lg text-sm transition ${kind === k ? 'bg-white font-semibold shadow-sm' : 'text-stone-600'}`}
            >
              {k === 'receipt' ? 'Reçu' : 'Facture'}
            </button>
          ))}
        </div>

        <div>
          <label className="label" htmlFor="doc-customer">Nom de la cliente</label>
          <input id="doc-customer" className="input" placeholder="Ex : Awa Diop" value={customer} onChange={(e) => setCustomer(e.target.value)} />
        </div>

        {sameCustomer.length > 1 && (
          <label className="flex items-center gap-3 text-sm min-h-[2.5rem] rounded-xl border border-stone-200 px-3">
            <input type="checkbox" className="w-5 h-5 accent-terracotta-600" checked={grouped} onChange={(e) => setGrouped(e.target.checked)} />
            Inclure les {sameCustomer.length} achats de {sale.customer} ce jour-là
          </label>
        )}

        <details className="rounded-xl border border-stone-200 px-3 py-2">
          <summary className="text-sm font-semibold cursor-pointer min-h-[2rem] flex items-center">Ma boutique (en-tête du document)</summary>
          <div className="space-y-3 pt-2 pb-1">
            <div>
              <label className="label" htmlFor="shop-name">Nom</label>
              <input id="shop-name" className="input" value={shop.name} onChange={(e) => setField('name', e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="shop-phone">Téléphone</label>
              <input id="shop-phone" className="input" type="tel" inputMode="tel" placeholder="+221 77 000 00 00" value={shop.phone} onChange={(e) => setField('phone', e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="shop-address">Adresse</label>
              <input id="shop-address" className="input" placeholder="Ex : Dakar, Almadies" value={shop.address} onChange={(e) => setField('address', e.target.value)} />
            </div>
            <p className="text-[11px] text-stone-500">Mémorisé sur cet appareil pour les prochains documents.</p>
          </div>
        </details>

        <div className="rounded-xl bg-cacao-900 text-white p-3.5 text-sm space-y-1">
          <div className="flex justify-between"><span className="text-stone-300">N°</span><span className="font-semibold">{docNumber(kind, sales)}</span></div>
          <div className="flex justify-between"><span className="text-stone-300">{sales.length} article(s) · Total</span><span className="font-bold text-amber-400">{fcfa(totals.total)}</span></div>
          {totals.due > 0 && <div className="flex justify-between"><span className="text-stone-300">Reste à payer</span><span className="font-semibold text-amber-300">{fcfa(totals.due)}</span></div>}
        </div>

        <div className="grid grid-cols-1 gap-2.5">
          <button type="button" onClick={download} className="btn-primary flex items-center justify-center gap-2 !py-3.5">
            <Icon name="download" className="w-5 h-5" /> Télécharger le PDF
          </button>
          {canShare && (
            <button type="button" onClick={share} disabled={busy} className="btn-ghost justify-center !py-3.5 !text-sm">
              <Icon name="share" className="w-4 h-4" /> {busy ? 'Préparation…' : 'Envoyer (WhatsApp, e-mail…)'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
