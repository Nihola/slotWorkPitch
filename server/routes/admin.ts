import { Router, type Request, type Response } from 'express'
import { z } from 'zod'
import type { Ctx } from '../context'
import { all, get, run, tx } from '../db.js'
import { bad, conflict, notFound, parse } from '../http.js'
import { requireRole } from '../auth.js'
import { decisionSchema } from '../schemas.js'
import { toJob, toLog, toReport, toUser, type JobRow, type LogRow, type ReportRow, type UserRow } from '../mappers.js'
import { notify, type NotifyInput } from '../notify.js'
import { computeRisk, type Risk } from '../../src/utils/risk.js'
import type { Job, ModerationEntry, Report, User } from '../../src/types'
import { addLog } from './moderationLog.js'

export const MIN_REASON = 10
type Decision = 'approve' | 'reject' | 'request_changes'

export function adminRoutes(ctx: Ctx) {
  const r = Router(), { db } = ctx; r.use(requireRole('admin'))
  const jobs = async () => (await all<JobRow>(db, 'SELECT * FROM jobs ORDER BY rowid')).map(toJob)
  const log = async () => (await all<LogRow>(db, 'SELECT * FROM moderation_log ORDER BY seq')).map(toLog)
  const reports = async () => (await all<ReportRow>(db, 'SELECT * FROM reports ORDER BY created_at DESC')).map(toReport)
  /** Everything risk scoring needs, loaded in three queries (not one query per job). */
  const snapshot = async () => { const [list, entries, reps] = await Promise.all([jobs(), log(), reports()]); return { list, entries, reps } }
  type Snapshot = Awaited<ReturnType<typeof snapshot>>
  function riskOf(job: Job, { list, entries, reps }: Snapshot): Risk {
    const others = new Set(list.filter(j => j.employerId === job.employerId && j.id !== job.id).map(j => j.id))
    return computeRisk(job, {
      openReports: reps.filter(x => x.targetId === job.id && x.status === 'open').length,
      priorRejections: entries.filter(e => e.action === 'reject' && others.has(e.jobId)).length,
    })
  }

  r.get('/jobs', async (_req, res) => { res.json(await jobs()) })
  r.get('/queue', async (_req, res) => {
    const snap = await snapshot()
    res.json(snap.list.filter(j => j.moderation === 'pending').map(job => ({ job, risk: riskOf(job, snap) }))
      .sort((a, b) => b.risk.score - a.risk.score || b.job.postedAt.localeCompare(a.job.postedAt)))
  })
  r.get('/reviewed', async (_req, res) => { res.json((await log()).filter(e => e.action !== 'resubmit').reverse()) })
  r.get('/review/:id', async (req, res) => {
    const snap = await snapshot(), job = snap.list.find(j => j.id === req.params.id)
    if (!job) throw notFound('We couldn\'t find that job.')
    const employerJobs = snap.list.filter(j => j.employerId === job.employerId), ids = new Set(employerJobs.map(j => j.id))
    const byJob = (e: ModerationEntry | Report) => ('jobId' in e ? e.jobId : e.targetId) === job.id
    res.json({ job, risk: riskOf(job, snap), reports: snap.reps.filter(byJob), employerJobs, employerLog: snap.entries.filter(e => ids.has(e.jobId)).reverse(), jobLog: snap.entries.filter(byJob).reverse() })
  })

  const message = (kind: Decision, job: Job, reason: string): NotifyInput => kind === 'approve'
    ? { userId: job.employerId, category: 'jobs', kind: 'job.approved', params: { job: job.title }, body: `Your job “${job.title}” is now live.`, link: '/employer/jobs' }
    : kind === 'reject'
      ? { userId: job.employerId, category: 'jobs', kind: 'job.rejected', params: { job: job.title, reason }, body: `Your job “${job.title}” was rejected: ${reason}`, link: '/employer/jobs' }
      : { userId: job.employerId, category: 'jobs', kind: 'job.changes', params: { job: job.title, reason }, body: `Changes requested for “${job.title}”: ${reason}`, link: '/employer/jobs' }

  /** Shared by the three decisions. Only a pending job can be decided, and every decision is logged and tells the employer. */
  const decide = (kind: Decision) => async (req: Request, res: Response) => {
    const id = String(req.params.id), admin = req.user as User
    const body = kind === 'approve' ? { ...z.object({ acknowledgedRisk: z.boolean().optional() }).parse(req.body ?? {}), reason: '' } : parse(decisionSchema, req.body ?? {})
    const reason = body.reason.trim()
    if (kind !== 'approve' && reason.length < MIN_REASON) throw bad(kind === 'reject' ? `Add a reason of at least ${MIN_REASON} characters so the employer knows why.` : `Describe what to change in at least ${MIN_REASON} characters.`)
    const snap = await snapshot(), job = snap.list.find(j => j.id === id)
    if (!job) throw notFound('We couldn\'t find that job.')
    if (job.moderation !== 'pending') throw conflict('This job has already been reviewed.')
    if (kind === 'approve' && riskOf(job, snap).level === 'high' && !(body as { acknowledgedRisk?: boolean }).acknowledgedRisk) throw bad('Confirm that you reviewed the risk signals before approving a high-risk job.')
    const status = kind === 'approve' ? 'approved' : kind === 'reject' ? 'rejected' : 'changes_requested', at = new Date(ctx.now()).toISOString()
    const decided = await tx(db, async t => {
      // `AND moderation = 'pending'` makes two admins deciding at once safe: only the first one wins.
      if ((await run(t, "UPDATE jobs SET moderation = ?, moderation_note = ? WHERE id = ? AND moderation = 'pending'", status, kind === 'approve' ? null : reason, id)).changes !== 1) return false
      await addLog(t, { jobId: id, jobTitle: job.title, action: kind, reason: kind === 'approve' ? undefined : reason, actorId: admin.id, actorName: admin.name }, at)
      await notify(t, message(kind, job, reason), at)
      return true
    })
    if (!decided) throw conflict('This job has already been reviewed.')
    res.status(204).end()
  }
  r.post('/jobs/:id/approve', decide('approve')); r.post('/jobs/:id/reject', decide('reject')); r.post('/jobs/:id/request-changes', decide('request_changes'))

  r.get('/users', async (_req, res) => { res.json((await all<UserRow>(db, 'SELECT * FROM users ORDER BY created_at, rowid')).map(u => ({ ...toUser(u), onboarded: !!u.onboarded }))) })
  r.get('/reports', async (_req, res) => { res.json(await reports()) })
  r.patch('/reports/:id', async (req, res) => {
    const { status } = parse(z.object({ status: z.enum(['resolved', 'dismissed']) }), req.body)
    if (!(await get(db, 'SELECT 1 FROM reports WHERE id = ?', String(req.params.id)))) throw notFound('That report no longer exists.')
    await run(db, 'UPDATE reports SET status = ? WHERE id = ?', status, String(req.params.id)); res.status(204).end()
  })
  return r
}
