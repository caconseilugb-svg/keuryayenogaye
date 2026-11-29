import { describe, expect, it } from 'vitest'
import { relanceMessage, toWaNumber, waLink } from './whatsapp'
import { jpegInfo } from './pdf'

const shop = { name: 'Ma Boutique', phone: '', address: '', wave: '77 123 45 67', orange: '' }

describe('numéro WhatsApp', () => {
  it('ajoute l\'indicatif du Sénégal aux numéros à 9 chiffres', () => {
    expect(toWaNumber('77 123 45 67')).toBe('221771234567')
  })
  it('accepte le format international', () => {
    expect(toWaNumber('+221 77 123 45 67')).toBe('221771234567')
    expect(toWaNumber('00221771234567')).toBe('221771234567')
  })
  it('refuse un numéro trop court', () => {
    expect(toWaNumber('77 12')).toBeNull()
    expect(toWaNumber('')).toBeNull()
  })
})

describe('message de relance', () => {
  it('contient le prénom, le montant et les numéros de paiement', () => {
    const msg = relanceMessage({ name: 'Awa Diop', due: 2500, items: ['Beurre de karité'], shop })
    expect(msg).toContain('Bonjour Awa,')
    expect(msg).toContain('2 500 FCFA')
    expect(msg).toContain('Wave : 77 123 45 67')
    expect(msg).not.toContain('Orange Money')
  })
  it('fonctionne sans nom ni numéro de paiement', () => {
    const msg = relanceMessage({ name: '', due: 1000, items: [], shop: { ...shop, wave: '' } })
    expect(msg.startsWith('Bonjour,')).toBe(true)
    expect(msg).not.toContain('payer par')
  })
  it('construit le lien WhatsApp', () => {
    expect(waLink('221771234567', 'a b')).toBe('https://wa.me/221771234567?text=a%20b')
    expect(waLink(null, 'x')).toBe('https://wa.me/?text=x')
  })
})

describe('lecture d\'un JPEG', () => {
  it('trouve la taille dans l\'en-tête', () => {
    const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x00, 0x10, 0x00, 0x20, 0x03, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
    expect(jpegInfo(jpeg)).toEqual({ width: 32, height: 16, components: 3 })
  })
  it('refuse un fichier qui n\'est pas un JPEG', () => {
    expect(jpegInfo(Uint8Array.from([1, 2, 3, 4, 5]))).toBeNull()
  })
})