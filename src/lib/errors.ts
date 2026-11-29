/** Rend un message d'erreur technique (réseau, session) compréhensible pour l'utilisatrice. */
export function friendlyError(message: string): string {
  const m = message.toLowerCase()
  if (m.includes('failed to fetch') || m.includes('networkerror') || m.includes('load failed') || m.includes('network request failed'))
    return 'Connexion impossible. Vérifiez votre réseau internet puis réessayez.'
  if (m.includes('jwt') && m.includes('expired')) return 'Votre session a expiré. Reconnectez-vous.'
  return message
}
