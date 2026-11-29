/** Vrai si le message vient d'un problème de réseau (et non d'un refus de la base). */
export function isNetworkError(message: string): boolean {
  const m = message.toLowerCase()
  return m.includes('failed to fetch') || m.includes('networkerror') || m.includes('load failed') || m.includes('network request failed')
}

/** Rend un message d'erreur technique (réseau, session) compréhensible pour l'utilisatrice. */
export function friendlyError(message: string): string {
  const m = message.toLowerCase()
  if (isNetworkError(message))
    return 'Connexion impossible. Vérifiez votre réseau internet puis réessayez.'
  if (m.includes('jwt') && m.includes('expired')) return 'Votre session a expiré. Reconnectez-vous.'
  return message
}