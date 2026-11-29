import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { friendlyError } from '../lib/errors'

export default function Login() {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [showPwd, setShowPwd] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setInfo(null)

    if (mode === 'signin') {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) setError(friendlyError(error.message))
    } else {
      const { data, error } = await supabase.auth.signUp({ email, password })
      if (error) setError(friendlyError(error.message))
      else if (!data.session)
        setInfo('Compte créé. Vérifiez votre boîte mail pour confirmer votre adresse, puis connectez-vous.')
    }
    setBusy(false)
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Bandeau de marque */}
      <div className="bg-gradient-to-br from-cacao-900 via-terracotta-700 to-amber-600 text-white px-6 pt-14 pb-24 safe-top text-center">
        <img src="/icons/icon-192.png" alt="KaisseBeauté" className="w-20 h-20 rounded-3xl mx-auto shadow-xl shadow-black/30 ring-4 ring-white/20" />
        <h1 className="text-3xl font-extrabold tracking-tight mt-5">
          Kaisse<span className="text-amber-300">Beauté</span>
        </h1>
        <p className="text-sm text-white/80 mt-1.5">Suivi des ventes — Cosmétiques & Soins</p>
      </div>

      <div className="flex-1 px-4 -mt-14 pb-10">
        <form onSubmit={submit} className="card w-full max-w-sm mx-auto p-6 space-y-4">
          <h2 className="text-lg font-bold">{mode === 'signin' ? 'Bon retour 👋' : 'Créer votre compte'}</h2>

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
                minLength={6}
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                placeholder="6 caractères minimum"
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
          {info && <p className="text-xs text-karite-700 bg-karite-50 border border-karite-100 rounded-xl p-2.5">{info}</p>}

          <button type="submit" disabled={busy} className="btn-primary w-full">
            {busy ? 'Patientez…' : mode === 'signin' ? 'Se connecter' : 'Créer mon compte'}
          </button>

          <button
            type="button"
            onClick={() => {
              setMode(mode === 'signin' ? 'signup' : 'signin')
              setError(null)
              setInfo(null)
            }}
            className="w-full text-xs font-medium text-terracotta-700 hover:underline"
          >
            {mode === 'signin' ? "Pas encore de compte ? S'inscrire" : 'Déjà un compte ? Se connecter'}
          </button>
        </form>
      </div>
    </div>
  )
}
