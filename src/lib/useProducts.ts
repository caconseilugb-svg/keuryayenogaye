import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'
import { friendlyError } from './errors'
import type { Product } from '../types'

/** Produit du catalogue, avec son stock (null = stock non suivi). */
export interface CatalogProduct extends Product {
  stock: number | null
}
export type NewCatalogProduct = Omit<CatalogProduct, 'id'>

/** En dessous de ce nombre d'unités, le produit est signalé « bientôt épuisé ». */
export const LOW_STOCK = 3

const BASE = 'id,name,category,price,cost'

/**
 * Catalogue facultatif : produits enregistrés à l'avance (nom, catégorie, prix, coût, stock).
 * Aucun produit n'est créé automatiquement. Les ventes se saisissent librement,
 * le catalogue sert de raccourci et au suivi du stock.
 */
export function useProducts() {
  const [products, setProducts] = useState<CatalogProduct[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  // false tant que la migration 003_stock.sql n'a pas été exécutée dans Supabase
  const [stockReady, setStockReady] = useState(true)
  const ready = useRef(true)

  const load = useCallback(async (): Promise<CatalogProduct[]> => {
    setLoading(true)
    let list: CatalogProduct[] = []
    const withStock = await supabase.from('products').select(`${BASE},stock`).order('name')
    if (!withStock.error) {
      ready.current = true
      setStockReady(true)
      setError(null)
      list = withStock.data as CatalogProduct[]
    } else if (/stock/i.test(withStock.error.message)) {
      // Colonne « stock » absente : le catalogue marche quand même, sans suivi du stock
      ready.current = false
      setStockReady(false)
      const plain = await supabase.from('products').select(BASE).order('name')
      if (plain.error) setError(friendlyError(plain.error.message))
      else {
        setError(null)
        list = (plain.data as Product[]).map((p) => ({ ...p, stock: null }))
      }
    } else {
      setError(friendlyError(withStock.error.message))
    }
    setProducts(list)
    setLoading(false)
    return list
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const payload = (p: NewCatalogProduct) => {
    if (ready.current) return p
    const { stock: _stock, ...rest } = p
    return rest
  }

  /** Ajoute un produit : nom, catégorie et stock (le prix, exigé par la base, reçoit 0 : il se saisit à la vente). */
  const add = useCallback(
    async (name: string, category: string, stock: number | null) => {
      const row: NewCatalogProduct = { name, category, price: 0, cost: null, stock }
      const { error } = await supabase.from('products').insert(payload(row))
      if (error) throw new Error(dupMsg(error))
      await load()
    },
    [load],
  )

  /** Modifie le nom, la catégorie et le stock ; le prix déjà enregistré n'est pas touché. */
  const update = useCallback(
    async (id: string, name: string, category: string, stock: number | null) => {
      const row = ready.current ? { name, category, stock } : { name, category }
      const { error } = await supabase.from('products').update(row).eq('id', id)
      if (error) throw new Error(dupMsg(error))
      await load()
    },
    [load],
  )

  const remove = useCallback(
    async (id: string) => {
      const { error } = await supabase.from('products').delete().eq('id', id)
      if (error) throw new Error(friendlyError(error.message))
      await load()
    },
    [load],
  )

  return { products, loading, error, stockReady, add, update, remove, reload: load }
}

/** Texte et couleur d'un niveau de stock ; null si le produit n'est pas suivi. */
function dupMsg(e: { code?: string; message: string }) {
  return e.code === '23505' || /duplicate|unique/i.test(e.message)
    ? 'Ce produit existe déjà dans la liste.'
    : friendlyError(e.message)
}

export function stockStatus(stock: number | null): { label: string; tone: 'ok' | 'low' | 'out' } | null {
  if (stock == null) return null
  if (stock <= 0) return { label: stock < 0 ? `Rupture (${stock})` : 'Rupture', tone: 'out' }
  if (stock <= LOW_STOCK) return { label: `Bientôt épuisé · ${stock}`, tone: 'low' }
  return { label: `${stock} en stock`, tone: 'ok' }
}