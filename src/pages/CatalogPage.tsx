import { useState, type FormEvent } from 'react'
import { LOW_STOCK, stockStatus, useProducts, type CatalogProduct } from '../lib/useProducts'
import { useFeedback } from '../components/feedback'
import { Skeleton } from '../components/ui'

/** Catalogue de stock : un produit = un nom + une quantité. Le stock baisse tout seul à chaque vente. */
export default function CatalogPage() {
  const { products, loading, error, stockReady, add, update, remove } = useProducts()
  const { toast, confirm } = useFeedback()
  const [editing, setEditing] = useState<CatalogProduct | null>(null)
  const [name, setName] = useState('')
  const [stock, setStock] = useState('')
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  const lowCount = products.filter((p) => p.stock != null && p.stock <= LOW_STOCK).length

  function reset() {
    setEditing(null)
    setName('')
    setStock('')
  }

  function startEdit(p: CatalogProduct) {
    setEditing(p)
    setName(p.name)
    setStock(p.stock == null ? '' : String(p.stock))
    setMsg(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setMsg(null)
    const label = name.trim()
    if (!label) return
    const qty = stock === '' ? null : Math.round(Number(stock))
    setSaving(true)
    try {
      if (editing) await update(editing.id, label, qty)
      else await add(label, qty)
      toast(editing ? 'Produit mis à jour' : 'Produit ajouté')
      reset()
    } catch (err) {
      setMsg((err as Error).message)
    }
    setSaving(false)
  }

  async function del(p: CatalogProduct) {
    const ok = await confirm({
      title: 'Retirer ce produit ?',
      message: `« ${p.name} » quittera le catalogue. Les ventes passées sont conservées.`,
      confirmLabel: 'Retirer',
      danger: true,
    })
    if (!ok) return
    try {
      await remove(p.id)
      if (editing?.id === p.id) reset()
      toast('Produit retiré')
    } catch (err) {
      setMsg((err as Error).message)
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <form onSubmit={submit} className="card lg:col-span-4 p-5 space-y-3">
        <h2 className="font-bold">{editing ? 'Modifier le produit' : 'Ajouter un produit'}</h2>
        <p className="text-xs text-stone-500">
          Saisissez seulement le nom et la quantité en stock. Le stock baisse tout seul à chaque vente de ce produit ; le prix se saisit au moment de la vente.
        </p>
        <div>
          <label className="label" htmlFor="cat-name">Nom du produit *</label>
          <input id="cat-name" className="input" required value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="cat-stock">Quantité en stock</label>
          <input
            id="cat-stock"
            className="input"
            type="number"
            inputMode="numeric"
            step={1}
            placeholder="Ex : 20"
            disabled={!stockReady}
            value={stock}
            onChange={(e) => setStock(e.target.value)}
          />
          <p className="text-[11px] text-stone-500 mt-1">
            {editing ? 'Après un réapprovisionnement, saisissez ici le nouveau stock total.' : 'Laissez vide si vous ne voulez pas suivre le stock de ce produit.'}
          </p>
        </div>
        {!stockReady && (
          <p role="alert" className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-2.5">
            Le suivi du stock n'est pas encore activé : exécutez le fichier <strong>supabase/migrations/003_stock.sql</strong> dans Supabase (SQL Editor), puis rechargez la page.
          </p>
        )}
        {msg && <p role="alert" className="text-xs text-rose-600">{msg}</p>}
        <button className="btn-primary w-full" type="submit" disabled={saving}>
          {saving ? 'Enregistrement…' : editing ? 'Mettre à jour' : 'Ajouter au catalogue'}
        </button>
        {editing && (
          <button type="button" onClick={reset} className="w-full text-xs font-semibold text-stone-500 py-2">
            Annuler la modification
          </button>
        )}
      </form>

      <div className="card lg:col-span-8 overflow-hidden">
        <div className="p-5 border-b border-stone-100">
          <h2 className="font-bold">Stock ({products.length} produit{products.length > 1 ? 's' : ''})</h2>
          {lowCount > 0 && <p className="text-xs font-semibold text-amber-800 mt-1">{lowCount} produit(s) en rupture ou bientôt épuisés</p>}
          {error && <p role="alert" className="text-xs text-rose-600 mt-1">{error}</p>}
        </div>
        {loading && products.length === 0 ? (
          <Skeleton rows={4} />
        ) : products.length === 0 ? (
          <p className="py-12 px-4 text-center text-sm text-stone-500">Aucun produit. Ajoutez vos produits avec leur quantité pour suivre votre stock.</p>
        ) : (
          <ul className="divide-y divide-stone-100">
            {products.map((p) => {
              const st = stockStatus(p.stock)
              const tone =
                st?.tone === 'out'
                  ? 'bg-rose-100 text-rose-800 border-rose-200'
                  : st?.tone === 'low'
                    ? 'bg-amber-100 text-amber-800 border-amber-200'
                    : 'bg-karite-100 text-karite-700 border-karite-100'
              return (
                <li key={p.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold">{p.name}</div>
                    {st ? (
                      <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${tone}`}>{st.label}</span>
                    ) : (
                      <span className="text-[11px] text-stone-400">Stock non suivi</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button onClick={() => startEdit(p)} className="text-xs font-medium text-stone-700 px-2.5 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200">Modifier</button>
                    <button onClick={() => del(p)} className="text-xs font-medium text-rose-600 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100">Retirer</button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}