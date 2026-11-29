import { useEffect, useState } from 'react'
import { useAuth } from './lib/auth'
import { isConfigured, supabase } from './lib/supabase'
import { useInstall } from './lib/useInstall'
import { Icon } from './components/ui'
import Login from './pages/Login'
import SalesPage from './pages/SalesPage'
import StatsPage from './pages/StatsPage'
import CatalogPage from './pages/CatalogPage'
import ExpensesPage from './pages/ExpensesPage'

type Tab = 'sales' | 'stats' | 'catalog' | 'expenses'

const TABS: { id: Tab; label: string; short: string; icon: 'sales' | 'chart' | 'catalog' | 'wallet' }[] = [
  { id: 'sales', label: 'Ventes du jour', short: 'Ventes', icon: 'sales' },
  { id: 'stats', label: 'Bilan & Statistiques', short: 'Bilan', icon: 'chart' },
  { id: 'expenses', label: 'Dépenses', short: 'Dépenses', icon: 'wallet' },
  { id: 'catalog', label: 'Catalogue', short: 'Catalogue', icon: 'catalog' },
]

function SetupHelp() {
  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="card max-w-lg p-6 space-y-3">
        <h1 className="text-lg font-bold">Configuration Supabase manquante</h1>
        <p className="text-sm text-stone-600">
          Ajoutez les variables <code className="font-mono">VITE_SUPABASE_URL</code> et{' '}
          <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> (fichier <code>.env</code> en local, ou
          « Environment variables » dans Netlify), puis relancez.
        </p>
        <p className="text-sm text-stone-600">Les étapes détaillées sont dans le fichier README.md.</p>
      </div>
    </div>
  )
}

/** Bandeau affiché quand l'appareil n'a plus de réseau : évite de croire qu'une vente est enregistrée. */
function OfflineBanner() {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine))
  useEffect(() => {
    const up = () => setOnline(true)
    const down = () => setOnline(false)
    window.addEventListener('online', up)
    window.addEventListener('offline', down)
    return () => {
      window.removeEventListener('online', up)
      window.removeEventListener('offline', down)
    }
  }, [])
  if (online) return null
  return (
    <div role="alert" className="no-print bg-amber-100 text-amber-900 text-xs font-semibold text-center px-4 py-2 border-b border-amber-200">
      Pas de connexion internet : les ventes ne peuvent pas être enregistrées pour le moment.
    </div>
  )
}

function InstallBanner() {
  const { canInstall, showIOSHelp, install } = useInstall()
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem('kb_install_hidden') === '1'
    } catch {
      return false
    }
  })

  if (hidden || (!canInstall && !showIOSHelp)) return null

  function dismiss() {
    setHidden(true)
    try {
      localStorage.setItem('kb_install_hidden', '1')
    } catch {
      /* ignoré */
    }
  }

  return (
    <div className="card no-print p-3.5 flex items-center gap-3 border-terracotta-100 bg-gradient-to-r from-terracotta-50 to-white">
      <img src="/icons/icon-192.png" alt="" className="w-11 h-11 rounded-xl shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold leading-tight">Installer KaisseBeauté</p>
        {canInstall ? (
          <p className="text-xs text-stone-500">Accès direct depuis l'écran d'accueil, comme une vraie application.</p>
        ) : (
          <p className="text-xs text-stone-500">
            Touchez <Icon name="share" className="w-3.5 h-3.5 inline -mt-0.5" /> puis « Sur l'écran d'accueil ».
          </p>
        )}
      </div>
      {canInstall && (
        <button onClick={install} className="btn-primary !py-2 !px-3.5 !text-xs flex items-center gap-1.5">
          <Icon name="download" className="w-4 h-4" /> Installer
        </button>
      )}
      <button onClick={dismiss} aria-label="Masquer" className="text-stone-400 hover:text-stone-600 px-1 text-lg leading-none">
        ×
      </button>
    </div>
  )
}

export default function App() {
  const { session, loading } = useAuth()
  const [tab, setTab] = useState<Tab>('sales')
  const [openDay, setOpenDay] = useState<string | null>(null)

  if (!isConfigured) return <SetupHelp />
  if (loading)
    return (
      <div className="min-h-screen flex items-center justify-center">
        <img src="/icons/icon-192.png" alt="" className="w-16 h-16 rounded-2xl animate-pulse" />
      </div>
    )
  if (!session) return <Login />

  const email = session.user.email ?? ''

  // Navigation par les onglets : on repart toujours d'« Aujourd'hui » (le jour choisi depuis le Bilan n'est valable qu'une fois)
  function goTab(next: Tab) {
    setOpenDay(null)
    setTab(next)
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* En-tête */}
      <header className="bg-gradient-to-r from-cacao-900 via-cacao-800 to-cacao-900 text-white sticky top-0 z-30 no-print safe-top shadow-lg shadow-black/10">
        <div className="max-w-7xl mx-auto px-4 h-14 sm:h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img src="/icons/icon-192.png" alt="" className="w-9 h-9 rounded-xl shadow-md" />
            <div className="min-w-0">
              <h1 className="font-extrabold text-lg leading-none tracking-tight">
                Kaisse<span className="text-amber-400">Beauté</span>
              </h1>
              <p className="text-[11px] text-stone-400 mt-1 hidden sm:block">Suivi quotidien — Cosmétiques & Soins</p>
            </div>
          </div>

          {/* Onglets (ordinateur / tablette) */}
          <nav className="hidden md:flex bg-white/10 p-1 rounded-xl">
            {TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => goTab(t.id)}
                className={`flex items-center gap-2 px-4 py-1.5 rounded-lg text-sm transition ${
                  tab === t.id ? 'bg-white text-cacao-900 font-semibold shadow' : 'text-stone-300 hover:text-white'
                }`}
              >
                <Icon name={t.icon} className="w-4 h-4" />
                <span className="hidden xl:inline">{t.label}</span>
                <span className="xl:hidden">{t.short}</span>
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <span className="hidden lg:block text-xs text-stone-400 max-w-[180px] truncate">{email}</span>
            <button
              onClick={() => supabase.auth.signOut()}
              className="flex items-center gap-1.5 text-xs bg-white/10 hover:bg-white/20 px-3 py-2 rounded-xl transition"
              aria-label="Déconnexion"
            >
              <Icon name="logout" className="w-4 h-4" />
              <span className="hidden sm:inline">Déconnexion</span>
            </button>
          </div>
        </div>
      </header>
      <OfflineBanner />

      <main className="flex-grow max-w-7xl w-full mx-auto px-4 py-5 sm:py-6 space-y-5 sm:space-y-6 pb-28 md:pb-10">
        <InstallBanner />
        {tab === 'sales' && <SalesPage initialDay={openDay} />}
        {tab === 'stats' && (
          <StatsPage
            onOpenDay={(d) => {
              setOpenDay(d)
              setTab('sales')
            }}
          />
        )}
        {tab === 'expenses' && <ExpensesPage />}
        {tab === 'catalog' && <CatalogPage />}
      </main>

      {/* Barre d'onglets du bas (téléphone) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-t border-stone-200 no-print safe-bottom pt-1.5">
        <div className="grid grid-cols-4 max-w-md mx-auto">
          {TABS.map((t) => {
            const active = tab === t.id
            return (
              <button
                key={t.id}
                onClick={() => {
                  goTab(t.id)
                  window.scrollTo({ top: 0 })
                }}
                className={`flex flex-col items-center gap-0.5 py-1.5 rounded-xl transition ${
                  active ? 'text-terracotta-600' : 'text-stone-400'
                }`}
              >
                <span className={`px-3.5 py-1 rounded-full transition ${active ? 'bg-terracotta-100' : ''}`}>
                  <Icon name={t.icon} className="w-5 h-5" />
                </span>
                <span className={`text-[11px] ${active ? 'font-bold' : 'font-medium'}`}>{t.short}</span>
              </button>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
