import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'
import { setQueueUser } from './offlineQueue'

interface OfflineUser {
  id: string
  email: string
}

interface AuthState {
  session: Session | null
  /** Utilisatrice déjà connectée sur cet appareil mais sans réseau pour renouveler sa session */
  offlineUser: OfflineUser | null
  loading: boolean
}

const AuthContext = createContext<AuthState>({ session: null, offlineUser: null, loading: true })

/** Retrouve l'utilisatrice mémorisée par Supabase sur cet appareil (sans réseau). */
function storedUser(): OfflineUser | null {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (!key || !/^sb-.+-auth-token$/.test(key)) continue
      const value = JSON.parse(localStorage.getItem(key) ?? 'null') as { user?: { id?: string; email?: string } } | null
      if (value?.user?.id) return { id: value.user.id, email: value.user.email ?? '' }
    }
  } catch {
    /* ignoré */
  }
  return null
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [offlineUser, setOfflineUser] = useState<OfflineUser | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true

    async function load() {
      const { data } = await supabase.auth.getSession()
      if (!alive) return
      if (data.session) {
        setQueueUser(data.session.user.id)
        setSession(data.session)
        setOfflineUser(null)
      } else if (typeof navigator !== 'undefined' && !navigator.onLine) {
        // Hors connexion : la session ne peut pas être renouvelée, mais on laisse ouvrir l'application
        const u = storedUser()
        setQueueUser(u?.id ?? null)
        setOfflineUser(u)
      } else {
        setQueueUser(null)
      }
      setLoading(false)
    }
    load()

    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setQueueUser(s?.user.id ?? null)
      setSession(s)
      if (s) setOfflineUser(null)
    })
    // Le réseau revient : on retrouve une vraie session
    const onOnline = () => {
      load()
    }
    window.addEventListener('online', onOnline)
    return () => {
      alive = false
      sub.subscription.unsubscribe()
      window.removeEventListener('online', onOnline)
    }
  }, [])

  return <AuthContext.Provider value={{ session, offlineUser, loading }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}