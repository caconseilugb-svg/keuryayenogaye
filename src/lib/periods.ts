import { dayKey, parseDay } from './format'

export type PeriodId = '7d' | '30d' | 'month' | 'lastmonth' | 'custom'

export const PERIOD_LABELS: Record<PeriodId, string> = {
  '7d': '7 jours',
  '30d': '30 jours',
  month: 'Ce mois',
  lastmonth: 'Mois dernier',
  custom: 'Personnalisée',
}

/** Période de jours entiers, bornes incluses (YYYY-MM-DD). */
export interface Period {
  start: string
  end: string
  days: number
}

/** Nombre maximum de jours d'une période personnalisée. */
export const MAX_DAYS = 92

export function daysBetween(start: string, end: string): number {
  const ms = parseDay(end).getTime() - parseDay(start).getTime()
  return Math.round(ms / 86_400_000) + 1
}

export function makePeriod(start: string, end: string): Period {
  if (start > end) [start, end] = [end, start]
  let days = daysBetween(start, end)
  if (days > MAX_DAYS) {
    start = dayKey(-(MAX_DAYS - 1), parseDay(end))
    days = MAX_DAYS
  }
  return { start, end, days }
}

export function resolvePeriod(id: PeriodId, custom: { start: string; end: string }, now: Date = new Date()): Period {
  const today = dayKey(0, now)
  switch (id) {
    case '7d':
      return makePeriod(dayKey(-6, now), today)
    case '30d':
      return makePeriod(dayKey(-29, now), today)
    case 'month':
      return makePeriod(dayKey(0, new Date(now.getFullYear(), now.getMonth(), 1)), today)
    case 'lastmonth': {
      const first = new Date(now.getFullYear(), now.getMonth() - 1, 1)
      const last = new Date(now.getFullYear(), now.getMonth(), 0)
      return makePeriod(dayKey(0, first), dayKey(0, last))
    }
    case 'custom':
      return makePeriod(custom.start || today, custom.end || today)
  }
}

/** Période précédente de même durée, juste avant celle-ci (sert à la comparaison). */
export function previousPeriod(p: Period): Period {
  const end = dayKey(-1, parseDay(p.start))
  const start = dayKey(-(p.days - 1), parseDay(end))
  return { start, end, days: p.days }
}

export function eachDay(p: Period): string[] {
  const from = parseDay(p.start)
  return Array.from({ length: p.days }, (_, i) => dayKey(i, from))
}

/** Variation en % entre deux valeurs ; null si la valeur de départ est nulle. */
export function pctChange(current: number, previous: number): number | null {
  if (previous === 0) return null
  return Math.round(((current - previous) / Math.abs(previous)) * 100)
}
