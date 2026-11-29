import { describe, expect, it } from 'vitest'
import { eachDay, MAX_DAYS, makePeriod, pctChange, previousPeriod, resolvePeriod } from './periods'

const NOW = new Date(2026, 10, 23) // 23 novembre 2026 (heure locale)
const none = { start: '', end: '' }

describe('resolvePeriod', () => {
  it('7 jours : aujourd’hui et les 6 jours précédents', () => {
    expect(resolvePeriod('7d', none, NOW)).toEqual({ start: '2026-11-17', end: '2026-11-23', days: 7 })
  })
  it('30 jours', () => {
    expect(resolvePeriod('30d', none, NOW)).toEqual({ start: '2026-10-25', end: '2026-11-23', days: 30 })
  })
  it('ce mois : du 1er à aujourd’hui', () => {
    expect(resolvePeriod('month', none, NOW)).toEqual({ start: '2026-11-01', end: '2026-11-23', days: 23 })
  })
  it('mois dernier : mois entier', () => {
    expect(resolvePeriod('lastmonth', none, NOW)).toEqual({ start: '2026-10-01', end: '2026-10-31', days: 31 })
  })
  it('mois dernier en janvier : décembre de l’année précédente', () => {
    expect(resolvePeriod('lastmonth', none, new Date(2027, 0, 10))).toEqual({ start: '2026-12-01', end: '2026-12-31', days: 31 })
  })
  it('personnalisée', () => {
    expect(resolvePeriod('custom', { start: '2026-11-01', end: '2026-11-10' }, NOW).days).toBe(10)
  })
})

describe('makePeriod', () => {
  it('remet les dates dans l’ordre si elles sont inversées', () => {
    expect(makePeriod('2026-11-10', '2026-11-01')).toEqual({ start: '2026-11-01', end: '2026-11-10', days: 10 })
  })
  it('limite la durée à 92 jours en gardant la date de fin', () => {
    const p = makePeriod('2025-01-01', '2026-11-23')
    expect(p.days).toBe(MAX_DAYS)
    expect(p.end).toBe('2026-11-23')
  })
})

describe('previousPeriod / eachDay', () => {
  it('la période précédente a la même durée et finit la veille', () => {
    expect(previousPeriod({ start: '2026-11-17', end: '2026-11-23', days: 7 })).toEqual({ start: '2026-11-10', end: '2026-11-16', days: 7 })
  })
  it('traverse correctement un changement de mois', () => {
    expect(previousPeriod({ start: '2026-11-01', end: '2026-11-03', days: 3 })).toEqual({ start: '2026-10-29', end: '2026-10-31', days: 3 })
  })
  it('liste chaque jour de la période', () => {
    expect(eachDay({ start: '2026-02-27', end: '2026-03-02', days: 4 })).toEqual(['2026-02-27', '2026-02-28', '2026-03-01', '2026-03-02'])
  })
})

describe('pctChange', () => {
  it('calcule la variation en %', () => {
    expect(pctChange(150, 100)).toBe(50)
    expect(pctChange(50, 100)).toBe(-50)
  })
  it('renvoie null sans base de comparaison', () => {
    expect(pctChange(100, 0)).toBe(null)
  })
  it('reste cohérent avec une base négative', () => {
    expect(pctChange(-50, -100)).toBe(50)
  })
})
