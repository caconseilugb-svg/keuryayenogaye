import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'

interface ToastOptions {
  actionLabel?: string
  onAction?: () => void
  tone?: 'ok' | 'error'
}

interface ConfirmOptions {
  title: string
  message?: string
  confirmLabel?: string
  danger?: boolean
}

interface Feedback {
  toast: (message: string, opts?: ToastOptions) => void
  confirm: (opts: ConfirmOptions) => Promise<boolean>
}

const FeedbackContext = createContext<Feedback>({
  toast: () => {},
  confirm: async () => false,
})

export const useFeedback = () => useContext(FeedbackContext)

interface ToastState extends ToastOptions {
  id: number
  message: string
}

/** Messages courts (avec bouton « Annuler » possible) et boîtes de confirmation intégrées à l'application. */
export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toastState, setToastState] = useState<ToastState | null>(null)
  const [dialog, setDialog] = useState<(ConfirmOptions & { resolve: (ok: boolean) => void }) | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>()
  const nextId = useRef(0)

  const toast = useCallback((message: string, opts: ToastOptions = {}) => {
    clearTimeout(timer.current)
    const id = ++nextId.current
    setToastState({ id, message, ...opts })
    timer.current = setTimeout(() => setToastState((t) => (t?.id === id ? null : t)), opts.onAction ? 8000 : 4000)
  }, [])

  const confirm = useCallback(
    (opts: ConfirmOptions) => new Promise<boolean>((resolve) => setDialog({ ...opts, resolve })),
    [],
  )

  function close(ok: boolean) {
    dialog?.resolve(ok)
    setDialog(null)
  }

  useEffect(() => {
    if (!dialog) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        dialog.resolve(false)
        setDialog(null)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [dialog])

  useEffect(() => () => clearTimeout(timer.current), [])

  return (
    <FeedbackContext.Provider value={{ toast, confirm }}>
      {children}

      {toastState && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed z-50 left-1/2 -translate-x-1/2 bottom-[calc(8rem+env(safe-area-inset-bottom))] lg:bottom-6 w-[calc(100%-2rem)] max-w-sm"
        >
          <div
            className={`flex items-center gap-3 rounded-2xl px-4 py-3 text-sm shadow-xl text-white ${
              toastState.tone === 'error' ? 'bg-rose-700' : 'bg-cacao-900'
            }`}
          >
            <span className="flex-1">{toastState.message}</span>
            {toastState.onAction && (
              <button
                onClick={() => {
                  toastState.onAction?.()
                  setToastState(null)
                }}
                className="font-bold text-amber-300 px-2 py-1 -my-1 rounded-lg hover:bg-white/10"
              >
                {toastState.actionLabel ?? 'Annuler'}
              </button>
            )}
          </div>
        </div>
      )}

      {dialog && (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-4 bg-black/40" onClick={() => close(false)}>
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            className="card bg-white shadow-2xl w-full max-w-sm p-5 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="confirm-title" className="font-bold">{dialog.title}</h2>
            {dialog.message && <p className="text-sm text-stone-600">{dialog.message}</p>}
            <div className="flex gap-2 pt-1">
              <button autoFocus onClick={() => close(false)} className="btn-ghost flex-1 justify-center !py-3 !text-sm">
                Annuler
              </button>
              <button
                onClick={() => close(true)}
                className={`flex-1 rounded-xl px-4 py-3 text-sm font-semibold text-white ${dialog.danger ? 'bg-rose-600 hover:bg-rose-700' : 'bg-terracotta-600 hover:bg-terracotta-700'}`}
              >
                {dialog.confirmLabel ?? 'Confirmer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </FeedbackContext.Provider>
  )
}