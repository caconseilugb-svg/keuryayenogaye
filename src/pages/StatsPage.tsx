import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { fetchExpenses, fetchSales } from '../lib/queries'
import { friendlyError } from '../lib/errors'
import { dayKey, fcfa, shortDay } from '../lib/format'
import { eachDay, MAX_DAYS, PERIOD_LABELS, pctChange, previousPeriod, resolvePeriod, type PeriodId } from '../lib/periods'
import { aggregatePeriod } from '../lib/stats'
import { buildExpensesCsv, buildSalesCsv, downloadCsv } from '../lib/csv'
import { Icon, StatCard } from '../components/ui'
import { PAYMENTS, type Expense, type Sale } from '../types'

const COLORS = ['#b3573c', '#5c7c54', '#d97706', '#7c3aed', '#0284c7', '#db2777']
const PERIODS: PeriodId[] = ['7d', '30d', 'month', 'lastmonth', 'custom']

const inDays = (iso: string, start: string, end: string) => {
  const d = dayKey(0, new Date(iso))
  return d >= start && d <= end
}

function delta(change: number | null): ReactNode {
  if (change === null) return 'Pas de comparaison'
  if (change === 0) return '= période précédente'
  return `${change > 0 ? '▲' : '▼'} ${Math.abs(change)} % vs période préc.`
}

/** Liste de barres horizontales : libellé, montant et part du total. */
function BarList({ rows, empty }: { rows: [string, number][]; empty: string }) {
  const total = rows.reduce((t, [, v]) => t + v, 0)
  if (total === 0) return <p className="text-xs text-stone-400">{empty}</p>
  return (
    <div className="space-y-3">
      {rows.map(([label, value], i) => (
        <div key={label} className="space-y-1">
          <div className="flex items-center justify-between text-xs gap-2">
            <span className="font-semibold">{label} <span className="text-stone-400 font-normal">({Math.round((value / total) * 100)} %)</span></span>
            <strong className="whitespace-nowrap">{fcfa(value)}</strong>
          </div>
          <div className="w-full h-2 bg-stone-100 rounded-full overflow-hidden">
            <div className="h-full rounded-full" style={{ width: `${(value / total) * 100}%`, background: COLORS[i % COLORS.length] }} />
          </div>
        </div>
      ))}
    </div>
  )
}

export default function StatsPage({ onOpenDay }: { onOpenDay: (day: string) => void }) {
  const [periodId, setPeriodId] = useState<PeriodId>('7d')
  const [custom, setCustom] = useState({ start: dayKey(-13), end: dayKey(0) })
  const [sortBy, setSortBy] = useState<'qty' | 'profit'>('qty')
  const [sales, setSales] = useState<Sale[]>([])
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const period = useMemo(() => resolvePeriod(periodId, custom), [periodId, custom])
  const prev = useMemo(() => previousPeriod(period), [period])

  // Une seule lecture couvre la période et la précédente (pour la comparaison)
  useEffect(() => {
    let cancelled = false
    setLoading(true)
    Promise.all([fetchSales(prev.start, period.end), fetchExpenses(prev.start, period.end)])
      .then(([s, e]) => {
        if (cancelled) return
        setSales(s)
        setExpenses(e)
        setError(null)
        setLoading(false)
      })
      .catch((err: Error) => {
        if (cancelled) return
        setError(friendlyError(err.message))
        setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [prev.start, period.end])

  const cur = useMemo(
    () =>
      aggregatePeriod(
        sales.filter((s) => inDays(s.sold_at, period.start, period.end)),
        expenses.filter((e) => e.spent_on >= period.start && e.spent_on <= period.end),
        eachDay(period),
      ),
    [sales, expenses, period],
  )
  const before = useMemo(
    () =>
      aggregatePeriod(
        sales.filter((s) => inDays(s.sold_at, prev.start, prev.end)),
        expenses.filter((e) => e.spent_on >= prev.start && e.spent_on <= prev.end),
        eachDay(prev),
      ),
    [sales, expenses, prev],
  )

  const topProducts = useMemo(
    () => [...cur.products].sort((a, b) => (sortBy === 'qty' ? b.qty - a.qty : b.profit - a.profit)).slice(0, 8),
    [cur.products, sortBy],
  )

  const maxDay = Math.max(1, ...cur.perDay.map((d) => d.total))
  const dense = period.days > 14
  const margin = cur.revenue ? Math.round((cur.grossProfit / cur.revenue) * 100) : 0

  function exportSales() {
    const rows = sales.filter((s) => inDays(s.sold_at, period.start, period.end))
    if (rows.length) downloadCsv(`keur_yaye_nogaye_ventes_${period.start}_${period.end}.csv`, buildSalesCsv(rows))
  }
  function exportExpenses() {
    const rows = expenses.filter((e) => e.spent_on >= period.start && e.spent_on <= period.end)
    if (rows.length) downloadCsv(`keur_yaye_nogaye_depenses_${period.start}_${period.end}.csv`, buildExpensesCsv(rows))
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Choix de la période */}
      <div className="card p-4 space-y-3 no-print">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap gap-1 bg-stone-200/70 p-1 rounded-xl">
            {PERIODS.map((id) => (
              <button
                key={id}
                onClick={() => setPeriodId(id)}
                className={`px-3 py-2 rounded-lg text-xs transition ${periodId === id ? 'bg-terracotta-600 text-white font-semibold shadow-sm' : 'text-stone-600'}`}
              >
                {PERIOD_LABELS[id]}
              </button>
            ))}
          </div>
          <div className="flex gap-2 ml-auto">
            <button onClick={exportSales} className="btn-ghost"><Icon name="csv" className="w-4 h-4" /> Ventes CSV</button>
            <button onClick={exportExpenses} className="btn-ghost"><Icon name="csv" className="w-4 h-4" /> Dépenses CSV</button>
          </div>
        </div>
        {periodId === 'custom' && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label htmlFor="p-start">Du</label>
            <input id="p-start" type="date" value={custom.start} max={custom.end} onChange={(e) => e.target.value && setCustom((c) => ({ ...c, start: e.target.value }))} className="px-3 py-2 rounded-xl border border-stone-200 bg-white" />
            <label htmlFor="p-end">au</label>
            <input id="p-end" type="date" value={custom.end} min={custom.start} max={dayKey(0)} onChange={(e) => e.target.value && setCustom((c) => ({ ...c, end: e.target.value }))} className="px-3 py-2 rounded-xl border border-stone-200 bg-white" />
            <span className="text-stone-400">({MAX_DAYS} jours maximum)</span>
          </div>
        )}
        <p className="text-xs text-stone-500">
          {shortDay(period.start)} {period.start.slice(0, 4)} → {shortDay(period.end)} {period.end.slice(0, 4)} · {period.days} jour(s), comparés aux {period.days} jours précédents
        </p>
      </div>

      {error && <p role="alert" className="text-sm text-rose-600 bg-rose-50 border border-rose-200 rounded-xl p-3">{error}</p>}
      {loading && <p className="text-sm text-stone-500">Chargement…</p>}

      {!loading && (
        <>
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <StatCard label="Chiffre d'affaires" value={fcfa(cur.revenue)} hint={delta(pctChange(cur.revenue, before.revenue))} icon="coins" tone="terracotta" />
            <StatCard label="Bénéfice brut" value={fcfa(cur.grossProfit)} hint={`Marge : ${margin} %`} icon="leaf" tone="karite" valueClass="text-karite-600" title="Ventes moins le coût d'achat (marge de 45 % si le coût est vide)" />
            <StatCard label="Dépenses" value={fcfa(cur.expensesTotal)} hint={delta(pctChange(cur.expensesTotal, before.expensesTotal))} icon="wallet" tone="amber" />
            <StatCard
              label="Bénéfice net"
              value={fcfa(cur.netProfit)}
              hint={delta(pctChange(cur.netProfit, before.netProfit))}
              icon="chart"
              tone="violet"
              valueClass={cur.netProfit < 0 ? 'text-rose-600' : 'text-karite-600'}
              title="Bénéfice brut moins les dépenses de la période"
            />
          </section>
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <StatCard label="Ventes" value={cur.count} hint="Lignes enregistrées" icon="sales" tone="terracotta" />
            <StatCard label="Produits vendus" value={cur.items} hint="Pots, flacons & soins" icon="bag" tone="amber" />
            <StatCard label="Panier moyen" value={fcfa(cur.avg)} hint="Par vente" icon="coins" tone="violet" />
            <StatCard label="Reste à encaisser" value={fcfa(cur.outstanding)} hint={cur.outstanding > 0 ? 'Paiements partiels' : 'Tout est encaissé'} icon="users" tone="karite" valueClass={cur.outstanding > 0 ? 'text-amber-700' : ''} />
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="card lg:col-span-7 p-5">
              <h3 className="font-bold">Chiffre d'affaires par jour</h3>
              <p className="text-xs text-stone-500 mb-4">Touchez une barre pour ouvrir le journal de ce jour</p>
              <div className="flex items-end gap-px sm:gap-1 h-56">
                {cur.perDay.map((d, i) => (
                  <button
                    key={d.day}
                    onClick={() => onOpenDay(d.day)}
                    className="flex-1 min-w-0 flex flex-col items-center justify-end h-full group"
                    title={`${d.day} : ${fcfa(d.total)}`}
                    aria-label={`${d.day} : ${fcfa(d.total)}`}
                  >
                    {!dense && <span className="text-[10px] text-stone-500 mb-1">{d.total >= 1000 ? Math.round(d.total / 1000) + 'k' : d.total}</span>}
                    <div className="w-full max-w-[42px] rounded-t-md bg-karite-500 group-hover:bg-terracotta-500 transition" style={{ height: `${Math.max(2, (d.total / maxDay) * 100)}%` }} />
                    <span className="text-[10px] font-semibold mt-2 h-3 whitespace-nowrap">{!dense ? shortDay(d.day) : i % 7 === 0 ? d.day.slice(8) + '/' + d.day.slice(5, 7) : ''}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="card lg:col-span-5 p-5">
              <h3 className="font-bold mb-1">Journées</h3>
              <p className="text-xs text-stone-500 mb-4">Ouvrez le journal complet d'un jour</p>
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {[...cur.perDay].reverse().map((d) => (
                  <button key={d.day} onClick={() => onOpenDay(d.day)} className="w-full p-3 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 flex items-center justify-between text-left">
                    <div>
                      <div className="font-bold text-xs capitalize">{shortDay(d.day)} <span className="text-stone-400 font-normal">({d.day})</span></div>
                      <p className="text-[11px] text-stone-500 mt-0.5">{d.items} soin(s) • {d.count} vente(s)</p>
                    </div>
                    <div className={`font-bold text-sm ${d.total ? 'text-terracotta-700' : 'text-stone-400'}`}>{fcfa(d.total)}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="card lg:col-span-7 p-5">
              <div className="flex items-start justify-between gap-3 mb-4">
                <div>
                  <h3 className="font-bold">Produits</h3>
                  <p className="text-xs text-stone-500">Les soins qui se vendent, et ceux qui rapportent</p>
                </div>
                <div className="flex bg-stone-200/70 p-1 rounded-xl shrink-0">
                  <button onClick={() => setSortBy('qty')} className={`px-3 py-1.5 rounded-lg text-xs ${sortBy === 'qty' ? 'bg-white font-semibold shadow-sm' : 'text-stone-600'}`}>Quantité</button>
                  <button onClick={() => setSortBy('profit')} className={`px-3 py-1.5 rounded-lg text-xs ${sortBy === 'profit' ? 'bg-white font-semibold shadow-sm' : 'text-stone-600'}`}>Bénéfice</button>
                </div>
              </div>
              {topProducts.length === 0 ? (
                <p className="text-xs text-stone-400">Aucune vente sur cette période.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-[11px] uppercase tracking-wider text-stone-500 text-left">
                        <th className="py-2 pr-3">Produit</th>
                        <th className="py-2 px-2 text-right">Qté</th>
                        <th className="py-2 px-2 text-right">CA</th>
                        <th className="py-2 pl-2 text-right">Bénéfice</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {topProducts.map((p, i) => (
                        <tr key={p.name}>
                          <td className="py-2.5 pr-3 font-semibold"><span className="text-terracotta-600 mr-1">#{i + 1}</span>{p.name}</td>
                          <td className="py-2.5 px-2 text-right">{p.qty}</td>
                          <td className="py-2.5 px-2 text-right whitespace-nowrap">{fcfa(p.revenue)}</td>
                          <td className={`py-2.5 pl-2 text-right font-bold whitespace-nowrap ${p.profit < 0 ? 'text-rose-600' : 'text-karite-600'}`}>{fcfa(p.profit)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="card lg:col-span-5 p-5">
              <h3 className="font-bold">Clientes</h3>
              <p className="text-xs text-stone-500 mb-4">Celles qui achètent le plus (nom saisi dans la vente)</p>
              {cur.customers.length === 0 ? (
                <p className="text-xs text-stone-400">Renseignez le champ « Cliente » à chaque vente pour suivre vos clientes fidèles.</p>
              ) : (
                <ul className="divide-y divide-stone-100">
                  {cur.customers.slice(0, 8).map((c) => (
                    <li key={c.name} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                      <span className="min-w-0">
                        <span className="font-semibold">{c.name}</span>
                        {c.days >= 2 && <span className="ml-2 px-2 py-0.5 rounded-full bg-karite-100 text-karite-700 text-[10px] font-semibold">Fidèle · {c.days} jours</span>}
                        <span className="block text-stone-500">{c.orders} achat(s)</span>
                      </span>
                      <strong className="whitespace-nowrap">{fcfa(c.revenue)}</strong>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="card lg:col-span-4 p-5">
              <h3 className="font-bold">Encaissements</h3>
              <p className="text-xs text-stone-500 mb-4">Montants reçus par moyen de paiement</p>
              <BarList rows={PAYMENTS.map((p) => [p, cur.payments[p]] as [string, number]).sort((a, b) => b[1] - a[1])} empty="Aucun encaissement." />
            </div>
            <div className="card lg:col-span-4 p-5">
              <h3 className="font-bold">Canal de vente</h3>
              <p className="text-xs text-stone-500 mb-4">D'où viennent vos ventes</p>
              <BarList rows={cur.channels} empty="Aucune vente." />
            </div>
            <div className="card lg:col-span-4 p-5">
              <h3 className="font-bold">Catégories</h3>
              <p className="text-xs text-stone-500 mb-4">Part du chiffre d'affaires par gamme</p>
              <BarList rows={cur.categories} empty="Aucune vente." />
            </div>
            <div className="card lg:col-span-12 p-5">
              <h3 className="font-bold">Dépenses par catégorie</h3>
              <p className="text-xs text-stone-500 mb-4">Saisissez-les dans l'onglet Dépenses</p>
              <BarList rows={cur.expensesByCategory} empty="Aucune dépense sur cette période." />
            </div>
          </div>
        </>
      )}
    </div>
  )
}