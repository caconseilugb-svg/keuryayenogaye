import { describe, expect, it } from 'vitest'
import { friendlyError } from './errors'

describe('friendlyError', () => {
  it('traduit les erreurs réseau', () => {
    expect(friendlyError('Failed to fetch')).toMatch(/Connexion impossible/)
    expect(friendlyError('TypeError: Load failed')).toMatch(/Connexion impossible/)
  })
  it('signale une session expirée', () => {
    expect(friendlyError('JWT expired')).toMatch(/session a expiré/)
  })
  it('laisse les autres messages intacts', () => {
    expect(friendlyError('duplicate key value')).toBe('duplicate key value')
  })
})
