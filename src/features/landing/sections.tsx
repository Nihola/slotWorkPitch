import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, BadgeCheck, CalendarClock, Flag, Languages, Lock, MessageCircle, ShieldCheck, Sparkles, Star, Users } from 'lucide-react'
import AvailabilityCalendar from '../../components/AvailabilityCalendar'
import JobCard from '../../components/JobCard'
import MatchScore from '../../components/MatchScore'
import { jobs as allJobs } from '../../data/jobs'
import { mockSeeker } from '../../services/mockSeeker'
import { calculateMatch, matchLabel } from '../../utils/matching'
import { cellsToRanges, rangesToCells } from '../../utils/availability'
import { useReveal } from '../../hooks/useMotion'
import type { SlotKind } from '../../types'
import { t as tr } from '../../i18n'

const live = allJobs.filter(j => j.moderation === 'approved')
export const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
const cardCls = 'spotlight rounded-3xl border border-line bg-surface p-6'
const primaryBtn = 'inline-flex w-full items-center justify-center gap-2 sm:w-auto rounded-2xl bg-gradient-to-br from-brand to-violet px-6 py-3.5 font-bold text-white'
const ghostBtn = 'inline-flex w-full items-center justify-center gap-2 sm:w-auto rounded-2xl border border-line-strong bg-surface/60 px-6 py-3.5 font-bold backdrop-blur hover:border-brand/60'

/** A landing section that fades up as it scrolls into view. */
function Section({ id, eyebrow, title, lead, children }: { id?: string; eyebrow?: string; title: string; lead?: string; children: ReactNode }) {
  const ref = useReveal<HTMLElement>()
  return (
    <section id={id} ref={ref} className="reveal scroll-mt-24 py-16 md:py-20">
      {eyebrow && <p className="mb-3 text-sm font-extrabold uppercase tracking-[.14em] text-brandfg">{eyebrow}</p>}
      <h2 className="max-w-3xl text-3xl font-extrabold tracking-tight md:text-5xl">{title}</h2>
      {lead && <p className="mt-4 max-w-2xl text-lg text-muted">{lead}</p>}
      <div className="mt-10">{children}</div>
    </section>
  )
}

/** Splits a sentence into words that rise in one after another. Works for any language the sentence is translated into. */
function Words({ text }: { text: string }) {
  const words = text.split(' ')
  return <>{words.map((w, i) => <span key={i}><span className="word" style={{ animationDelay: `${80 + i * 70}ms` }}>{w}</span>{i < words.length - 1 ? ' ' : ''}</span>)}</>
}

/** Sample roles scrolling by under the hero (decorative; pauses on hover, stops when motion is reduced). */
export function RoleMarquee() {
  const roles = ['Tutor', 'Barista', 'Event host', 'Call centre', 'Waiter', 'Courier', 'Cashier', 'Data entry', 'Tour guide', 'Warehouse helper', 'Receptionist', 'Translator']
  const row = roles.map(r => <span key={r} className="mx-2 inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-line bg-surface/80 px-4 py-2 text-sm font-semibold shadow-soft"><span className="h-1.5 w-1.5 rounded-full bg-gradient-to-r from-brand to-violet" />{tr(r)}</span>)
  return (
    <div aria-hidden="true" className="marquee -mx-4 overflow-hidden py-3 sm:-mx-5">
      <div className="marquee-track">{row}{row}</div>
    </div>
  )
}

/** Thin gradient bar at the top of the window that fills as the page scrolls. */
export const ScrollProgress = () => <div aria-hidden="true" className="scroll-progress" />

/** Soft, slowly drifting colour blobs behind the hero and the final call to action. */
const Blobs = () => (
  <div aria-hidden="true" className="pointer-events-none absolute -inset-x-40 -top-24 bottom-0 -z-10">
    <div className="absolute -left-24 top-0 h-72 w-72 animate-blob rounded-full bg-brand/25 blur-3xl" />
    <div className="absolute right-0 top-24 h-80 w-80 animate-blob rounded-full bg-violet/25 blur-3xl [animation-delay:-6s]" />
    <div className="absolute bottom-0 left-1/3 h-64 w-64 animate-blob rounded-full bg-mint/20 blur-3xl [animation-delay:-12s]" />
  </div>
)

export function Hero() {
  const [cells, setCells] = useState<Map<string, SlotKind>>(() => rangesToCells(mockSeeker.availability))
  const best = useMemo(() => { const me = { ...mockSeeker, availability: cellsToRanges(cells) }; return live.map(job => ({ job, m: calculateMatch(job, me) })).sort((a, b) => b.m.overall - a.m.overall)[0] }, [cells])
  return (
    <header className="relative grid items-center gap-12 pb-10 pt-8 md:pt-14 lg:grid-cols-[1fr_1.1fr]">
      <Blobs />
      <div className="animate-fade-up">
        <p className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/70 px-3 py-1.5 text-sm font-bold backdrop-blur">
          <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-mint opacity-60 motion-reduce:hidden" /><span className="relative inline-flex h-2 w-2 rounded-full bg-mint" /></span>
          {tr('Availability-first job matching')}
        </p>
        <h1 className="mt-5 text-[2.75rem] font-extrabold leading-[1.04] tracking-tight sm:text-6xl xl:text-7xl"><Words text={tr('Find work that fits your life.')} /></h1>
        <svg aria-hidden="true" viewBox="0 0 300 14" className="mt-2 h-3 w-48 md:w-64" preserveAspectRatio="none"><path d="M2 10 C 60 2, 120 2, 160 7 S 260 13, 298 4" fill="none" stroke="url(#hero-underline)" strokeWidth="4" strokeLinecap="round" /><defs><linearGradient id="hero-underline"><stop stopColor="#3B5BFF" /><stop offset=".5" stopColor="#7C4DFF" /><stop offset="1" stopColor="#14B87E" /></linearGradient></defs></svg>
        <p className="mt-5 max-w-lg text-lg text-muted md:text-xl">{tr('Most job sites ask what job you want. Slotwork asks when you can work, then matches jobs to your skills, location, and schedule.')}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link to="/register?role=seeker" className={primaryBtn}>{tr('Find a job')}<ArrowRight size={18} aria-hidden="true" /></Link>
          <Link to="/register?role=employer" className={ghostBtn}>{tr('Hire flexible talent')}</Link>
        </div>
        <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold text-muted">
          <li className="inline-flex items-center gap-1.5"><ShieldCheck size={16} className="text-mintfg" aria-hidden="true" />{tr('Moderated jobs')}</li>
          <li className="inline-flex items-center gap-1.5"><CalendarClock size={16} className="text-brandfg" aria-hidden="true" />{tr('Matched to your hours')}</li>
          <li className="inline-flex items-center gap-1.5"><Languages size={16} className="text-violetfg" aria-hidden="true" />English · Русский · Oʻzbekcha</li>
        </ul>
        <p className="mt-3 text-sm text-muted">{tr('Free for job seekers · Every job is reviewed before it goes live')}</p>
      </div>

      <div className="relative animate-fade-up [animation-delay:120ms]">
        <div className="glass glow-border isolate rounded-4xl border border-line/80 p-5 shadow-lift md:p-6" aria-label={tr('Interactive availability demo')}>
          <div className="mb-3 flex items-start justify-between gap-3">
            <div><b className="text-lg">{tr('Try it: paint your week')}</b><p className="text-sm text-muted">{tr('Drag across the hours you can work. Watch the best match change.')}</p></div>
            <Sparkles className="shrink-0 text-violetfg" size={22} aria-hidden="true" />
          </div>
          <AvailabilityCalendar value={cells} onChange={setCells} />
          <div className="mt-4 flex items-center gap-4 rounded-2xl border border-line bg-surface p-3 shadow-soft" aria-live="polite">
            <MatchScore value={best.m.overall} size={64} />
            <div className="min-w-0"><b className="block truncate">{best.job.title}</b><p className="text-sm text-muted">{best.job.company} · {matchLabel(best.m.overall)}</p>
              <p className="text-sm font-semibold text-mintfg">{best.m.schedule === 100 ? tr('Your schedule matches this opportunity.') : `Your schedule covers ${best.m.schedule}% of the hours.`}</p></div>
          </div>
        </div>
        {/* floating accents (decorative) */}
        <div aria-hidden="true" className="absolute -left-4 -top-5 hidden animate-float items-center gap-2 rounded-2xl border border-line bg-surface px-3 py-2 text-sm font-bold shadow-lift sm:flex">
          <span className="grid h-7 w-7 place-items-center rounded-full bg-mintfill text-white"><BadgeCheck size={16} /></span>{tr('Verified employers')}
        </div>
        <div aria-hidden="true" className="absolute -bottom-5 -right-3 hidden animate-float items-center gap-2 rounded-2xl border border-line bg-surface px-3 py-2 text-sm font-bold shadow-lift [animation-delay:-3s] sm:flex">
          <span className="grid h-7 w-7 place-items-center rounded-full bg-gradient-to-br from-brand to-violet text-white"><MessageCircle size={15} /></span>{tr('Direct conversations')}
        </div>
      </div>
    </header>
  )
}

/** Bento grid of what makes the product different. */
export function Stats() {
  const ref = useReveal<HTMLDivElement>()
  const week = [[0, 1, 1, 1, 0, 0], [0, 1, 1, 0, 0, 0], [0, 0, 1, 1, 1, 0], [1, 1, 0, 0, 0, 0], [0, 1, 1, 1, 1, 0]]
  return (
    <div ref={ref} className="reveal">
      <div className="grid gap-4 md:grid-cols-4 md:grid-rows-2">
        <div className={`${cardCls} relative overflow-hidden md:col-span-2 md:row-span-2`}>
          <CalendarClock className="text-brandfg" size={26} aria-hidden="true" />
          <p className="mt-4 text-2xl font-extrabold tracking-tight">{tr('Schedule-first matching')}</p>
          <p className="mt-1 max-w-sm text-muted">{tr('See how a shift fits your week before you apply.')}</p>
          <div aria-hidden="true" className="mt-6 grid gap-1.5">
            {week.map((row, d) => <div key={d} className="grid grid-cols-6 gap-1.5">{row.map((on, h) => <span key={h} className={`h-6 rounded-md ${on ? 'bg-gradient-to-r from-brand to-violet' : 'bg-raised'}`} style={on ? { opacity: 0.55 + h * 0.08 } : undefined} />)}</div>)}
          </div>
          <span aria-hidden="true" className="absolute -bottom-16 -right-16 h-48 w-48 rounded-full bg-violet/20 blur-3xl" />
        </div>
        <div className={`${cardCls} md:col-span-2`}>
          <Users className="text-violetfg" size={24} aria-hidden="true" />
          <p className="mt-3 text-lg font-extrabold">{tr('Skills and location')}</p><p className="mt-1 text-sm text-muted">{tr('Compare relevant experience and commute area.')}</p>
        </div>
        <div className={cardCls}>
          <ShieldCheck className="text-mintfg" size={24} aria-hidden="true" />
          <p className="mt-3 font-extrabold">{tr('Reviewed job listings')}</p><p className="mt-1 text-sm text-muted">{tr('Every listing is checked before it goes live.')}</p>
        </div>
        <div className={`${cardCls} bg-gradient-to-br from-brand to-violet text-white`}>
          <MessageCircle size={24} aria-hidden="true" />
          <p className="mt-3 font-extrabold">{tr('Direct conversations')}</p><p className="mt-1 text-sm text-white/80">{tr('Message employers from the application workflow.')}</p>
        </div>
      </div>
      <p className="mt-3 text-xs text-muted">{tr('Sample marketplace content for product demonstration, not real customer or hiring data.')}</p>
    </div>
  )
}

export function HowItWorks() {
  const steps = [['Create your profile', 'Skills, experience, and where you live.', 'from-brand to-brand'], ['Set your availability', 'Paint the hours you can work each week.', 'from-brand to-violet'], ['Discover compatible jobs', 'Every job shows how much of its schedule you cover.', 'from-violet to-cyan-500'], ['Apply and connect', 'Pick a shift and chat with the employer.', 'from-cyan-500 to-mint']]
  return (
    <Section id="how" title={tr('How it works')} lead={tr('From sign-up to your first shift in four steps.')}>
      <ol className="relative grid gap-4 md:grid-cols-4">
        <span aria-hidden="true" className="absolute left-8 right-8 top-[2.6rem] hidden h-0.5 bg-gradient-to-r from-brand via-violet to-mint opacity-30 md:block" />
        {steps.map(([title, detail, grad], i) => (
          <li key={title} className={`${cardCls} relative transition hover:-translate-y-1`}>
            <span className={`mb-4 grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br ${grad} font-extrabold text-white shadow-glow`}>{i + 1}</span>
            <b className="text-lg">{tr(title)}</b><p className="mt-1 text-sm text-muted">{tr(detail)}</p>
          </li>
        ))}
      </ol>
    </Section>
  )
}

export function WhyAvailability() {
  const pill = 'rounded-xl px-3 py-1.5 text-sm font-bold'
  return (<Section id="why" title={tr('Why availability matters')} lead="A great job is useless if the hours clash with your classes or your other work.">
    <div className="grid gap-4 md:grid-cols-2">
      <div className={cardCls}><b className="text-lg">{tr('Traditional job search')}</b><p className="mt-1 text-sm text-muted">{tr("You scroll hundreds of listings, then discover the hours don't work.")}</p>
        <div className="mt-6 flex flex-wrap items-center gap-2 text-muted"><span className={`${pill} bg-raised`}>{tr('Job')}</span><ArrowRight size={16} aria-hidden="true" /><span className={`${pill} bg-raised`}>{tr('Candidate')}</span></div></div>
      <div className="relative overflow-hidden rounded-3xl border border-brand/40 bg-gradient-to-br from-brand/10 to-violet/10 p-6"><b className="text-lg">{tr('Slotwork')}</b><p className="mt-1 text-sm text-muted">{tr('Schedule is part of the match from the first result.')}</p>
        <div className="mt-6 flex flex-wrap items-center gap-2">{['Job', 'Skills', 'Schedule', 'Location'].map((x, i) => <span key={x} className="flex items-center gap-2"><span className={`${pill} bg-gradient-to-br from-brand to-violet text-white`}>{tr(x)}</span>{i < 3 && <span className="font-bold text-muted">+</span>}</span>)}<ArrowRight size={16} aria-hidden="true" /><span className={`${pill} bg-mintfill text-white`}>{tr('Best match')}</span></div></div>
    </div></Section>)
}

export function Featured() {
  const top = live.map(job => ({ job, m: calculateMatch(job, mockSeeker) })).sort((a, b) => b.m.overall - a.m.overall).slice(0, 3)
  return (<Section title={tr('Jobs that fit real schedules')} lead="A taste of what's live right now. Sign up to see your own match scores."><div className="stagger grid gap-3">{top.map(({ job, m }) => <JobCard key={job.id} job={job} match={m} />)}</div></Section>)
}

export function ShiftDemo() {
  const [b, setB] = useState(13)
  const covered = Array.from({ length: 9 }, (_, i) => 9 + i).filter(h => h < 13 || h >= b).length
  const pct = Math.round((covered / 9) * 100), p = (h: number) => `${((h - 9) / 9) * 100}%`
  const bar = (left: string, width: string, cls: string, label: string) => <div className={`absolute inset-y-0 flex items-center justify-center rounded-lg text-xs font-bold text-white transition-all duration-300 ${cls}`} style={{ left, width }}>{label}</div>
  return (<Section id="shifts" eyebrow={tr('For employers')} title={tr('Cover a shift with more than one person')} lead="Employers don't need one person for every hour. Slide Candidate B's start time and watch coverage change.">
    <div className={cardCls}><b>{tr('Restaurant assistant · needs 09:00–18:00')}</b>
      <div className="mt-5 grid gap-2.5 text-sm font-semibold"><div className="grid grid-cols-[96px_1fr] items-center gap-3"><span>{tr('Candidate A')}</span><div className="relative h-9 rounded-lg bg-raised">{bar(p(9), `${(4 / 9) * 100}%`, 'bg-brand', '09–13')}</div></div>
        <div className="grid grid-cols-[96px_1fr] items-center gap-3"><span>{tr('Candidate B')}</span><div className="relative h-9 rounded-lg bg-raised">{bar(p(b), `${((18 - b) / 9) * 100}%`, 'bg-violet', `${String(b).padStart(2, '0')}–18`)}</div></div>
        <div className="grid grid-cols-[96px_1fr] items-center gap-3"><span className="text-redfg">{tr('Gap')}</span><div className="relative h-9 rounded-lg bg-raised">{b > 13 && <div className="absolute inset-y-0 rounded-lg border border-dashed border-red-500 bg-red-500/20 transition-all duration-300" style={{ left: p(13), width: `${((b - 13) / 9) * 100}%` }} />}</div></div></div>
      <label htmlFor="b-start" className="mt-5 block text-sm font-semibold">{tr('Candidate B starts at')} {b}:00</label><input id="b-start" type="range" min={11} max={17} value={b} onChange={e => setB(Number(e.target.value))} className="mt-1 w-full accent-violet" />
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-raised" aria-hidden="true"><div className={`h-2 rounded-full transition-all duration-500 ${pct === 100 ? 'bg-mint' : 'bg-amber-500'}`} style={{ width: `${pct}%` }} /></div>
      <p className="mt-3 flex flex-wrap items-center gap-3" aria-live="polite"><span className={`text-4xl font-extrabold tabular-nums ${pct === 100 ? 'text-mintfg' : 'text-amberfg'}`}>{pct}%</span><span className={`rounded-full px-3 py-1 text-sm font-extrabold text-white ${pct === 100 ? 'bg-mintfill' : 'bg-amberfill'}`}>{pct === 100 ? tr('Full coverage') : tr('Partial coverage')}</span>{pct < 100 && <span className="text-sm text-muted">{b - 13} {tr('hour')}{b - 13 > 1 ? tr('s') : ''} {tr('unstaffed')}</span>}</p></div></Section>)
}

export function Audiences() {
  const seeker = ['Flexible work around your life', 'Recommendations ranked by schedule fit', 'Availability you paint once, reused everywhere', 'One-tap applications', 'Direct chat with employers']
  const employer = ['Verified, moderated listings', 'Candidates ranked by schedule fit', 'Shift coverage across several people', 'A simple hiring pipeline', 'Clear status for every applicant']
  const list = (items: string[]) => <ul className="mt-4 grid gap-2.5 text-sm">{items.map(i => <li key={i} className="flex gap-2"><BadgeCheck size={18} className="mt-0.5 shrink-0 text-mintfg" aria-hidden="true" />{tr(i)}</li>)}</ul>
  return (<Section id="audiences" title={tr('Built for both sides of the schedule')}><div className="grid gap-4 md:grid-cols-2">
    <div className={`${cardCls} transition hover:-translate-y-1`}><b className="text-xl">{tr('For job seekers')}</b>{list(seeker)}<Link to="/register?role=seeker" className="mt-6 inline-flex items-center gap-1 font-bold text-brandfg hover:gap-2">{tr('Create a job seeker account →')}</Link></div>
    <div className={`${cardCls} transition hover:-translate-y-1`}><b className="text-xl">{tr('For employers')}</b>{list(employer)}<Link to="/register?role=employer" className="mt-6 inline-flex items-center gap-1 font-bold text-brandfg hover:gap-2">{tr('Create an employer account →')}</Link></div></div></Section>)
}

export function Trust() {
  const items: [typeof ShieldCheck, string, string][] = [[BadgeCheck, 'Verified employers', 'Four visible levels, from unverified to trusted.'], [ShieldCheck, 'Moderated jobs', 'Every listing is reviewed before it goes live.'], [Flag, 'Easy reporting', 'Flag a scam or misleading job in two taps.'], [Star, 'Reputation', 'Ratings and completed jobs build trust over time.'], [Lock, 'Secure messaging', 'Conversations stay inside the platform.']]
  return (<Section id="trust" title={tr('Trust and safety')}><ul className="stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-5">{items.map(([Icon, title, detail]) => <li key={title} className={`${cardCls} transition hover:-translate-y-1`}><span className="mb-3 grid h-10 w-10 place-items-center rounded-xl bg-brand/10"><Icon className="text-brandfg" size={20} aria-hidden="true" /></span><b>{tr(title)}</b><p className="mt-1 text-sm text-muted">{tr(detail)}</p></li>)}</ul></Section>)
}

export function FinalCta() {
  const ref = useReveal<HTMLElement>()
  return (
    <section ref={ref} className="reveal relative my-12 overflow-hidden rounded-4xl bg-gradient-to-br from-ink via-[#2A2D8F] to-violet px-6 py-16 text-center text-white md:py-20">
      <div aria-hidden="true" className="absolute inset-0 opacity-[.12] [background-image:linear-gradient(white_1px,transparent_1px),linear-gradient(90deg,white_1px,transparent_1px)] [background-size:40px_40px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]" />
      <div aria-hidden="true" className="absolute -left-20 -top-20 h-72 w-72 animate-blob rounded-full bg-brand/40 blur-3xl" />
      <div aria-hidden="true" className="absolute -bottom-24 -right-10 h-72 w-72 animate-blob rounded-full bg-mint/30 blur-3xl [animation-delay:-8s]" />
      <h2 className="relative mx-auto max-w-2xl text-3xl font-extrabold tracking-tight md:text-5xl">{tr("Your schedule shouldn't limit your opportunities.")}</h2>
      <div className="relative mt-8 flex flex-wrap justify-center gap-3">
        <Link to="/register?role=seeker" className="inline-flex items-center gap-2 rounded-2xl bg-white px-6 py-3.5 font-bold text-ink shadow-lift hover:-translate-y-0.5">{tr('Find your match')}<ArrowRight size={18} aria-hidden="true" /></Link>
        <Link to="/register?role=employer" className="rounded-2xl border border-white/40 px-6 py-3.5 font-bold backdrop-blur hover:bg-white/10">{tr('Hire talent')}</Link>
      </div>
    </section>
  )
}
