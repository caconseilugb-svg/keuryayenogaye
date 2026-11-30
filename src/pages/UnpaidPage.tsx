import { useMemo, useState } from 'react'
import { useUnpaid } from '../lib/useUnpaid'
import { balanceOf, dayKey, fcfa, lineTotal, parseDay } from '../lib/format'
import { loadShop, saveShop } from '../lib/shop'
import { loadPhones, relanceMessage, savePhone, toWaNumber, waLink } from '../lib/whatsapp'
import { useFeedback } from '../components/feedback'
import ShopSettings from '../components/ShopSettings'
import { Skeleton, StatCard } from '../components/ui'
import type { Sale } from '../types'

interface Group {
  key: string
  name: string
  sales: Sale[]
  due: number
  oldest: string
}

function daysAgo(iso: string): number {
  const ms = parseDay(dayKey(0)).getTime() - parseDay(dayKey(0, new Date(iso))).getTime()
  return Math.max(0, Math.round(ms / 86_400_000))
}

const ago = (n: number) => (n === 0 ? "aujourd'hui" : n === 1 ? 'depuis hier' : `depuis ${n} jours`)

export default function UnpaidPage() {
  const { toast, confirm } = useFeedback()
  const { sales, loading, error, settle } = useUnpaid()
  const [shop, setShop] = useState(loadShop)
  const [phones, setPhones] = useState(loadPhones)
  const [open, setOpen] = useState<string | null>(null)

  const groups = useMemo<Group[]>(() => {
    const map = new Map<string, Group>()
    for (const s of sales) {
      const name = s.customer?.trim() ?? ''
      const key = name.toLowerCase()
      const g = map.get(key) ?? { key, name, sales: [], due: 0, oldest: s.sold_at }
      g.sales.push(s)
      g.due += balanceOf(s)
      if (s.sold_at < g.oldest) g.oldest = s.sold_at
      map.set(key, g)
    }
    // Les plus anciennes dettes d'abord
    return [...map.values()].sort((a, b) => a.oldest.localeCompare(b.oldest))
  }, [sales])

  const total = groups.reduce((t, g) => t + g.due, 0)

  function changeShop(next: typeof shop) {
    setShop(next)
    saveShop(next)
  }

  function changePhone(name: string, value: string) {
    savePhone(name, value)
    setPhones(loadPhones())
  }

  async function settleOne(s: Sale) {
    if (await settle([s.id])) toast(`Solde encaissé · ${s.product_name}`)
  }

  async function settleAll(g: Group) {
    const ok = await confirm({
      title: 'Tout solder ?',
      message: `${fcfa(g.due)} seront marqués comme encaissés${g.name ? ` pour ${g.name}` : ''}.`,
      confirmLabel: 'Tout solder',
    })
    if (ok && (await settle(g.sales.map((s) => s.id)))) toast(`${fcfa(g.due)} encaissés`)
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <div>
        <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">Impayés</h2>
        <p className="text-xs text-stone-500 mt-1">Toutes les clientes qui ont encore un reste à payer, quel que soit le jour de la vente.</p>
      </div>

      {error && <p role="alert" className="text-sm text-rose-600 bg-rose-50 border border-rose-200 rounded-xl p-3">{error}</p>}

      <section className="grid grid-cols-2 gap-3 sm:gap-4 max-w-xl">
        <StatCard label="Reste à encaisser" value={fcfa(total)} hint="Au total" icon="coins" tone="violet" valueClass={total > 0 ? 'text-amber-700' : ''} />
        <StatCard label="Clientes" value={groups.length} hint={groups.length ? 'À relancer' : 'Personne ne vous doit rien'} icon="users" tone="terracotta" />
      </section>

      {loading && <div className="card"><Skeleton rows={3} /></div>}

      {!loading && !error && groups.length === 0 && (
        <div className="card py-12 px-4 text-center">
          <h3 className="font-semibold text-sm">Aucun impayé</h3>
          <p className="text-xs text-stone-500 mt-1">Les ventes avec « Paiement partiel » apparaîtront ici tant qu'elles ne sont pas soldées.</p>
        </div>
      )}

      <ul className="space-y-3">
        {groups.map((g) => {
          const label = g.name || 'Cliente non précisée'
          const phone = g.name ? (phones[g.key] ?? '') : ''
          const wa = toWaNumber(phone)
          const text = relanceMessage({ name: g.name, due: g.due, items: g.sales.map((s) => s.product_name), shop })
          const isOpen = open === g.key
          return (
            <li key={g.key || 'none'} className="card p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-bold truncate">{label}</h3>
                  <p className="text-[11px] text-stone-500">
                    {g.sales.length} vente(s) · {ago(daysAgo(g.oldest))}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-extrabold text-amber-700">{fcfa(g.due)}</div>
                  <div className="text-[11px] text-stone-500">à payer</div>
                </div>
              </div>

              {g.name && (
                <div>
                  <label className="label" htmlFor={`wa-${g.key}`}>Numéro WhatsApp de {g.name}</label>
                  <input
                    id={`wa-${g.key}`}
                    className="input"
                    type="tel"
                    inputMode="tel"
                    placeholder="Ex : 77 123 45 67"
                    value={phone}
                    onChange={(e) => changePhone(g.name, e.target.value)}
                  />
                  {phone && !wa && <p className="text-[11px] text-rose-600 mt-1">Numéro incomplet.</p>}
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <a
                  href={waLink(wa, text)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-primary !py-2.5 !px-4 !text-xs inline-flex items-center gap-1.5"
                >
                  Relancer sur WhatsApp
                </a>
                <button onClick={() => settleAll(g)} className="btn-ghost !py-2.5">Tout solder</button>
                <button onClick={() => setOpen(isOpen ? null : g.key)} className="btn-ghost !py-2.5" aria-expanded={isOpen}>
                  {isOpen ? 'Masquer le détail' : 'Voir le détail'}
                </button>
              </div>
              {!wa && g.name && <p className="text-[11px] text-stone-500">Sans numéro, WhatsApp vous laissera choisir le contact.</p>}

              {isOpen && (
                <ul className="divide-y divide-stone-100 border-t border-stone-100 pt-1">
                  {g.sales.map((s) => (
                    <li key={s.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                      <span className="min-w-0">
                        <span className="font-semibold block truncate">{s.product_name}</span>
                        <span className="text-stone-500">
                          {parseDay(dayKey(0, new Date(s.sold_at))).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} · total {fcfa(lineTotal(s))}
                        </span>
                      </span>
                      <span className="flex items-center gap-2 shrink-0">
                        <strong className="text-amber-700 whitespace-nowrap">{fcfa(balanceOf(s))}</strong>
                        <button onClick={() => settleOne(s)} className="font-semibold text-karite-600 px-2 py-2 rounded-lg hover:bg-karite-50">Solder</button>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          )
        })}
      </ul>

      <details className="card p-4">
        <summary className="text-sm font-semibold cursor-pointer min-h-[2rem] flex items-center">Ma boutique : numéros Wave / Orange Money et logo</summary>
        <div className="pt-3">
          <ShopSettings shop={shop} onChange={changeShop} />
        </div>
      </details>
    </div>
  )
}