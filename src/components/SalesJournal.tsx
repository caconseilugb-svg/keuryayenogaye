import { useMemo, useState } from 'react'
import { balanceOf, fcfa, lineTotal, timeOf } from '../lib/format'
import { filterSales, type DayStats } from '../lib/stats'
import { Icon, Skeleton } from './ui'
import { CATEGORIES, PAYMENTS, type Payment, type Sale } from '../types'

const PAY_STYLE: Record<Payment, string> = {
  Wave: 'bg-sky-50 text-sky-700 border-sky-200',
  'Orange Money': 'bg-orange-50 text-orange-700 border-orange-200',
  Espèces: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Carte / Virement': 'bg-purple-50 text-purple-700 border-purple-200',
}

interface Props {
  sales: Sale[]
  stats: DayStats
  loading: boolean
  onEdit: (s: Sale) => void
  onDelete: (s: Sale) => void
  onSettle: (s: Sale) => void
  onDocument: (s: Sale) => void
}

function Details({ s }: { s: Sale }) {
  const bits = [s.customer, s.channel, s.note].filter(Boolean)
  const extras = [
    s.discount > 0 && `remise ${fcfa(s.discount)}`,
    s.delivery_fee > 0 && `livraison ${fcfa(s.delivery_fee)}`,
  ].filter(Boolean)
  if (bits.length === 0 && extras.length === 0) return null
  return (
    <div className="text-[11px] text-terracotta-600 font-medium mt-0.5">
      {[...bits, ...extras].join(' · ')}
    </div>
  )
}

function PendingBadge() {
  return (
    <span className="inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold bg-sky-100 text-sky-800 border border-sky-200 whitespace-nowrap">
      En attente d'envoi
    </span>
  )
}

function Balance({ s, onSettle }: { s: Sale; onSettle: (s: Sale) => void }) {
  const due = balanceOf(s)
  if (due <= 0) return null
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800 border border-amber-200 whitespace-nowrap">
        Reste {fcfa(due)}
      </span>
      {!s.pending && (
        <button onClick={() => onSettle(s)} className="text-[11px] font-semibold text-karite-600 hover:underline py-1 no-print">
          Solder
        </button>
      )}
    </span>
  )
}

export default function SalesJournal({ sales, stats, loading, onEdit, onDelete, onSettle, onDocument }: Props) {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('ALL')
  const [payment, setPayment] = useState('ALL')

  const filtered = useMemo(() => filterSales(sales, { search, category, payment }), [sales, search, category, payment])
  const filteredSum = filtered.reduce((t, s) => t + lineTotal(s), 0)

  return (
    <div className="lg:col-span-8 card overflow-hidden">
      <div className="p-5 border-b border-stone-100 space-y-4">
        <div>
          <h3 className="font-bold">Journal des ventes du jour</h3>
          <p className="text-xs text-stone-500">Détail des produits vendus et encaissements par canal</p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          {PAYMENTS.map((p) => (
            <div key={p} className={`p-2.5 rounded-xl border ${PAY_STYLE[p]}`}>
              <span className="text-[11px] font-semibold">{p}</span>
              <div className="font-bold text-sm text-cacao-900 mt-1">{fcfa(stats.byPay[p])}</div>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 no-print">
          <input aria-label="Rechercher" className="input sm:col-span-5 !py-2 !text-xs" placeholder="Rechercher un soin, cliente…" value={search} onChange={(e) => setSearch(e.target.value)} />
          <select aria-label="Filtrer par catégorie" className="input sm:col-span-4 !py-2 !text-xs" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="ALL">Toutes catégories</option>
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <select aria-label="Filtrer par paiement" className="input sm:col-span-3 !py-2 !text-xs" value={payment} onChange={(e) => setPayment(e.target.value)}>
            <option value="ALL">Tous paiements</option>
            {PAYMENTS.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Téléphone : une carte par vente, avec les actions toujours visibles */}
      <ul className="md:hidden divide-y divide-stone-100">
        {filtered.map((s) => (
          <li key={s.id} className="p-4 space-y-2">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="font-semibold text-sm">{s.product_name}</div>
                <Details s={s} />
                <div className="text-[11px] text-stone-500 mt-0.5">{timeOf(s.sold_at)} · Qté {s.qty}</div>
              </div>
              <div className="text-right shrink-0">
                <div className="font-bold text-sm">{fcfa(lineTotal(s))}</div>
                <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${PAY_STYLE[s.payment]}`}>{s.payment}</span>
                {s.pending && <div className="mt-1"><PendingBadge /></div>}
              </div>
            </div>
            <div className="flex items-center justify-between no-print">
              <Balance s={s} onSettle={onSettle} />
              <span className="flex gap-1 ml-auto">
                {!s.pending && <button onClick={() => onDocument(s)} className="text-xs font-medium text-terracotta-700 px-3 py-2 rounded-lg bg-terracotta-50" aria-label={`Reçu ou facture PDF : ${s.product_name}`}>Reçu</button>}
                {!s.pending && <button onClick={() => onEdit(s)} className="text-xs font-medium text-stone-600 px-3 py-2 rounded-lg bg-stone-100">Modifier</button>}
                <button onClick={() => onDelete(s)} className="text-xs font-medium text-rose-600 px-3 py-2 rounded-lg bg-rose-50">Supprimer</button>
              </span>
            </div>
          </li>
        ))}
      </ul>

      {/* Tablette / ordinateur : tableau */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="bg-terracotta-50/60 text-[11px] font-semibold uppercase tracking-wider text-stone-500">
              <th className="py-3 pl-5 pr-2">Heure</th>
              <th className="py-3 px-2 min-w-[11rem]">Produit / Cliente</th>
              <th className="py-3 px-2 text-center">Qté</th>
              <th className="py-3 px-2 text-right">Total</th>
              <th className="py-3 px-2">Paiement</th>
              <th className="py-3 pl-2 pr-5 text-right no-print">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100 text-sm">
            {filtered.map((s) => (
              <tr key={s.id} className="hover:bg-terracotta-50/40">
                <td className="py-3.5 pl-5 pr-2 text-xs text-stone-500 whitespace-nowrap align-top">{timeOf(s.sold_at)}</td>
                <td className="py-3.5 px-2 align-top">
                  <div className="font-semibold leading-snug">{s.product_name}</div>
                  <Details s={s} />
                  <div className="text-[11px] text-stone-400 mt-0.5">{s.category}</div>
                </td>
                <td className="py-3.5 px-2 text-center font-bold text-xs align-top">{s.qty}</td>
                <td className="py-3.5 px-2 text-right font-bold whitespace-nowrap align-top">{fcfa(lineTotal(s))}</td>
                <td className="py-3.5 px-2 align-top">
                  <span className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border whitespace-nowrap ${PAY_STYLE[s.payment]}`}>{s.payment}</span>
                  {s.pending && <div className="mt-1"><PendingBadge /></div>}
                  <div className="mt-1"><Balance s={s} onSettle={onSettle} /></div>
                </td>
                <td className="py-3.5 pl-2 pr-5 text-right no-print align-top">
                  <span className="inline-flex flex-wrap justify-end gap-1.5">
                    {!s.pending && <button onClick={() => onDocument(s)} className="text-xs font-medium text-terracotta-700 px-2.5 py-1.5 rounded-lg bg-terracotta-50 hover:bg-terracotta-100" aria-label={`Reçu ou facture PDF : ${s.product_name}`}>Reçu</button>}
                    {!s.pending && <button onClick={() => onEdit(s)} className="text-xs font-medium text-stone-700 px-2.5 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200">Modifier</button>}
                    <button onClick={() => onDelete(s)} className="text-xs font-medium text-rose-600 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100">Supprimer</button>
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {!loading && filtered.length === 0 && (
        <div className="py-12 px-4 text-center">
          <div className="w-14 h-14 rounded-2xl bg-terracotta-50 text-terracotta-500 flex items-center justify-center mx-auto mb-3">
            <Icon name="sales" className="w-7 h-7" />
          </div>
          <h4 className="font-semibold text-sm">Aucune vente enregistrée pour cette sélection</h4>
          <p className="text-xs text-stone-500 mt-1">Touchez « + Vente » pour enregistrer une vente.</p>
        </div>
      )}
      {loading && filtered.length === 0 && <Skeleton rows={4} />}

      <div className="bg-stone-50 px-5 py-3.5 border-t border-stone-200/80 flex items-center justify-between text-xs">
        <span className="text-stone-500 font-medium">{filtered.length} vente(s) affichée(s)</span>
        <span>
          <span className="text-stone-600 font-semibold">Total affiché : </span>
          <span className="text-sm font-bold">{fcfa(filteredSum)}</span>
        </span>
      </div>
    </div>
  )
}