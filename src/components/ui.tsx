import type { ReactNode } from 'react'

type IconName = 'coins' | 'bag' | 'users' | 'leaf' | 'sales' | 'chart' | 'catalog' | 'logout' | 'download' | 'print' | 'csv' | 'share' | 'wallet' | 'plus'

const PATHS: Record<IconName, ReactNode> = {
  coins: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M14.5 9.2c-.6-.8-1.5-1.2-2.5-1.2-1.4 0-2.5.8-2.5 2s1 1.7 2.5 2 2.5.8 2.5 2-1.1 2-2.5 2c-1 0-1.9-.4-2.5-1.2M12 6.5V8m0 8v1.5" />
    </>
  ),
  bag: (
    <>
      <path d="M6 7h12l1 13H5L6 7Z" />
      <path d="M9 10V6a3 3 0 0 1 6 0v4" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3 19c.5-3.2 3-5 6-5s5.500 1.800 6 5" />
      <path d="M16 5.200a3 3 0 0 1 0 5.600M18 14.500c1.700.7 2.800 2.200 3 4.500" />
    </>
  ),
  leaf: (
    <>
      <path d="M5 19c0-8 5-13 14-14 0 9-5 14-13 14" />
      <path d="M5 19c2-4 5-7 9-9" />
    </>
  ),
  sales: (
    <>
      <rect x="4" y="3" width="16" height="18" rx="2.500" />
      <path d="M8 8h8M8 12h3M8 16h3M14 12h2M14 16h2" />
    </>
  ),
  chart: (
    <>
      <path d="M4 20V4" />
      <path d="M4 20h16" />
      <rect x="8" y="12" width="3" height="5" rx=".6" />
      <rect x="13.500" y="8" width="3" height="9" rx=".6" />
    </>
  ),
  catalog: (
    <>
      <path d="M12 3c2.500 3 4 5.200 4 7.500a4 4 0 0 1-8 0C8 8.200 9.500 6 12 3Z" />
      <path d="M6 20h12" />
    </>
  ),
  logout: (
    <>
      <path d="M10 5H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h4" />
      <path d="M15 8l4 4-4 4M19 12H9" />
    </>
  ),
  download: (
    <>
      <path d="M12 4v11M7.500 11 12 15.500 16.500 11" />
      <path d="M5 19h14" />
    </>
  ),
  print: (
    <>
      <path d="M7 9V4h10v5" />
      <rect x="4" y="9" width="16" height="8" rx="2" />
      <path d="M7 14h10v6H7z" />
    </>
  ),
  csv: (
    <>
      <path d="M6 3h8l4 4v14H6z" />
      <path d="M14 3v4h4M9 13h6M9 17h6" />
    </>
  ),
  wallet: (
    <>
      <path d="M4 7a2 2 0 0 1 2-2h11v3" />
      <path d="M4 7v10a2 2 0 0 0 2 2h13a1 1 0 0 0 1-1V9a1 1 0 0 0-1-1H6a2 2 0 0 1-2-1Z" />
      <circle cx="16" cy="13.5" r="1.2" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  share: (
    <>
      <path d="M12 15V4M8 8l4-4 4 4" />
      <path d="M6 12H5a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-6a1 1 0 0 0-1-1h-1" />
    </>
  ),
}

export function Icon({ name, className = 'w-5 h-5' }: { name: IconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  )
}

export type Tone = 'terracotta' | 'amber' | 'violet' | 'karite'

const TONES: Record<Tone, string> = {
  terracotta: 'bg-terracotta-100 text-terracotta-600',
  amber: 'bg-amber-100 text-amber-600',
  violet: 'bg-violet-100 text-violet-600',
  karite: 'bg-karite-100 text-karite-600',
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone,
  valueClass = '',
  title,
  featured = false,
}: {
  label: string
  value: ReactNode
  hint: ReactNode
  icon: IconName
  tone: Tone
  valueClass?: string
  title?: string
  /** Grande carte colorée pour le chiffre le plus important de la page */
  featured?: boolean
}) {
  if (featured)
    return (
      <div
        className="h-full rounded-2xl p-5 sm:p-6 flex items-start justify-between gap-3 text-white bg-gradient-to-br from-terracotta-600 via-terracotta-700 to-cacao-900 shadow-lg shadow-terracotta-700/20"
        title={title}
      >
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-white/70">{label}</p>
          <h3 className="text-3xl sm:text-4xl font-extrabold mt-1.5 truncate tracking-tight">{value}</h3>
          <p className="text-xs text-white/80 mt-2 truncate">{hint}</p>
        </div>
        <div className="flex w-12 h-12 rounded-2xl items-center justify-center shrink-0 bg-white/15 text-white">
          <Icon name={icon} className="w-6 h-6" />
        </div>
      </div>
    )
  return (
    <div className="card h-full p-4 sm:p-5 flex items-start justify-between gap-3" title={title}>
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">{label}</p>
        <h3 className={`text-xl sm:text-2xl font-extrabold mt-1 truncate tracking-tight ${valueClass}`}>{value}</h3>
        <p className="text-xs text-stone-500 mt-1.5 truncate">{hint}</p>
      </div>
      <div className={`hidden sm:flex w-11 h-11 rounded-2xl items-center justify-center shrink-0 ${TONES[tone]}`}>
        <Icon name={icon} />
      </div>
    </div>
  )
}

/** Barres grises animées affichées pendant le chargement (plus agréable qu'un simple « Chargement… »). */
export function Skeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-3 animate-pulse p-4" role="status" aria-label="Chargement">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center justify-between gap-4">
          <div className="space-y-2 flex-1">
            <div className="h-3.5 rounded-full bg-stone-200 w-2/3" />
            <div className="h-2.5 rounded-full bg-stone-100 w-1/3" />
          </div>
          <div className="h-4 rounded-full bg-stone-200 w-20" />
        </div>
      ))}
    </div>
  )
}