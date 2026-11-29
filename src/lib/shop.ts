import { DEFAULT_SHOP, type Shop } from './receipt'

const SHOP_KEY = 'kb_shop'

/** Réglages de la boutique, mémorisés sur l'appareil. */
export function loadShop(): Shop {
  try {
    const raw = localStorage.getItem(SHOP_KEY)
    if (raw) return { ...DEFAULT_SHOP, ...(JSON.parse(raw) as Partial<Shop>) }
  } catch {
    /* ignoré : valeurs par défaut */
  }
  return DEFAULT_SHOP
}

export function saveShop(shop: Shop) {
  try {
    localStorage.setItem(SHOP_KEY, JSON.stringify(shop))
  } catch {
    /* ignoré */
  }
}

/** Réduit une photo de logo (≤ 320 px, fond blanc) et la renvoie en JPEG « data URL » prêt pour le PDF. */
export function fileToLogo(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) return reject(new Error('Choisissez une image (PNG ou JPG).'))
    if (file.size > 8 * 1024 * 1024) return reject(new Error('Image trop lourde (8 Mo maximum).'))
    const reader = new FileReader()
    reader.onerror = () => reject(new Error("Impossible de lire l'image."))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error("Cette image n'est pas reconnue."))
      img.onload = () => {
        const scale = Math.min(1, 320 / Math.max(img.width, img.height))
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.round(img.width * scale))
        canvas.height = Math.max(1, Math.round(img.height * scale))
        const ctx = canvas.getContext('2d')
        if (!ctx) return reject(new Error("Impossible de traiter l'image."))
        ctx.fillStyle = '#ffffff' // le PDF n'a pas de transparence : fond blanc
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        resolve(canvas.toDataURL('image/jpeg', 0.85))
      }
      img.src = String(reader.result) // data: URL, autorisée par la CSP
    }
    reader.readAsDataURL(file)
  })
}