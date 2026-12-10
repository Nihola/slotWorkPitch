import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { AlertCircle, Info } from 'lucide-react'
export type ToastTone = 'success' | 'error' | 'info'
const ToastCtx = createContext<(msg: string, tone?: ToastTone) => void>(() => {})
export const useToast = () => useContext(ToastCtx)
const DURATION = 2600

/** A checkmark that draws itself in. */
const Check = () => (
  <span aria-hidden="true" className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-mint">
    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" strokeDasharray="24" className="animate-draw-check" /></svg>
  </span>
)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<{ id: number; msg: string; tone: ToastTone }[]>([])
  const push = useCallback((msg: string, tone: ToastTone = 'success') => {
    const id = Date.now() + Math.random()
    setItems(l => [...l.slice(-2), { id, msg, tone }])   // at most three on screen
    setTimeout(() => setItems(l => l.filter(i => i.id !== id)), DURATION)
  }, [])
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex flex-col items-center gap-2 px-4">
        {items.map(i => (
          <div key={i.id} className="flex animate-toast-in items-center gap-3 rounded-2xl bg-ink/95 py-2.5 pl-3 pr-5 text-sm font-semibold text-white shadow-lift backdrop-blur dark:bg-white/95 dark:text-ink">
            {i.tone === 'success' ? <Check /> : i.tone === 'error' ? <AlertCircle size={22} aria-hidden="true" className="shrink-0 text-red-400 dark:text-redfill" /> : <Info size={22} aria-hidden="true" className="shrink-0 text-sky-300 dark:text-skyfg" />}{i.msg}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}
