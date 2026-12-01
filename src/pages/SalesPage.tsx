import { useEffect, useMemo, useState } from 'react'
import { useSales } from '../lib/useSales'
import { useSalesHistory } from '../lib/useSalesHistory'
import { LOW_STOCK, stockStatus, useProducts } from '../lib/useProducts'
import { buildSalesCsv, downloadCsv } from '../lib/csv'
import { computeDayStats } from '../lib/stats'
import { dayKey, fcfa, lineTotal, readableDate } from '../lib/format'
import { Icon, StatCard } from '../components/ui'
import { useFeedback } from '../components/feedback'
import SaleForm from '../components/SaleForm'
import SalesJournal from '../components/SalesJournal'
import DocumentDialog from '../components/DocumentDialog'
import type { Product, Sale, SaleInput } from '../types'

export default function SalesPage({ initialDay }: { initialDay: string | null }) {
  const [day, setDay] = useState(initialDay ?? dayKey(0))
  const [editing, setEditing] = useState<Sale | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [docSale, setDocSale] = useState<Sale | null>(null)

  const { toast } = useFeedback()
  const { products: sold, customers, reload: reloadHistory } = useSalesHistory()
  const { products: catalog, reload: reloadCatalog } = useProducts()

  // Suggestions : produits déjà vendus (les plus vendus d'abord, avec les prix du catalogue s'il y en a), puis les autres produits du catalogue
  const products = useMemo<Product[]>(() => {
    const byName = new Map(catalog.map((p) => [p.name.trim().toLowerCase(), p]))
    const seen = new Set<string>()
    const list: Product[] = []
    for (const p of sold) {
      const key = p.name.trim().toLowerCase()
      seen.add(key)
      list.push(byName.get(key) ?? p)
    }
    for (const p of catalog) if (!seen.has(p.name.trim().toLowerCase())) list.push(p)
    return list
  }, [sold, catalog])
  const { sales, loading, error, clearError, save, saveMany, softDelete, restore, settle } = useSales(day)
  const stats = useMemo(() => computeDayStats(sales), [sales])

  // Le stock change à chaque vente ajoutée, modifiée, supprimée ou envoyée après une coupure : on relit le catalogue
  const salesKey = `${sales.length}-${sales.reduce((t, s) => t + s.qty, 0)}`
  useEffect(() => {
    reloadCatalog()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [salesKey])

  /** « Stock restant : Beurre 8 · Huile 2 » pour les produits suivis parmi ceux qui viennent d'être vendus. */
  async function stockNote(names: string[]): Promise<string> {
    const fresh = await reloadCatalog()
    const parts: string[] = []
    for (const name of new Set(names.map((n) => n.trim().toLowerCase()))) {
      const p = fresh.find((x) => x.name.trim().toLowerCase() === name)
      if (p && p.stock != null) parts.push(`${p.name} : ${p.stock <= 0 ? 'rupture' : p.stock}`)
    }
    return parts.length ? ` — Stock restant : ${parts.join(' · ')}` : ''
  }

  const lowStock = catalog.filter((p) => p.stock != null && p.stock <= LOW_STOCK)

  // Une erreur (suppression refusée, réseau…) est aussi annoncée par un message flottant : le bandeau du haut peut être hors de vue
  useEffect(() => {
    if (!error) return
    toast(error, { tone: 'error' })
    const t = setTimeout(clearError, 6000)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [error])

  // Téléphone : le formulaire est un panneau plein écran ; on bloque le défilement de la page derrière
  useEffect(() => {
    if (!sheetOpen) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSheetOpen(false)
        setEditing(null)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previous
      window.removeEventListener('keydown', onKey)
    }
  }, [sheetOpen])

  async function handleSubmit(row: SaleInput, editId: string | null) {
    const ok = await save(row, editId)
    if (ok) {
      const note = ok === true ? await stockNote([row.product_name]) : ''
      toast(
        ok === 'queued'
          ? `Vente gardée sur ce téléphone · ${fcfa(lineTotal(row))} — envoi dès le retour du réseau`
          : editId
            ? `Vente mise à jour${note}`
            : `Vente enregistrée · ${fcfa(lineTotal(row))}${note}`,
      )
      setEditing(null)
      setSheetOpen(false)
      reloadHistory()
    }
    return Boolean(ok)
  }

  async function handleSubmitMany(rows: SaleInput[]) {
    const ok = await saveMany(rows)
    if (ok) {
      const sum = rows.reduce((t, r) => t + lineTotal(r), 0)
      const note = ok === true ? await stockNote(rows.map((r) => r.product_name)) : ''
      toast(
        ok === 'queued'
          ? `${rows.length} produits gardés sur ce téléphone · ${fcfa(sum)} — envoi dès le retour du réseau`
          : `${rows.length} produits enregistrés · ${fcfa(sum)}${note}`,
      )
      setEditing(null)
      setSheetOpen(false)
      reloadHistory()
    }
    return Boolean(ok)
  }

  function handleEdit(s: Sale) {
    setEditing(s)
    setSheetOpen(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function closeSheet() {
    setSheetOpen(false)
    setEditing(null)
  }

  async function handleDelete(s: Sale) {
    if (!(await softDelete(s.id))) return
    if (editing?.id === s.id) closeSheet()
    toast(`« ${s.product_name} » supprimée`, { actionLabel: 'Annuler', onAction: () => restore(s.id) })
  }

  async function handleSettle(s: Sale) {
    if (await settle(s.id)) toast(`Solde encaissé · ${s.product_name}`)
  }

  function exportCSV() {
    if (sales.length === 0) return
    downloadCsv(`keur_yaye_nogaye_${day}.csv`, buildSalesCsv(sales))
  }

  const today = dayKey(0)
  const yesterday = dayKey(-1)
  const badge = day === today ? "Aujourd'hui" : day === yesterday ? 'Hier' : 'Archive'

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* En-tête jour + sélecteur */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div>
          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-terracotta-100 text-terracotta-700">{badge}</span>
          <h2 className="text-xl sm:text-2xl font-extrabold mt-1.5 capitalize tracking-tight">{readableDate(day)}</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2 no-print">
          <div className="flex bg-stone-200/70 p-1 rounded-xl">
            <button onClick={() => setDay(yesterday)} className={`px-3 py-2 rounded-lg text-xs transition ${day === yesterday ? 'bg-white font-semibold shadow-sm' : 'text-stone-600'}`}>Hier</button>
            <button onClick={() => setDay(today)} className={`px-3 py-2 rounded-lg text-xs transition ${day === today ? 'bg-terracotta-600 text-white font-semibold shadow-sm' : 'text-stone-600'}`}>Aujourd'hui</button>
          </div>
          <input aria-label="Choisir une date" type="date" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} className="px-3 py-2 rounded-xl border border-stone-200 text-xs bg-white" />
          <button onClick={exportCSV} className="btn-ghost"><Icon name="csv" className="w-4 h-4" /> CSV</button>
          <button onClick={() => window.print()} className="btn-ghost"><Icon name="print" className="w-4 h-4" /> Rapport</button>
        </div>
      </div>

      {error && <p role="alert" className="text-sm text-rose-600 bg-rose-50 border border-rose-200 rounded-xl p-3">{error}</p>}

      {/* Cartes stats */}
      {lowStock.length > 0 && (
        <div role="status" className="no-print rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <strong className="font-bold">Stock à surveiller : </strong>
          {lowStock.map((p) => `${p.name} (${stockStatus(p.stock)?.tone === 'out' ? 'rupture' : p.stock})`).join(' · ')}
        </div>
      )}

      <section className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        <div className="col-span-2 lg:col-span-1 h-full">
          <StatCard
            featured
            label="Chiffre d'affaires"
            value={fcfa(stats.revenue)}
            hint={stats.topPayment ? `Top : ${stats.topPayment}` : 'Aucune vente'}
            icon="coins"
            tone="terracotta"
          />
        </div>
        <StatCard label="Produits vendus" value={stats.items} hint="Pots, flacons & soins" icon="bag" tone="amber" />
        <div className="lg:col-span-1 h-full">
        <StatCard
          label="Reste à encaisser"
          value={fcfa(stats.outstanding)}
          hint={stats.outstanding > 0 ? 'Paiements partiels' : 'Tout est encaissé'}
          icon="users"
          tone="violet"
          valueClass={stats.outstanding > 0 ? 'text-amber-700' : ''}
        />
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Fond sombre derrière le panneau (téléphone / tablette) */}
        {sheetOpen && <div className="lg:hidden fixed inset-0 z-40 bg-black/40 no-print" onClick={closeSheet} aria-hidden="true" />}

        {/* Ordinateur : colonne fixe. Téléphone : panneau qui monte du bas. */}
        <div
          role={sheetOpen ? 'dialog' : undefined}
          aria-label="Enregistrer une vente"
          className={`${
            sheetOpen
              ? 'fixed inset-x-0 bottom-0 z-40 max-h-[92dvh] overflow-y-auto rounded-t-3xl bg-white shadow-2xl pb-[calc(1.25rem+env(safe-area-inset-bottom))]'
              : 'hidden'
          } lg:block lg:static lg:z-auto lg:max-h-none lg:overflow-visible lg:rounded-2xl lg:col-span-4 card p-5 no-print`}
        >
          <div className="flex items-center justify-between border-b border-stone-100 pb-3 mb-4">
            <h3 className="font-bold">{editing ? 'Modifier la vente' : 'Enregistrer une vente'}</h3>
            <button onClick={closeSheet} className="lg:hidden text-sm font-semibold text-stone-500 px-3 py-2 -mr-2" aria-label="Fermer le formulaire">
              Fermer
            </button>
          </div>
          <SaleForm
            products={products}
            customers={customers}
            editing={editing}
            onSubmit={handleSubmit}
            onSubmitMany={handleSubmitMany}
            onCancelEdit={closeSheet}
          />
        </div>

        <SalesJournal sales={sales} stats={stats} loading={loading} onEdit={handleEdit} onDelete={handleDelete} onSettle={handleSettle} onDocument={setDocSale} />

        {docSale && <DocumentDialog sale={docSale} daySales={sales} onClose={() => setDocSale(null)} />}
      </div>

      {/* Bouton « + Vente » : toujours sous le pouce sur téléphone et tablette */}
      {!sheetOpen && (
        <button
          onClick={() => setSheetOpen(true)}
          className="lg:hidden no-print fixed z-30 right-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] flex items-center gap-2 pl-4 pr-5 py-3.5 rounded-full btn-primary shadow-xl"
          aria-label="Enregistrer une vente"
        >
          <Icon name="plus" className="w-5 h-5" /> Vente
        </button>
      )}
    </div>
  )
}