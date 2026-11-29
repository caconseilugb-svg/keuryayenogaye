import { useState, type ChangeEvent } from 'react'
import type { Shop } from '../lib/receipt'
import { fileToLogo } from '../lib/shop'

/** Réglages de la boutique : nom, contacts, numéros de paiement et logo (mémorisés sur l'appareil). */
export default function ShopSettings({ shop, onChange }: { shop: Shop; onChange: (s: Shop) => void }) {
  const [logoError, setLogoError] = useState<string | null>(null)
  const set = (k: keyof Shop, v: string) => onChange({ ...shop, [k]: v })

  async function pickLogo(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      set('logo', await fileToLogo(file))
      setLogoError(null)
    } catch (err) {
      setLogoError((err as Error).message)
    }
  }

  return (
    <div className="space-y-3">
      <div>
        <label className="label" htmlFor="shop-name">Nom de la boutique</label>
        <input id="shop-name" className="input" value={shop.name} onChange={(e) => set('name', e.target.value)} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="shop-phone">Téléphone</label>
          <input id="shop-phone" className="input" type="tel" inputMode="tel" placeholder="77 000 00 00" value={shop.phone} onChange={(e) => set('phone', e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="shop-address">Adresse</label>
          <input id="shop-address" className="input" placeholder="Dakar, Almadies" value={shop.address} onChange={(e) => set('address', e.target.value)} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="shop-wave">Numéro Wave</label>
          <input id="shop-wave" className="input" type="tel" inputMode="tel" placeholder="77 000 00 00" value={shop.wave ?? ''} onChange={(e) => set('wave', e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="shop-orange">Numéro Orange Money</label>
          <input id="shop-orange" className="input" type="tel" inputMode="tel" placeholder="78 000 00 00" value={shop.orange ?? ''} onChange={(e) => set('orange', e.target.value)} />
        </div>
      </div>
      <div>
        <span className="label">Logo (sur les reçus et factures)</span>
        <div className="flex items-center gap-3">
          {shop.logo ? (
            <img src={shop.logo} alt="Logo de la boutique" className="w-14 h-14 rounded-xl object-contain border border-stone-200 bg-white" />
          ) : (
            <div className="w-14 h-14 rounded-xl border border-dashed border-stone-300 bg-stone-50 flex items-center justify-center text-[10px] text-stone-400">Aucun</div>
          )}
          <label className="btn-ghost cursor-pointer">
            {shop.logo ? 'Changer' : 'Choisir une image'}
            <input type="file" accept="image/*" className="sr-only" onChange={pickLogo} />
          </label>
          {shop.logo && (
            <button type="button" onClick={() => set('logo', '')} className="text-xs font-semibold text-rose-600 px-2 py-2">
              Retirer
            </button>
          )}
        </div>
        {logoError && <p role="alert" className="text-xs text-rose-600 mt-1.5">{logoError}</p>}
      </div>
      <p className="text-[11px] text-stone-500">Mémorisé sur cet appareil. Les numéros Wave et Orange Money apparaissent sur les reçus et dans les messages de relance.</p>
    </div>
  )
}