import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { friendlyError } from '../lib/errors'

export default function Login() {
  const [email, setEmail] = useState(() => {
    try {
      return localStorage.getItem('kb_last_email') ?? ''
    } catch {
      return ''
    }
  })
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [showPwd, setShowPwd] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)

    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (error) setError(friendlyError(error.message === 'Invalid login credentials' ? 'Email ou mot de passe incorrect.' : error.message))
    else {
      try {
        localStorage.setItem('kb_last_email', email.trim())
      } catch {
        /* ignoré */
      }
    }
    setBusy(false)
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Bandeau de marque */}
      <div className="bg-gradient-to-br from-cacao-900 via-terracotta-700 to-amber-600 text-white px-6 pt-14 pb-24 safe-top text-center">
        <img src="/icons/icon-192.png" alt="Keur Yaye Nogaye Cosmatique" className="w-20 h-20 rounded-3xl mx-auto shadow-xl shadow-black/30 ring-4 ring-white/20" />
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-5 leading-tight">
          KEUR YAYE NOGAYE <span className="text-amber-300">COSMATIQUE</span>
        </h1>
        <p className="text-sm text-white/80 mt-1.5">Suivi des ventes — Cosmétiques & Soins</p>
      </div>

      <div className="flex-1 px-4 -mt-14 pb-10">
        <form onSubmit={submit} className="card w-full max-w-sm mx-auto p-6 space-y-4">
          <h2 className="text-lg font-bold">Bon retour 👋</h2>

          <div>
            <label className="label" htmlFor="email">Email</label>
            <input id="email" type="email" required autoComplete="email" inputMode="email" placeholder="vous@exemple.com" className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="password">Mot de passe</label>
            <div className="relative">
              <input
                id="password"
                type={showPwd ? 'text' : 'password'}
                required
                autoComplete="current-password"
                placeholder="Votre mot de passe"
                className="input !pr-20"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShowPwd((v) => !v)}
                aria-pressed={showPwd}
                className="absolute inset-y-0 right-0 px-3.5 text-xs font-semibold text-terracotta-700"
              >
                {showPwd ? 'Masquer' : 'Afficher'}
              </button>
            </div>
          </div>

          {error && <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-2.5">{error}</p>}

          <button type="submit" disabled={busy} className="btn-primary w-full">
            {busy ? 'Patientez…' : 'Se connecter'}
          </button>

        </form>
      </div>
    </div>
  )
}