import type { Sale } from '../types'
import { balanceOf, dayKey, lineProfit, lineTotal, timeOf } from './format'

/** Échappe une cellule CSV et neutralise les « formules » (=, +, -, @) ouvertes par Excel. */
export function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return `"${safe.replace(/"/g, '""')}"`
}

const HEADER = [
  'Date', 'Heure', 'Produit', 'Categorie', 'Cliente', 'Canal', 'Quantite', 'Prix unitaire (FCFA)',
  'Remise (FCFA)', 'Livraison (FCFA)', 'Total (FCFA)', 'Cout achat unitaire (FCFA)', 'Benefice (FCFA)',
  'Paiement', 'Reste a payer (FCFA)', 'Note',
].join(';')

/** CSV de ventes (une journée ou une période) : la date de chaque ligne vient de sold_at. */
export function buildSalesCsv(sales: Sale[]): string {
  const rows = sales.map((s) =>
    [
      dayKey(0, new Date(s.sold_at)),
      timeOf(s.sold_at),
      csvCell(s.product_name),
      csvCell(s.category),
      csvCell(s.customer ?? ''),
      csvCell(s.channel ?? ''),
      s.qty,
      s.unit_price,
      s.discount ?? 0,
      s.delivery_fee ?? 0,
      lineTotal(s),
      s.unit_cost ?? '',
      Math.round(lineProfit(s)),
      s.payment,
      balanceOf(s),
      csvCell(s.note ?? ''),
    ].join(';'),
  )
  // BOM pour qu'Excel lise correctement les accents
  return '\uFEFF' + [HEADER, ...rows].join('\n')
}

export function buildExpensesCsv(rows: { spent_on: string; category: string; label: string; amount: number }[]): string {
  const lines = rows.map((e) => [e.spent_on, csvCell(e.category), csvCell(e.label), e.amount].join(';'))
  return '\uFEFF' + ['Date;Categorie;Libelle;Montant (FCFA)', ...lines].join('\n')
}

export function downloadCsv(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  a.click()
  URL.revokeObjectURL(a.href)
}
