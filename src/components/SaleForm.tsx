import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { fcfa, lineTotal } from '../lib/format'
import { previewForm } from '../lib/stats'
import Combobox from './Combobox'
import { CATEGORIES, CHANNELS, PAYMENTS, type Channel, type Payment, type Product, type Sale, type SaleInput } from '../types'

interface Form {
  name: string
  category: string
  payment: Payment
  qty: string
  price: string
  cost: string
  discount: string
  delivery: string
  customer: string
  channel: Channel | ''
  note: string
  partial: boolean
  paid: string
}

const EMPTY: Form = {
  name: '', category: CATEGORIES[0], payment: 'Wave', qty: '1', price: '', cost: '',
  discount: '', delivery: '', customer: '', channel: '', note: '', partial: false, paid: '',
}

const numText = (n: number | null | undefined) => (n ? String(n) : '')

function fromSale(s: Sale): Form {
  return {
    name: s.product_name,
    category: s.category,
    payment: s.payment,
    qty: String(s.qty),
    price: String(s.unit_price),
    cost: s.unit_cost == null ? '' : String(s.unit_cost),
    discount: numText(s.discount),
    delivery: numText(s.delivery_fee),
    customer: s.customer ?? '',
    channel: s.channel ?? '',
    note: s.note ?? '',
    partial: s.amount_paid != null,
    paid: s.amount_paid == null ? '' : String(s.amount_paid),
  }
}

/** Nombre de puces affichées avant « Voir tout » */
const QUICK_VISIBLE = 8

interface Props {
  /** Produits déjà triés (les plus vendus d'abord) */
  products: Product[]
  customers: string[]
  /** Vente en cours de modification (null = nouvelle vente) */
  editing: Sale | null
  onSubmit: (row: SaleInput, editId: string | null) => Promise<boolean>
  onCancelEdit: () => void
}

export default function SaleForm({ products, customers, editing, onSubmit, onCancelEdit }: Props) {
  const [form, setForm] = useState<Form>(EMPTY)
  const [saving, setSaving] = useState(false)
  const [quickCat, setQuickCat] = useState('ALL')
  const [showAll, setShowAll] = useState(false)

  useEffect(() => {
    setForm(editing ? fromSale(editing) : EMPTY)
  }, [editing])

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }))

  function pick(p: Product) {
    setForm((f) => ({
      ...f,
      name: p.name,
      category: p.category,
      price: String(p.price),
      cost: p.cost == null ? '' : String(p.cost),
      qty: '1',
    }))
  }

  function onNameChange(v: string) {
    const found = products.find((p) => p.name.toLowerCase() === v.trim().toLowerCase())
    if (found) pick(found)
    else set('name', v)
  }

  const productOptions = useMemo(
    () => products.map((p) => ({ value: p.name, hint: `${p.price.toLocaleString('fr-FR')} F` })),
    [products],
  )
  const customerOptions = useMemo(() => customers.map((c) => ({ value: c })), [customers])

  const { total, margin } = previewForm(form.qty, form.price, form.cost, form.discount, form.delivery)
  const paid = Math.max(0, Number(form.paid) || 0)
  const balance = form.partial ? Math.max(0, total - paid) : 0

  async function submit(e: FormEvent) {
    e.preventDefault()
    const price = Math.round(Number(form.price))
    if (!form.name.trim() || !(price >= 0)) return
    const qty = Math.max(1, parseInt(form.qty) || 1)
    const discount = Math.max(0, Math.round(Number(form.discount) || 0))
    const delivery_fee = Math.max(0, Math.round(Number(form.delivery) || 0))
    const rowTotal = lineTotal({ qty, unit_price: price, discount, delivery_fee })

    setSaving(true)
    const ok = await onSubmit(
      {
        product_name: form.name.trim(),
        category: form.category,
        qty,
        unit_price: price,
        unit_cost: form.cost === '' ? null : Math.round(Number(form.cost)),
        payment: form.payment,
        note: form.note.trim() || null,
        customer: form.customer.trim() || null,
        channel: form.channel === '' ? null : form.channel,
        discount,
        delivery_fee,
        // paiement partiel : on mémorise le montant reçu ; s'il couvre tout le total, la vente est « payée »
        amount_paid: form.partial && paid < rowTotal ? Math.round(paid) : null,
      },
      editing?.id ?? null,
    )
    setSaving(false)
    // Nouvelle vente : on garde le moyen de paiement et le canal (souvent identiques d'une vente à l'autre)
    if (ok) setForm(editing ? EMPTY : { ...EMPTY, payment: form.payment, channel: form.channel })
  }

  const byCategory = quickCat === 'ALL' ? products : products.filter((p) => p.category === quickCat)
  const quickProducts = showAll ? byCategory : byCategory.slice(0, QUICK_VISIBLE)

  return (
    <div className="space-y-4">
      {editing && (
        <div className="flex items-center justify-between rounded-xl bg-amber-50 border border-amber-200 px-3 py-2">
          <span className="text-xs font-semibold text-amber-800">Modification d'une vente</span>
          <button type="button" onClick={onCancelEdit} className="text-xs text-rose-600 font-semibold hover:underline py-1 px-2">
            Annuler
          </button>
        </div>
      )}

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider">Ajout rapide</span>
          <select
            aria-label="Filtrer l'ajout rapide par catégorie"
            value={quickCat}
            onChange={(e) => setQuickCat(e.target.value)}
            className="text-xs bg-terracotta-50 text-terracotta-700 px-2.5 py-1.5 rounded-lg border border-terracotta-100"
          >
            <option value="ALL">Tous les soins</option>
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {quickProducts.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => pick(p)}
              className={`min-h-[3.25rem] px-3 py-2 rounded-xl border text-left active:scale-[0.98] transition ${
                form.name === p.name ? 'bg-terracotta-100 border-terracotta-500' : 'bg-terracotta-50/70 border-stone-200 hover:bg-terracotta-100'
              }`}
            >
              <span className="block text-xs font-medium leading-snug line-clamp-2">{p.name}</span>
              <span className="block text-xs font-bold text-terracotta-700 mt-0.5">{p.price.toLocaleString('fr-FR')} F</span>
            </button>
          ))}
        </div>
        {byCategory.length > QUICK_VISIBLE && (
          <button type="button" onClick={() => setShowAll((v) => !v)} className="w-full text-xs font-semibold text-terracotta-700 py-2">
            {showAll ? 'Voir moins' : `Voir tout (${byCategory.length})`}
          </button>
        )}
      </div>

      <form onSubmit={submit} className="space-y-3.5">
        <div>
          <label className="label" htmlFor="sale-name">Produit cosmétique *</label>
          <Combobox
            id="sale-name"
            required
            placeholder="Tapez pour chercher un produit…"
            value={form.name}
            onChange={onNameChange}
            onSelect={(o) => {
              const p = products.find((x) => x.name === o.value)
              if (p) pick(p)
            }}
            options={productOptions}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="sale-cat">Catégorie</label>
            <select id="sale-cat" className="input" value={form.category} onChange={(e) => set('category', e.target.value)}>
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="sale-pay">Paiement</label>
            <select id="sale-pay" className="input" value={form.payment} onChange={(e) => set('payment', e.target.value as Payment)}>
              {PAYMENTS.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="sale-qty">Quantité *</label>
            <div className="flex">
              <button type="button" aria-label="Diminuer la quantité" onClick={() => set('qty', String(Math.max(1, (parseInt(form.qty) || 1) - 1)))} className="px-4 bg-stone-100 border border-r-0 border-stone-200 rounded-l-xl font-bold text-lg">-</button>
              <input id="sale-qty" type="number" inputMode="numeric" min={1} required value={form.qty} onChange={(e) => set('qty', e.target.value)} className="w-full min-w-0 text-center border border-stone-200 bg-stone-50 text-base font-semibold focus:outline-none" />
              <button type="button" aria-label="Augmenter la quantité" onClick={() => set('qty', String((parseInt(form.qty) || 0) + 1))} className="px-4 bg-stone-100 border border-l-0 border-stone-200 rounded-r-xl font-bold text-lg">+</button>
            </div>
          </div>
          <div>
            <label className="label" htmlFor="sale-price">Prix vente (FCFA) *</label>
            <input id="sale-price" className="input" type="number" inputMode="numeric" min={0} step={50} required value={form.price} onChange={(e) => set('price', e.target.value)} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="sale-discount">Remise (FCFA)</label>
            <input id="sale-discount" className="input" type="number" inputMode="numeric" min={0} step={50} placeholder="0" value={form.discount} onChange={(e) => set('discount', e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="sale-delivery">Livraison facturée</label>
            <input id="sale-delivery" className="input" type="number" inputMode="numeric" min={0} step={50} placeholder="0" value={form.delivery} onChange={(e) => set('delivery', e.target.value)} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="sale-customer">Cliente</label>
            <Combobox id="sale-customer" placeholder="Ex : Awa" value={form.customer} onChange={(v) => set('customer', v)} options={customerOptions} />
          </div>
          <div>
            <label className="label" htmlFor="sale-channel">Canal de vente</label>
            <select id="sale-channel" className="input" value={form.channel} onChange={(e) => set('channel', e.target.value as Channel | '')}>
              <option value="">— Non précisé —</option>
              {CHANNELS.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="sale-cost">Coût d'achat</label>
            <input id="sale-cost" className="input" type="number" inputMode="numeric" min={0} step={50} placeholder="Optionnel" value={form.cost} onChange={(e) => set('cost', e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="sale-note">Note</label>
            <input id="sale-note" className="input" placeholder="Ex : livraison Almadies" value={form.note} onChange={(e) => set('note', e.target.value)} />
          </div>
        </div>

        <div className="rounded-xl border border-stone-200 p-3 space-y-2.5">
          <label className="flex items-center gap-3 text-sm font-medium min-h-[2.5rem]">
            <input type="checkbox" className="w-5 h-5 accent-terracotta-600" checked={form.partial} onChange={(e) => set('partial', e.target.checked)} />
            Paiement partiel (reste à payer)
          </label>
          {form.partial && (
            <div>
              <label className="label" htmlFor="sale-paid">Déjà payé (FCFA)</label>
              <input id="sale-paid" className="input" type="number" inputMode="numeric" min={0} step={50} placeholder="Ex : 2000" value={form.paid} onChange={(e) => set('paid', e.target.value)} />
              {balance > 0 && <p className="text-xs font-semibold text-amber-700 mt-1.5">Reste à payer : {fcfa(balance)}</p>}
            </div>
          )}
        </div>

        {/* Total + bouton restent visibles en bas du panneau quand on fait défiler */}
        <div className="sticky bottom-0 -mx-5 px-5 pt-3 pb-1 bg-white/95 backdrop-blur border-t border-stone-100 space-y-2.5">
          <div className="bg-cacao-900 text-white rounded-xl p-3.5 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs text-stone-300">Total à encaisser :</span>
              <span className="text-lg font-bold text-amber-400">{fcfa(total)}</span>
            </div>
            <div className="flex items-center justify-between border-t border-stone-700 pt-1.5 text-[11px]">
              <span className="text-stone-400">Bénéfice estimé :</span>
              <span className="font-semibold text-emerald-400">
                {margin >= 0 ? '+' : ''}
                {fcfa(margin)}
              </span>
            </div>
          </div>
          <button type="submit" disabled={saving} className="btn-primary w-full !py-3.5 !text-base">
            {saving ? 'Enregistrement…' : editing ? 'Mettre à jour la vente' : 'Encaisser la vente'}
          </button>
        </div>
      </form>
    </div>
  )
}
