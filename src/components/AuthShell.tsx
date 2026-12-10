import { Link } from 'react-router-dom'
import type { ReactNode } from 'react'
import { BadgeCheck } from 'lucide-react'
import LanguageSwitcher from './LanguageSwitcher'
import Logo from './Logo'
import { t } from '../i18n'

/** Decorative preview: a week of painted hours and the match it produces. */
function Preview() {
  const rows: [string, string][] = [['Mon', 'ml-[20%] w-3/5'], ['Tue', 'ml-[20%] w-3/5'], ['Wed', 'ml-[40%] w-2/5'], ['Thu', 'ml-[10%] w-1/2'], ['Fri', 'ml-[30%] w-3/5']]
  return (
    <div aria-hidden="true" className="relative max-w-sm rounded-3xl border border-white/15 bg-white/10 p-5 shadow-2xl backdrop-blur-xl">
      <p className="text-sm font-bold text-white/80">{t('Your week')}</p>
      <div className="mt-3 grid gap-2">{rows.map(([d, c], i) => (
        <div key={d} className="flex items-center gap-3 text-xs"><span className="w-8 font-bold text-white/70">{t(d)}</span>
          <span className="h-5 flex-1 rounded-md bg-white/10"><span className={`block h-5 animate-fade-in rounded-md bg-gradient-to-r from-mint to-cyan-400 ${c}`} style={{ animationDelay: `${200 + i * 90}ms` }} /></span></div>
      ))}</div>
      <div className="mt-4 flex items-center gap-3 rounded-2xl bg-white/95 p-3 text-ink">
        <span className="grid h-11 w-11 place-items-center rounded-full border-4 border-mint text-xs font-extrabold">94%</span>
        <div><p className="text-sm font-bold">Library assistant</p><p className="flex items-center gap-1 text-xs text-slate-600">City Library <BadgeCheck size={12} className="text-[#0C724E]" /></p></div>
      </div>
      <div className="absolute -right-4 -top-4 animate-float rounded-2xl bg-white px-3 py-1.5 text-xs font-extrabold text-ink shadow-lift">{t('Schedule compatible')} ✓</div>
    </div>
  )
}

export default function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-ink via-[#2A2D8F] to-violet p-10 text-white lg:flex">
        <div aria-hidden="true" className="absolute -left-24 top-1/3 h-80 w-80 animate-blob rounded-full bg-brand/40 blur-3xl" />
        <div aria-hidden="true" className="absolute -bottom-24 right-0 h-80 w-80 animate-blob rounded-full bg-mint/25 blur-3xl [animation-delay:-9s]" />
        <div aria-hidden="true" className="absolute inset-0 opacity-[.08] [background-image:linear-gradient(white_1px,transparent_1px),linear-gradient(90deg,white_1px,transparent_1px)] [background-size:44px_44px]" />
        <Link to="/" className="relative w-fit rounded-xl"><Logo /></Link>
        <div className="relative">
          <p className="max-w-md text-4xl font-extrabold leading-tight tracking-tight xl:text-5xl">{t('Work that fits the hours you actually have.')}</p>
          <div className="mt-10"><Preview /></div>
        </div>
        <p className="relative text-sm text-white/70">{t('Demo companies and people are fictional.')}</p>
      </aside>
      <main className="flex items-center justify-center p-6">
        <div className="w-full max-w-md animate-fade-up">
          <div className="mb-6 flex items-center justify-between lg:justify-end">
            <Link to="/" className="rounded-xl lg:hidden"><Logo /></Link>
            <LanguageSwitcher />
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl">{title}</h1>
          <p className="mb-7 mt-1.5 text-muted">{subtitle}</p>
          {children}
        </div>
      </main>
    </div>
  )
}
