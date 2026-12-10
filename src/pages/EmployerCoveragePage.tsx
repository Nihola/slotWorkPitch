import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { jobService } from '../services/jobService'
import { applicationService, TRANSITIONS } from '../services/applicationService'
import { computeCoverage, coverageLabel } from '../utils/coverage'
import { calculateMatch } from '../utils/matching'
import { useToast } from '../context/ToastContext'
import CoverageTimeline, { PERSON_COLORS } from '../components/CoverageTimeline'
import CandidateCard from '../components/CandidateCard'
import type { Application, ApplicationStatus, Job } from '../types'
import { t } from '../i18n'

const DAYS = [t('Mon'), t('Tue'), t('Wed'), t('Thu'), t('Fri'), t('Sat'), t('Sun')]
/** Applicants still in the running; closed applications can't cover a shift. */
const OPEN: ApplicationStatus[] = ['submitted', 'under_review', 'shortlisted', 'interview', 'accepted']
/** People the employer has already moved forward start out selected. */
const PRESELECT: ApplicationStatus[] = ['shortlisted', 'interview', 'accepted']
const card = 'rounded-3xl border border-line bg-surface p-5'

export default function EmployerCoveragePage() {
  const { id } = useParams()
  const nav = useNavigate()
  const toast = useToast()
  const [jobs, setJobs] = useState<Job[] | null>(null)
  const [apps, setApps] = useState<Application[] | null>(null)
  const [error, setError] = useState(false)
  const [picked, setPicked] = useState<string[] | null>(null)   // application ids; null until the defaults for this job are set
  const [dayIdx, setDayIdx] = useState(0)
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => {
    setError(false)
    Promise.all([jobService.getEmployerJobs(), applicationService.listForEmployer()]).then(([j, a]) => { setJobs(j); setApps(a) }).catch(() => setError(true))
  }, [])
  useEffect(load, [load])
  useEffect(() => { setPicked(null); setDayIdx(0) }, [id])

  const job = jobs?.find(j => j.id === id)
  const ranked = useMemo(() => !job || !apps ? [] : apps
    .filter(a => a.jobId === job.id && OPEN.includes(a.status))
    .map(a => ({ a, m: calculateMatch(job, a.candidate) }))
    .sort((x, y) => y.m.overall - x.m.overall), [job, apps])
  const selected = picked ?? ranked.filter(r => PRESELECT.includes(r.a.status)).map(r => r.a.id)
  const people = useMemo(() => ranked.filter(r => selected.includes(r.a.id)).map(r => r.a.candidate), [ranked, selected])
  const cov = useMemo(() => job ? computeCoverage(job, people) : null, [job, people])

  if (error) return <div className="rounded-2xl border p-8 text-center"><p className="font-bold">{t('Something went wrong.')}</p><p className="text-muted">{t("We couldn't load your jobs. Please try again.")}</p><button onClick={load} className="mt-3 rounded-xl bg-brand px-4 py-2 font-bold text-white">{t('Try again')}</button></div>
  if (!jobs || !apps) return <div className="h-80 animate-pulse rounded-3xl bg-slate-200 dark:bg-slate-800" />
  if (!id) {
    const first = jobs.find(j => j.moderation === 'approved') ?? jobs[0]
    return first ? <Navigate to={`/employer/jobs/${first.id}`} replace />
      : <div className="rounded-2xl border p-8 text-center"><p className="font-bold">{t('No jobs yet.')}</p><Link to="/employer/jobs/new" className="mt-3 inline-block rounded-xl bg-brand px-4 py-2 font-bold text-white">{t('Post a job')}</Link></div>
  }
  if (!job || !cov) return <div className="rounded-2xl border p-8 text-center"><p className="font-bold">{t("We couldn't find that job.")}</p></div>

  const pct = Math.round(cov.ratio * 100)
  const day = job.schedule.days[Math.min(dayIdx, job.schedule.days.length - 1)]
  const dayCov = cov.perDay.find(d => d.day === day)!
  const full = pct === 100
  const toggle = (appId: string) => setPicked(selected.includes(appId) ? selected.filter(x => x !== appId) : [...selected, appId])
  const gapText = dayCov.gaps.length ? `Nobody covers ${DAYS[day]} ${dayCov.gaps.map(([a, b]) => `${a}:00–${b}:00`).join(' and ')}.` : `${DAYS[day]} is fully staffed.`
  const toShortlist = ranked.filter(r => selected.includes(r.a.id) && TRANSITIONS[r.a.status].includes('shortlisted')).map(r => r.a)

  /** Moves every selected applicant who can be shortlisted to "Shortlisted" (each one is notified by the server). */
  async function shortlist() {
    setBusy(true)
    const results = await Promise.allSettled(toShortlist.map(a => applicationService.setStatus(a.id, 'shortlisted')))
    const ok = results.filter(r => r.status === 'fulfilled').length
    setBusy(false)
    toast(ok === results.length ? `${ok} candidate${ok > 1 ? 's' : ''} shortlisted` : t("Some candidates couldn't be shortlisted. Please try again."), ok === results.length ? 'success' : 'error')
    load()
  }

  return (
    <div className="grid gap-5 pb-16">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-3xl font-extrabold tracking-tight">{t('Shift coverage')}</h1>
          <p className="text-muted">{t('Combine candidates to cover every required hour.')}</p></div>
        <label className="text-sm font-bold">{t('Job')}
          <select value={job.id} onChange={e => nav(`/employer/jobs/${e.target.value}`)} className="ml-2 rounded-xl border border-line bg-transparent px-3 py-2">
            {jobs.map(j => <option key={j.id} value={j.id} className="text-ink">{j.title}</option>)}</select></label>
      </div>

      <section className={card}>
        <div className="flex flex-wrap items-center gap-4">
          <span className={`text-6xl font-extrabold tracking-tight ${full ? 'text-mintfg' : 'text-amberfg'}`} aria-live="polite">{pct}%</span>
          <div><span className={`rounded-full px-3 py-1 text-sm font-extrabold text-white ${full ? 'bg-mintfill' : 'bg-amberfill'}`}>{coverageLabel(pct)}</span>
            <p className="mt-1 text-sm text-muted">{people.length ? `${cov.covered} of ${cov.total} required hours staffed by ${people.length} ${people.length === 1 ? 'person' : 'people'}.` : t('Add candidates below to start covering this shift.')}</p></div>
        </div>
        <div className="mt-3 h-3 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"><div className={`grow-in h-3 rounded-full transition-all duration-500 ${full ? 'bg-mint' : 'bg-amber-500'}`} style={{ width: `${pct}%` }} /></div>

        <div className="mt-5 flex flex-wrap gap-2" role="tablist" aria-label={t('Day')}>
          {job.schedule.days.map((d, i) => {
            const r = Math.round(cov.perDay[i].ratio * 100)
            return <button key={d} role="tab" aria-selected={i === dayIdx} onClick={() => setDayIdx(i)}
              className={`rounded-xl border px-3 py-1.5 text-sm font-bold ${i === dayIdx ? 'border-brand bg-brand text-white' : 'border-line'}`}>{DAYS[d]} <span className={`text-xs ${i === dayIdx ? '' : r === 100 ? 'text-mintfg' : 'text-amberfg'}`}>{r}%</span></button>
          })}
        </div>
        <div className="mt-4"><CoverageTimeline job={job} people={people} day={day} /></div>
        <p className={`mt-3 text-sm font-semibold ${dayCov.gaps.length ? 'text-redfg' : 'text-mintfg'}`}>{gapText}</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button disabled={!toShortlist.length || busy} onClick={shortlist} className="rounded-xl bg-gradient-to-br from-brand to-violet px-5 py-3 font-bold text-white disabled:opacity-50">{t('Shortlist selected')}</button>
          <button disabled={full} onClick={() => nav('/employer/jobs/new')} className="rounded-xl border border-line px-5 py-3 font-bold disabled:opacity-50">{t('Post the gap as an open shift')}</button>
        </div>
      </section>

      <section aria-label={t('Applicants')} className="grid gap-3">
        <h2 className="text-xl font-extrabold">{t('Applicants')}</h2>
        {ranked.length === 0
          ? <p className="rounded-2xl border border-dashed border-line-strong p-6 text-center text-muted">{job.moderation === 'approved' ? t('No applicants for this job yet. You will be notified when someone applies.') : t('Applicants appear here once this job is approved and live.')}</p>
          : ranked.map(({ a, m }) => { const i = selected.indexOf(a.id); return <CandidateCard key={a.id} person={a.candidate} match={m} selected={i >= 0} color={PERSON_COLORS[Math.max(i, 0) % PERSON_COLORS.length]} onToggle={() => toggle(a.id)} /> })}
      </section>
    </div>
  )
}
