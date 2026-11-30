import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { fcfa, lineTotal } from '../lib/format'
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

/** Un produit déjà saisi dans la commande en cours (panier) */
interface CartLine {
  name: string
  category: string
  qty: number
  price: number
  cost: number | null
  discount: number
}

const cartLineTotal = (l: CartLine) => Math.max(0, l.qty * l.price - l.discount)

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
  /** Produits déjà vendus récemment (les plus vendus d'abord), proposés pour aller plus vite */
  products: Product[]
  customers: string[]
  /** Vente en cours de modification (null = nouvelle vente) */
  editing: Sale | null
  onSubmit: (row: SaleInput, editId: string | null) => Promise<boolean>
  /** Enregistre plusieurs produits d'un coup (une commande complète) */
  onSubmitMany: (rows: SaleInput[]) => Promise<boolean>
  onCancelEdit: () => void
}

export default function SaleForm({ products, customers, editing, onSubmit, onSubmitMany, onCancelEdit }: Props) {
  const [form, setForm] = useState<Form>(EMPTY)
  const [saving, setSaving] = useState(false)
  const [quickCat, setQuickCat] = useState('ALL')
  const [showAll, setShowAll] = useState(false)
  const [cart, setCart] = useState<CartLine[]>([])

  useEffect(() => {
    setForm(editing ? fromSale(editing) : EMPTY)
    setCart([])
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

  // Produit en cours de saisie (compte seulement s'il a un nom et un prix)
  const hasCurrent = form.name.trim() !== '' && form.price !== ''
  const currentLine: CartLine | null = hasCurrent
    ? {
        name: form.name.trim(),
        category: form.category,
        qty: Math.max(1, parseInt(form.qty) || 1),
        price: Math.max(0, Math.round(Number(form.price) || 0)),
        cost: form.cost === '' ? null : Math.max(0, Math.round(Number(form.cost) || 0)),
        discount: Math.max(0, Math.round(Number(form.discount) || 0)),
      }
    : null
  const lines = currentLine ? [...cart, currentLine] : cart
  const delivery = Math.max(0, Math.round(Number(form.delivery) || 0))
  // La livraison est facturée une seule fois pour toute la commande
  const total = lines.reduce((t, l) => t + cartLineTotal(l), 0) + (lines.length > 0 ? delivery : 0)
  const paid = Math.max(0, Number(form.paid) || 0)
  const balance = form.partial ? Math.max(0, total - paid) : 0
  const multi = !editing && lines.length > 1

  /** Garde le produit en cours dans la commande et prépare la saisie du suivant (même cliente). */
  function addToCart() {
    if (!currentLine) return
    setCart((c) => [...c, currentLine])
    setForm((f) => ({ ...f, name: '', category: CATEGORIES[0], qty: '1', price: '', cost: '', discount: '' }))
    document.getElementById('sale-name')?.focus()
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (lines.length === 0) return
    const common = {
      payment: form.payment,
      note: form.note.trim() || null,
      customer: form.customer.trim() || null,
      channel: form.channel === '' ? null : form.channel,
    }
    // Paiement partiel : l'argent reçu est réparti sur les produits dans l'ordre, le reste est « à payer »
    let remaining = form.partial ? Math.round(paid) : 0
    const rows: SaleInput[] = lines.map((l, i) => {
      const delivery_fee = i === 0 ? delivery : 0
      const rowTotal = lineTotal({ qty: l.qty, unit_price: l.price, discount: l.discount, delivery_fee })
      let amount_paid: number | null = null
      if (form.partial && total > paid) {
        const part = Math.min(remaining, rowTotal)
        remaining -= part
        amount_paid = part >= rowTotal ? null : part
      }
      return {
        ...common,
        product_name: l.name,
        category: l.category,
        qty: l.qty,
        unit_price: l.price,
        unit_cost: l.cost,
        discount: l.discount,
        delivery_fee,
        amount_paid,
      }
    })

    setSaving(true)
    const ok = editing ? await onSubmit(rows[0], editing.id) : rows.length === 1 ? await onSubmit(rows[0], null) : await onSubmitMany(rows)
    setSaving(false)
    if (!ok) return
    setCart([])
    // Nouvelle vente : on garde le moyen de paiement et le canal (souvent identiques d'une vente à l'autre)
    setForm(editing ? EMPTY : { ...EMPTY, payment: form.payment, channel: form.channel })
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

      {products.length > 0 && (
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider">Déjà vendus</span>
          <select
            aria-label="Filtrer les produits déjà vendus par catégorie"
            value={quickCat}
            onChange={(e) => setQuickCat(e.target.value)}
            className="text-xs bg-terracotta-50 text-terracotta-700 px-2.5 py-1.5 rounded-lg border border-terracotta-100"
          >
            <option value="ALL">Toutes catégories</option>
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
      )}

      <form onSubmit={submit} className="space-y-3.5">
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
        {cart.length > 0 && (
          <div className="rounded-xl border border-terracotta-100 bg-terracotta-50/50 p-3 space-y-2">
            <p className="text-xs font-bold text-terracotta-700">
              Commande{form.customer.trim() ? ` de ${form.customer.trim()}` : ''} · {cart.length} produit(s) déjà ajouté(s)
            </p>
            <ul className="divide-y divide-terracotta-100">
              {cart.map((l, i) => (
                <li key={i} className="flex items-center justify-between gap-2 py-1.5 text-xs">
                  <span className="min-w-0 truncate">
                    <span className="font-semibold">{l.name}</span> <span className="text-stone-500">× {l.qty}</span>
                  </span>
                  <span className="flex items-center gap-1 shrink-0">
                    <strong>{fcfa(cartLineTotal(l))}</strong>
                    <button
                      type="button"
                      onClick={() => setCart((c) => c.filter((_, k) => k !== i))}
                      aria-label={`Retirer ${l.name} de la commande`}
                      className="text-rose-600 font-bold px-2.5 py-1.5 rounded-lg hover:bg-rose-50"
                    >
                      ×
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div>
          <label className="label" htmlFor="sale-name">Produit vendu *</label>
          <Combobox
            id="sale-name"
            required={cart.length === 0}
            placeholder="Nom du produit vendu"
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
            <input id="sale-price" className="input" type="number" inputMode="numeric" min={0} step={50} required={cart.length === 0 || form.name.trim() !== ''} value={form.price} onChange={(e) => set('price', e.target.value)} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="sale-discount">Remise (FCFA)</label>
            <input id="sale-discount" className="input" type="number" inputMode="numeric" min={0} step={50} placeholder="0" value={form.discount} onChange={(e) => set('discount', e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="sale-delivery">Livraison (commande)</label>
            <input id="sale-delivery" className="input" type="number" inputMode="numeric" min={0} step={50} placeholder="0" value={form.delivery} onChange={(e) => set('delivery', e.target.value)} />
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

        {!editing && (
          <button
            type="button"
            onClick={addToCart}
            disabled={!currentLine}
            className="btn-ghost w-full justify-center !py-3 !text-sm !text-terracotta-700 border-dashed disabled:opacity-50"
          >
            + Ajouter ce produit et en saisir un autre
          </button>
        )}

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
          <div className="bg-cacao-900 text-white rounded-xl p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs text-stone-300">{multi ? `Total de la commande (${lines.length} produits) :` : 'Total à encaisser :'}</span>
              <span className="text-lg font-bold text-amber-400">{fcfa(total)}</span>
            </div>
          </div>
          <button type="submit" disabled={saving} className="btn-primary w-full !py-3.5 !text-base">
            {saving ? 'Enregistrement…' : editing ? 'Mettre à jour la vente' : multi ? `Encaisser les ${lines.length} produits` : 'Encaisser la vente'}
          </button>
        </div>
      </form>
    </div>
  )
}