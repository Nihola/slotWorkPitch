import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { t } from '../i18n'

const FOCUSABLE = 'a[href],button:not([disabled]),textarea:not([disabled]),input:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])'
/** Accessible dialog: focus moves in, Tab is trapped, Escape closes, and focus returns to what opened it. */
export default function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null)
  const close = useRef(onClose); close.current = onClose
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    const el = panel.current; el?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { close.current(); return }
      if (e.key !== 'Tab' || !el) return
      const items = Array.from(el.querySelectorAll<HTMLElement>(FOCUSABLE)); if (!items.length) return
      const first = items[0], last = items[items.length - 1], active = document.activeElement
      if (e.shiftKey && (active === first || active === el)) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('keydown', onKey); opener?.focus?.() }
  }, [])
  return (
    <div className="fixed inset-0 z-40 grid place-items-end sm:place-items-center">
      <button type="button" tabIndex={-1} aria-hidden="true" onClick={onClose} className="absolute inset-0 animate-fade-in cursor-default bg-ink/50 backdrop-blur-sm" />
      <div ref={panel} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} className="animate-sheet relative max-h-[92dvh] w-full overflow-y-auto overscroll-contain rounded-t-3xl bg-surface p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6 shadow-lift outline-none sm:max-w-lg sm:rounded-3xl">
        <span aria-hidden="true" className="mx-auto -mt-2 mb-3 block h-1.5 w-10 rounded-full bg-line-strong sm:hidden" />
        <div className="mb-4 flex items-center justify-between"><h2 className="text-xl font-extrabold">{title}</h2>
          <button onClick={onClose} aria-label={t('Close')} className="grid h-9 w-9 place-items-center rounded-lg border border-line"><X size={16} /></button></div>
        {children}
      </div>
    </div>
  )
}
