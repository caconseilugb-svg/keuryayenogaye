import { useState, type FormEvent } from 'react'
import { useProducts } from '../lib/useProducts'
import { fcfa } from '../lib/format'
import { friendlyError } from '../lib/errors'
import { useFeedback } from '../components/feedback'
import { CATEGORIES } from '../types'

export default function CatalogPage() {
  const { products, loading, error, add, remove } = useProducts()
  const { toast, confirm } = useFeedback()
  const [name, setName] = useState('')
  const [category, setCategory] = useState<string>(CATEGORIES[0])
  const [price, setPrice] = useState('')
  const [cost, setCost] = useState('')
  const [msg, setMsg] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setMsg(null)
    try {
      await add({ name: name.trim(), category, price: Math.round(Number(price)), cost: cost === '' ? null : Math.round(Number(cost)) })
      setName('')
      setPrice('')
      setCost('')
      toast('Produit ajouté au catalogue')
    } catch (err) {
      setMsg(friendlyError((err as Error).message))
    }
  }

  async function del(id: string, label: string) {
    const ok = await confirm({
      title: 'Retirer ce produit ?',
      message: `« ${label} » quittera le catalogue. Les ventes passées sont conservées.`,
      confirmLabel: 'Retirer',
      danger: true,
    })
    if (!ok) return
    try {
      await remove(id)
    } catch (err) {
      setMsg((err as Error).message)
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <form onSubmit={submit} className="card lg:col-span-4 p-5 space-y-3">
        <h2 className="font-bold">Ajouter un produit</h2>
        <div>
          <label className="label" htmlFor="cat-name">Nom *</label>
          <input id="cat-name" className="input" required value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="cat-cat">Catégorie</label>
          <select id="cat-cat" className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="cat-price">Prix vente (FCFA) *</label>
            <input id="cat-price" className="input" type="number" inputMode="numeric" min={0} step={50} required value={price} onChange={(e) => setPrice(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="cat-cost">Coût d'achat</label>
            <input id="cat-cost" className="input" type="number" inputMode="numeric" min={0} step={50} value={cost} onChange={(e) => setCost(e.target.value)} />
          </div>
        </div>
        {msg && <p className="text-xs text-rose-600">{msg}</p>}
        <button className="btn-primary w-full" type="submit">Ajouter au catalogue</button>
      </form>

      <div className="card lg:col-span-8 overflow-hidden">
        <div className="p-5 border-b border-stone-100">
          <h2 className="font-bold">Catalogue ({products.length})</h2>
          {error && <p className="text-xs text-rose-600 mt-1">{error}</p>}
        </div>
        {loading ? (
          <p className="p-5 text-sm text-stone-500">Chargement…</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-terracotta-50/60 text-[11px] uppercase tracking-wider text-stone-500 text-left">
                  <th className="py-3 px-4">Produit</th>
                  <th className="py-3 px-4 hidden sm:table-cell">Catégorie</th>
                  <th className="py-3 px-4 text-right">Prix</th>
                  <th className="py-3 px-4 text-right hidden sm:table-cell">Coût</th>
                  <th className="py-3 px-4" />
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {products.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3 px-4 font-semibold">{p.name}</td>
                    <td className="py-3 px-4 hidden sm:table-cell text-stone-600">{p.category}</td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">{fcfa(p.price)}</td>
                    <td className="py-3 px-4 text-right hidden sm:table-cell whitespace-nowrap text-stone-500">
                      {p.cost == null ? '—' : fcfa(p.cost)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button onClick={() => del(p.id, p.name)} className="text-xs text-rose-600 hover:underline">
                        Retirer
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
