export const PAYMENTS = ['Wave', 'Orange Money', 'Espèces', 'Carte / Virement'] as const
export type Payment = (typeof PAYMENTS)[number]

export const CATEGORIES = [
  'Soins Visage & Corps',
  'Huiles Naturelles',
  'Soins Capillaires',
  'Gommages & Masques',
  'Parfums & Thiouraye',
  'Maquillage',
] as const

export interface Product {
  id: string
  name: string
  category: string
  price: number
  cost: number | null
}

export const CHANNELS = ['Instagram', 'WhatsApp', 'TikTok', 'Facebook', 'En personne', 'Autre'] as const
export type Channel = (typeof CHANNELS)[number]

export const EXPENSE_CATEGORIES = ['Livraison', 'Publicité', 'Emballage','Restauration', 'Transport', 'Autre'] as const
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number]

export interface Sale {
  id: string
  sold_at: string
  product_name: string
  category: string
  qty: number
  unit_price: number
  unit_cost: number | null
  payment: Payment
  note: string | null
  customer: string | null
  channel: Channel | null
  /** Remise en FCFA sur la ligne (déduite du total) */
  discount: number
  /** Frais de livraison facturés à la cliente (ajoutés au total) */
  delivery_fee: number
  /** Montant déjà encaissé ; null = payé en totalité */
  amount_paid: number | null
  /** Vente enregistrée sans réseau, pas encore envoyée (uniquement côté application) */
  pending?: boolean
}

export interface Expense {
  id: string
  spent_on: string
  category: ExpenseCategory
  label: string
  amount: number
}

export type NewExpense = Omit<Expense, 'id'>

export type NewProduct = Omit<Product, 'id'>

export const DEFAULT_PRODUCTS: NewProduct[] = [
  { name: 'Beurre de Karité pur (pot 250g)', category: 'Soins Visage & Corps', price: 3500, cost: 1800 },
  { name: 'Huile de Touloucouna (100ml)', category: 'Huiles Naturelles', price: 4000, cost: 2200 },
  { name: 'Savon Noir Beldi / Délakh', category: 'Soins Visage & Corps', price: 2500, cost: 1200 },
  { name: 'Huile de Baobab Bio (100ml)', category: 'Huiles Naturelles', price: 4500, cost: 2500 },
  { name: 'Gommage au Thiouraye & Sucre', category: 'Gommages & Masques', price: 3000, cost: 1500 },
  { name: 'Huile de Moringa / Nébéday', category: 'Soins Capillaires', price: 3500, cost: 1800 },
  { name: 'Lait corporel éclaircissant doux / Carotte', category: 'Soins Visage & Corps', price: 5000, cost: 3000 },
  { name: 'Brume parfumée Thiouraye / Encens', category: 'Parfums & Thiouraye', price: 2500, cost: 1100 },
  { name: 'Masque Argile & Hibiscus (Bissap)', category: 'Gommages & Masques', price: 3000, cost: 1400 },
  { name: 'Beurre de Cacao & Karité Chantilly', category: 'Soins Capillaires', price: 4500, cost: 2400 },
]

/** Champs saisis dans le formulaire de vente (sans id ni date, gérés par la base). */
export type SaleInput = Omit<Sale, 'id' | 'sold_at'>

export const SALE_COLUMNS =
  'id,sold_at,product_name,category,qty,unit_price,unit_cost,payment,note,customer,channel,discount,delivery_fee,amount_paid'