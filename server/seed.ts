import { randomUUID } from 'node:crypto'
import { all, get, run, tx, type DB } from './db.js'
import type { Ctx } from './context'
import { hashPassword } from './security.js'
import { jobs } from '../src/data/jobs.js'
import { candidates } from '../src/data/candidates.js'
import { mockSeeker } from '../src/services/mockSeeker.js'
import { jobData } from './routes/jobs.js'
import { validatePassword, validateEmail } from './validation.js'
import type { ApplicationStatus, JobSeeker } from '../src/types'

export const DEMO_PASSWORD = 'demo1234'
const ago = (now: number, min: number) => new Date(now - min * 60_000).toISOString()
const SEED_LOCK = 724_001   // Postgres advisory lock id: several cold-starting serverless instances must not seed at once

interface DemoUser { key: string; email: string; name: string; role: 'seeker' | 'employer' | 'admin'; profile: JobSeeker | null }
const DEMO_USERS: DemoUser[] = [
  { key: 's1', email: 'seeker@demo.test', name: mockSeeker.name, role: 'seeker', profile: { ...mockSeeker, email: 'seeker@demo.test' } },
  { key: 'e2', email: 'employer@demo.test', name: 'Osh Markaz', role: 'employer', profile: null },
  { key: 'a1', email: 'admin@demo.test', name: 'Platform Admin', role: 'admin', profile: null },
  // Sample applicants, so the employer's pipeline and shift-coverage planner have real people to work with.
  ...candidates.map(c => ({ key: c.id, email: c.email, name: c.name, role: 'seeker' as const, profile: c })),
]

/**
 * Demo accounts and sample marketplace data, only when SEED_DEMO is on (default: off in production).
 * Missing demo logins are always added; marketplace data is added only while there are no jobs, so real data is never touched or duplicated.
 */
export async function seedDemo(ctx: Ctx) {
  const now = ctx.now(), at = new Date(now).toISOString()
  // Hash only for accounts that are missing (hashing is deliberately slow and this runs on every cold start). One salt per account.
  const present = new Set((await all<{ email: string }>(ctx.db, `SELECT email FROM users WHERE email IN (${DEMO_USERS.map(() => '?').join(',')})`, ...DEMO_USERS.map(u => u.email))).map(r => r.email))
  // Fast path for every cold start after the first: nothing to add, so skip the transaction entirely.
  if (present.size === DEMO_USERS.length && await get(ctx.db, 'SELECT 1 FROM jobs LIMIT 1')) return
  const hashes = new Map(await Promise.all(DEMO_USERS.filter(u => !present.has(u.email)).map(async u => [u.email, await hashPassword(DEMO_PASSWORD)] as const)))
  await tx(ctx.db, async t => {
    if (t.dialect === 'pg') await run(t, 'SELECT pg_advisory_xact_lock(?)', SEED_LOCK)
    const ids: Record<string, string> = {}
    for (const u of DEMO_USERS) {
      const existing = await get<{ id: string }>(t, 'SELECT id FROM users WHERE email = ?', u.email)
      if (existing) { ids[u.key] = existing.id; continue }
      const hash = hashes.get(u.email) ?? await hashPassword(DEMO_PASSWORD)   // rare: the account changed between the first check and taking the lock
      // Keep the short demo ids on a fresh database; use a random id if that one is somehow taken.
      const id = (await get(t, 'SELECT 1 FROM users WHERE id = ?', u.key)) ? randomUUID() : u.key
      const profile = u.profile && { ...u.profile, id }
      await run(t, 'INSERT INTO users (id, email, name, role, pw_hash, onboarded, profile, created_at) VALUES (?,?,?,?,?,1,?,?)', id, u.email, u.name, u.role, hash, profile ? JSON.stringify(profile) : null, at)
      ids[u.key] = id
    }
    if (await get(t, 'SELECT 1 FROM jobs LIMIT 1')) return
    await seedMarketplace(t, now, ids)
  })
}

async function seedMarketplace(db: DB, now: number, ids: Record<string, string>) {
  const uid = (key: string) => ids[key] ?? key   // sample jobs from other companies keep their placeholder employer ids
  const profileOf = async (key: string) => JSON.parse((await get<{ profile: string }>(db, 'SELECT profile FROM users WHERE id = ?', uid(key)))!.profile) as JobSeeker
  for (const j of jobs) await run(db, 'INSERT INTO jobs (id, employer_id, moderation, posted_at, data) VALUES (?,?,?,?,?)', j.id, uid(j.employerId), j.moderation, j.postedAt, jobData(j as unknown as Record<string, unknown>))

  /** One application with its conversation, message thread and status history, exactly as the API would create it. */
  async function apply(id: string, seekerKey: string, jobId: string, shiftId: string | undefined, statuses: ApplicationStatus[], startMin: number, thread: [string, string, number][]) {
    const job = jobs.find(j => j.id === jobId)!, shift = job.schedule.shifts.find(s => s.id === shiftId), candidate = await profileOf(seekerKey)
    const employer = uid(job.employerId), seeker = uid(seekerKey), conv = `c-${id}`
    const history = statuses.map((status, i) => ({ status, at: ago(now, startMin - i * Math.floor(startMin / statuses.length)) }))
    const message = thread.find(([who]) => who === 'seeker')?.[1]
    await run(db, 'INSERT INTO applications (id, job_id, seeker_id, employer_id, status, created_at, updated_at, data) VALUES (?,?,?,?,?,?,?,?)', id, jobId, seeker, employer, statuses.at(-1)!, history[0].at, history.at(-1)!.at,
      JSON.stringify({ jobTitle: job.title, company: job.company, candidate, shiftId: shift?.id, shiftLabel: shift?.label, shiftStart: shift?.startHour, shiftEnd: shift?.endHour, message, conversationId: conv, history }))
    const last = thread.at(-1)
    await run(db, 'INSERT INTO conversations (id, application_id, job_id, job_title, company, shift_label, seeker_id, seeker_name, employer_id, last_message, last_at, unread_seeker, unread_employer) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',
      conv, id, jobId, job.title, job.company, shift?.label ?? null, seeker, candidate.name, employer, last?.[1] ?? 'Application submitted', last ? ago(now, last[2]) : history[0].at, last?.[0] === 'employer' ? 1 : 0, last?.[0] === 'seeker' ? 1 : 0)
    for (const [n, [who, body, min]] of thread.entries())
      await run(db, 'INSERT INTO messages (id, conversation_id, sender_id, sender_name, body, sent_at) VALUES (?,?,?,?,?,?)', `m-${id}-${n}`, conv, who === 'seeker' ? seeker : employer, who === 'seeker' ? candidate.name : job.company, body, ago(now, min))
  }
  await apply('app-demo1', 's1', 'j2', 'sh2', ['submitted', 'under_review', 'shortlisted'], 2880, [['seeker', "Hello! I'm interested in the afternoon shift.", 2880], ['employer', 'Hi Dilnoza, thanks for applying. Can you start next week?', 175]])
  await apply('app-demo2', 'c1', 'j2', 'sh1', ['submitted', 'under_review'], 1500, [['seeker', 'I can cover the morning shift every weekday.', 1500]])
  await apply('app-demo3', 'c2', 'j2', 'sh2', ['submitted'], 600, [['seeker', 'I worked at a cafe for two years and I am free in the afternoons.', 600]])
  await apply('app-demo4', 'c3', 'j2', undefined, ['submitted', 'interview'], 2200, [['seeker', 'Evenings and late afternoons work best for me.', 2200], ['employer', 'Could you come in on Thursday at 16:00 for a short interview?', 900]])
  await apply('app-demo5', 'c4', 'j1', 'sh3', ['submitted', 'shortlisted'], 1900, [])
  await apply('app-demo6', 'c5', 'j3', undefined, ['submitted'], 300, [])

  const s1 = uid('s1'), e2 = uid('e2')
  for (const [id, user, cat, kind, params, body, link, ref, read, min] of [
    ['n-seed1', s1, 'applications', 'application.shortlisted', { company: 'Osh Markaz', job: 'Restaurant assistant' }, 'Your application for Restaurant assistant was shortlisted.', '/applications/app-demo1', null, 0, 180],
    ['n-seed2', s1, 'messages', 'chat.new', { name: 'Osh Markaz' }, 'New message from Osh Markaz.', '/messages?c=c-app-demo1', 'c-app-demo1', 0, 175],
    ['n-seed3', s1, 'jobs', 'job.match', { job: 'English tutor', company: 'Bright Academy', percent: 94 }, 'New 94% match found: English tutor at Bright Academy.', '/jobs/j1', null, 1, 600],
    ['n-seed4', e2, 'applications', 'application.new', { name: 'Madina S.', job: 'Restaurant assistant' }, 'Madina S. applied to Restaurant assistant.', '/employer/applications', null, 0, 600],
    ['n-seed5', e2, 'applications', 'application.new', { name: 'Dilnoza K.', job: 'Restaurant assistant' }, 'Dilnoza K. applied to Restaurant assistant.', '/employer/applications', null, 1, 2880],
  ] as const) await run(db, 'INSERT INTO notifications (id, user_id, category, kind, params, body, link, ref, read, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)', id, user, cat, kind, JSON.stringify(params), body, link, ref, read, ago(now, min))
  for (const [id, target, reason, rep, details, min] of [
    ['r-seed1', 'j8', 'scam', 'seed-1', 'They asked me to pay a fee before I could start.', 3000],
    ['r-seed2', 'j8', 'payment_scam', 'seed-2', null, 2900],
    ['r-seed3', 'j5', 'misleading', 'seed-3', 'The hours discussed at the interview were different.', 3100],
  ] as const) await run(db, "INSERT INTO reports (id, target_id, reason, details, reporter_id, status, created_at) VALUES (?,?,?,?,?, 'open', ?)", id, target, reason, details, rep, ago(now, min))
}

/** In production, the first admin is created from ADMIN_EMAIL / ADMIN_PASSWORD (never from source code). */
export async function ensureAdmin(ctx: Ctx) {
  const { db, cfg } = ctx
  if (!cfg.adminEmail || !cfg.adminPassword || await get(db, "SELECT 1 FROM users WHERE role = 'admin'")) return
  const bad = validateEmail(cfg.adminEmail) || validatePassword(cfg.adminPassword)
  if (bad) { console.warn(`ADMIN_EMAIL / ADMIN_PASSWORD ignored: ${bad}`); return }
  await run(db, "INSERT INTO users (id, email, name, role, pw_hash, onboarded, created_at) VALUES (?,?,?,'admin',?,1,?)", randomUUID(), cfg.adminEmail.trim().toLowerCase(), 'Administrator', await hashPassword(cfg.adminPassword), new Date(ctx.now()).toISOString())
  console.log(`Created admin account for ${cfg.adminEmail}`)
}
