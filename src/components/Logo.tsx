import { t } from '../i18n'
/** Brand mark (three time slots, the last one "filled") + wordmark. The mark is decorative; the text is the accessible name. */
export function LogoMark({ className = '' }: { className?: string }) {
  return (
    <span aria-hidden="true" className={`grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-gradient-to-br from-brand to-violet shadow-glow ${className}`}>
      <svg viewBox="0 0 20 20" width="16" height="16"><rect x="3" y="3" width="14" height="3.2" rx="1.6" fill="white" opacity=".55" /><rect x="3" y="8.4" width="9" height="3.2" rx="1.6" fill="white" opacity=".8" /><rect x="3" y="13.8" width="14" height="3.2" rx="1.6" fill="#3DDC9A" /></svg>
    </span>
  )
}
export default function Logo({ className = '' }: { className?: string }) {
  return <span className={`inline-flex items-center gap-2 font-extrabold tracking-tight ${className || 'text-xl'}`}><LogoMark />{t('Slotwork')}</span>
}
