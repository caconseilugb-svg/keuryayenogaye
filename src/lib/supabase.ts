import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

export const isConfigured = Boolean(url && key)

// Valeurs factices si non configuré : l'écran d'aide s'affiche à la place de l'app
export const supabase = createClient(url ?? 'http://localhost:54321', key ?? 'missing-key')
