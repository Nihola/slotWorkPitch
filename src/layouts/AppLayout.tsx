import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Bell, Briefcase, FileText, Home, LayoutDashboard, LogOut, Menu, MessageCircle, Moon, PlusCircle, Search, Settings, Sun, User, Users, X, type LucideIcon } from 'lucide-react'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { useAuth } from '../context/AuthContext'
import { useBadges } from '../hooks/useBadges'
import { useRouteFocus } from '../hooks/useRouteFocus'
import SkipLink from '../components/SkipLink'
import Logo from '../components/Logo'
import { homeFor } from '../utils/access'
import LanguageSwitcher from '../components/LanguageSwitcher'
import { setThemePref } from '../utils/theme'
import { t } from '../i18n'

type L = { to: string; label: string; end?: boolean; badge?: 'messages' }
/** Phone tab bar: the five screens people use most, with icons. */
type Tab = { to: string; label: string; icon: LucideIcon; end?: boolean; badge?: 'messages' }
const SEEKER_TABS: Tab[] = [{ to: '/dashboard', label: t('Home'), icon: Home }, { to: '/jobs', label: t('Jobs'), icon: Search }, { to: '/applications', label: t('Applied'), icon: FileText }, { to: '/messages', label: t('Messages'), icon: MessageCircle, badge: 'messages' }, { to: '/profile', label: t('Profile'), icon: User }]
const EMPLOYER_TABS: Tab[] = [{ to: '/employer', label: t('Home'), icon: LayoutDashboard, end: true }, { to: '/employer/jobs', label: t('Jobs'), icon: Briefcase, end: true }, { to: '/employer/jobs/new', label: t('Post'), icon: PlusCircle }, { to: '/employer/applications', label: t('Applicants'), icon: Users }, { to: '/employer/messages', label: t('Messages'), icon: MessageCircle, badge: 'messages' }]
const SEEKER: L[] = [{ to: '/dashboard', label: t('Dashboard') }, { to: '/jobs', label: t('Find jobs') }, { to: '/saved', label: t('Saved') }, { to: '/applications', label: t('Applications') }, { to: '/messages', label: t('Messages'), badge: 'messages' }, { to: '/profile', label: t('Profile') }]
const EMPLOYER: L[] = [{ to: '/employer', label: t('Overview'), end: true }, { to: '/employer/jobs', label: t('Jobs'), end: true }, { to: '/employer/jobs/new', label: t('Post a job') }, { to: '/employer/applications', label: t('Applications') }, { to: '/employer/candidates', label: t('Candidates') }, { to: '/employer/messages', label: t('Messages'), badge: 'messages' }, { to: '/employer/company', label: t('Company') }]

export default function AppLayout() {
  const { session, logout } = useAuth()
  const nav = useNavigate()
  const loc = useLocation()
  const [open, setOpen] = useState(false)
  const main = useRef<HTMLElement>(null)
  const menuBtn = useRef<HTMLButtonElement>(null)
  const closeBtn = useRef<HTMLButtonElement>(null)
  useRouteFocus(main)
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))
  const role = session?.user.role
  const badges = useBadges(session?.user.id)
  const links = !session ? [] : role === 'seeker' ? (session.onboarded ? SEEKER : []) : role === 'employer' ? EMPLOYER : []
  const notifPath = role === 'employer' ? '/employer/notifications' : '/notifications'
  const phone = useMediaQuery('(max-width: 767px)')
  const tabs = phone && links.length ? (role === 'employer' ? EMPLOYER_TABS : SEEKER_TABS) : []
  useEffect(() => setOpen(false), [loc.pathname, loc.search])
  useEffect(() => { const o = new MutationObserver(() => setDark(document.documentElement.classList.contains('dark'))); o.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] }); return () => o.disconnect() }, [])
  useEffect(() => { if (!open) return; const h = (e: KeyboardEvent) => { if (e.key === 'Escape') closeMenu() }; document.addEventListener('keydown', h); return () => document.removeEventListener('keydown', h) }, [open])

  useEffect(() => { if (open) closeBtn.current?.focus() }, [open])
  const closeMenu = () => { setOpen(false); menuBtn.current?.focus() }
  const toggleTheme = () => { const next = document.documentElement.classList.contains('dark') ? 'light' : 'dark'; setThemePref(next); setDark(next === 'dark') }
  const out = async () => { await logout(); nav('/', { replace: true }) }
  const btn = 'relative grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line hover:border-brand/50 hover:text-brandfg sm:h-10 sm:w-10'
  const item = (_l: L) => ({ isActive }: { isActive: boolean }) => `flex items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-2 ${isActive ? 'bg-brand/10 text-brandfg' : 'text-muted hover:bg-raised hover:text-ink dark:hover:text-white'}`
  const dot = (l: L) => (l.badge === 'messages' && badges.messages > 0 ? <>{' '}<span className="rounded-full bg-redfill px-1.5 text-[10px] font-extrabold text-white">{badges.messages}</span><span className="sr-only"> {t('unread')}</span></> : null)
  return (
    <div className={`mx-auto flex min-h-screen max-w-6xl flex-col px-4 sm:px-5 ${tabs.length ? 'pb-24' : ''}`}>
      <SkipLink target={main} />
      <header className="glass sticky top-3 z-30 mt-3 flex items-center gap-1 rounded-2xl border border-line/70 px-2.5 py-2 shadow-soft sm:gap-1.5 sm:px-3 sm:py-2.5">
        <Link to={homeFor(session)} className="mr-auto rounded-xl"><Logo className="text-lg sm:text-xl" /></Link>
        {links.length > 0 && <nav aria-label={t('Main')} className="hidden gap-0.5 text-sm font-bold xl:flex">{links.map(l => <NavLink key={l.to} to={l.to} end={l.end} className={item(l)}>{l.label}{dot(l)}</NavLink>)}</nav>}
        {!session && <nav aria-label={t('Main')} className="flex items-center gap-1 whitespace-nowrap text-sm font-bold"><Link to="/login" className="rounded-lg px-2 py-2 text-muted hover:text-brandfg sm:px-3">{t('Log in')}</Link><Link to="/register" className="rounded-xl bg-gradient-to-br from-brand to-violet px-3 py-2 text-white sm:px-4">{t('Get started')}</Link></nav>}
        {session && role !== 'admin' && (<>
          <Link to={notifPath} aria-label={badges.notifications ? `Notifications, ${badges.notifications} unread` : t('Notifications')} className={btn}><Bell size={18} />{badges.notifications > 0 && <span aria-hidden="true" className="absolute -right-1 -top-1 grid min-w-[18px] place-items-center rounded-full bg-redfill px-1 text-[10px] font-extrabold text-white">{badges.notifications}</span>}</Link>
          <Link to="/settings" aria-label={t('Settings')} className={`${btn} hidden xl:grid`}><Settings size={18} /></Link>
        </>)}
        <LanguageSwitcher className="hidden sm:block" />
        <button onClick={toggleTheme} aria-label={dark ? t('Switch to light mode') : t('Switch to dark mode')} className={btn}>{dark ? <Sun key="sun" size={18} className="animate-spin-in" /> : <Moon key="moon" size={18} className="animate-spin-in" />}</button>
        {session && <button onClick={out} aria-label={t('Log out')} className={btn}><LogOut size={18} /></button>}
        {links.length > 0 && <button ref={menuBtn} onClick={() => setOpen(true)} aria-label={t('Open menu')} aria-expanded={open} className={`${btn} xl:hidden`}><Menu size={18} /></button>}
      </header>
      {open && (
        <div className="fixed inset-0 z-40 xl:hidden">
          <button type="button" tabIndex={-1} aria-hidden="true" onClick={closeMenu} className="absolute inset-0 animate-fade-in cursor-default bg-ink/50 backdrop-blur-sm" />
          <nav aria-label={t('Mobile menu')} className="absolute right-0 top-0 flex h-full w-72 max-w-[85%] animate-drawer flex-col gap-1 overflow-y-auto bg-surface p-4 shadow-lift">
            <button ref={closeBtn} onClick={closeMenu} aria-label={t('Close menu')} className={`${btn} mb-2 self-end`}><X size={18} /></button>
            {links.map(l => <NavLink key={l.to} to={l.to} end={l.end} className={item(l)}>{l.label}{dot(l)}</NavLink>)}
            <NavLink to="/settings" className={item({ to: '/settings', label: 'Settings' })}>{t('Settings')}</NavLink>
          </nav>
        </div>
      )}
      <main id="main" ref={main} tabIndex={-1} className="flex-1 pt-6 outline-none"><div key={loc.pathname} className="page-enter"><Outlet /></div></main>
      {tabs.length > 0 && (
        <nav aria-label={t('Quick navigation')} className="glass fixed inset-x-3 bottom-3 z-30 grid grid-cols-5 rounded-2xl border border-line/70 p-1.5 shadow-lift" style={{ marginBottom: 'env(safe-area-inset-bottom, 0px)' }}>
          {tabs.map(({ to, label, icon: Icon, end, badge }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => `relative flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] font-bold ${isActive ? 'bg-brand/10 text-brandfg' : 'text-muted'}`}>
              <Icon size={20} aria-hidden="true" />{label}
              {badge === 'messages' && badges.messages > 0 && <span className="absolute right-[22%] top-0.5 grid min-w-[16px] place-items-center rounded-full bg-redfill px-1 text-[10px] text-white">{badges.messages}<span className="sr-only"> {t('unread')}</span></span>}
            </NavLink>
          ))}
        </nav>
      )}
      <footer className="mt-10 flex flex-col items-center gap-3 border-t border-line/70 py-8 text-center text-xs text-muted"><span>{t('Slotwork · demo companies and people are fictional')}</span><LanguageSwitcher /></footer>
    </div>
  )
}
