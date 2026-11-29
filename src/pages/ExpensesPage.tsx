import { useMemo, useState, type FormEvent } from 'react'
import { useExpenses } from '../lib/useExpenses'
import { buildExpensesCsv, downloadCsv } from '../lib/csv'
import { dayKey, fcfa } from '../lib/format'
import { Icon } from '../components/ui'
import { useFeedback } from '../components/feedback'
import { EXPENSE_CATEGORIES, type ExpenseCategory } from '../types'

/** Premier et dernier jour d'un mois « YYYY-MM » */
function monthBounds(month: string) {
  const [y, m] = month.split('-').map(Number)
  return { start: `${month}-01`, end: dayKey(0, new Date(y, m, 0)) }
}

export default function ExpensesPage() {
  const { toast, confirm } = useFeedback()
  const [month, setMonth] = useState(dayKey(0).slice(0, 7))
  const { start, end } = useMemo(() => monthBounds(month), [month])
  const { expenses, loading, error, add, remove } = useExpenses(start, end)

  const [date, setDate] = useState(dayKey(0))
  const [category, setCategory] = useState<ExpenseCategory>('Livraison')
  const [label, setLabel] = useState('')
  const [amount, setAmount] = useState('')
  const [saving, setSaving] = useState(false)

  const total = expenses.reduce((t, e) => t + e.amount, 0)
  const byCat = EXPENSE_CATEGORIES.map((c) => [c, expenses.filter((e) => e.category === c).reduce((t, e) => t + e.amount, 0)] as const).filter(([, v]) => v > 0)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const value = Math.round(Number(amount))
    if (!label.trim() || !(value > 0)) return
    setSaving(true)
    try {
      await add({ spent_on: date, category, label: label.trim(), amount: value })
      setLabel('')
      setAmount('')
      toast(`Dépense enregistrée · ${fcfa(value)}`)
    } catch (err) {
      toast((err as Error).message, { tone: 'error' })
    }
    setSaving(false)
  }

  async function del(id: string, name: string) {
    const ok = await confirm({ title: 'Supprimer cette dépense ?', message: `« ${name} » sera retirée définitivement.`, confirmLabel: 'Supprimer', danger: true })
    if (!ok) return
    try {
      await remove(id)
    } catch (err) {
      toast((err as Error).message, { tone: 'error' })
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <form onSubmit={submit} className="card lg:col-span-4 p-5 space-y-3.5">
        <h2 className="font-bold">Ajouter une dépense</h2>
        <p className="text-xs text-stone-500">Livraison, publicité, emballage… elles sont déduites du bénéfice dans le Bilan.</p>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="exp-date">Date</label>
            <input id="exp-date" className="input" type="date" required max={dayKey(0)} value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="exp-cat">Catégorie</label>
            <select id="exp-cat" className="input" value={category} onChange={(e) => setCategory(e.target.value as ExpenseCategory)}>
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className="label" htmlFor="exp-label">Libellé *</label>
          <input id="exp-label" className="input" required placeholder="Ex : Course livreur Almadies" value={label} onChange={(e) => setLabel(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="exp-amount">Montant (FCFA) *</label>
          <input id="exp-amount" className="input" type="number" inputMode="numeric" min={1} step={50} required value={amount} onChange={(e) => setAmount(e.target.value)} />
        </div>
        <button className="btn-primary w-full !py-3.5" type="submit" disabled={saving}>{saving ? 'Enregistrement…' : 'Ajouter la dépense'}</button>
      </form>

      <div className="card lg:col-span-8 overflow-hidden">
        <div className="p-5 border-b border-stone-100 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-bold">Dépenses du mois</h2>
              <p className="text-xs text-stone-500">Total : <strong className="text-sm text-cacao-900">{fcfa(total)}</strong></p>
            </div>
            <div className="flex items-center gap-2">
              <input aria-label="Mois" type="month" value={month} max={dayKey(0).slice(0, 7)} onChange={(e) => e.target.value && setMonth(e.target.value)} className="px-3 py-2 rounded-xl border border-stone-200 text-xs bg-white" />
              <button className="btn-ghost" onClick={() => expenses.length && downloadCsv(`keur_yaye_nogaye_depenses_${month}.csv`, buildExpensesCsv(expenses))}>
                <Icon name="csv" className="w-4 h-4" /> CSV
              </button>
            </div>
          </div>
          {byCat.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {byCat.map(([c, v]) => (
                <span key={c} className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">{c} · {fcfa(v)}</span>
              ))}
            </div>
          )}
          {error && <p role="alert" className="text-xs text-rose-600">{error}</p>}
        </div>

        {loading ? (
          <p className="p-5 text-sm text-stone-500">Chargement…</p>
        ) : expenses.length === 0 ? (
          <p className="py-12 text-center text-sm text-stone-500">Aucune dépense ce mois-ci.</p>
        ) : (
          <ul className="divide-y divide-stone-100">
            {expenses.map((e) => (
              <li key={e.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">{e.label}</div>
                  <div className="text-[11px] text-stone-500">{e.spent_on} · {e.category}</div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-bold text-sm whitespace-nowrap">{fcfa(e.amount)}</span>
                  <button onClick={() => del(e.id, e.label)} className="text-xs text-rose-600 px-2 py-2 rounded-lg hover:bg-rose-50" aria-label={`Supprimer ${e.label}`}>Supprimer</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}