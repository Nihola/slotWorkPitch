import { Router } from 'express'
import { z } from 'zod'
import type { Ctx } from '../context'
import { get, run } from '../db.js'
import { bad, parse } from '../http.js'
import { requireAuth, requireRole } from '../auth.js'
import { hashPassword, verifyPassword, sha256, readCookie, COOKIE } from '../security.js'
import { availabilitySchema, companySchema, nameSchema, passwordSchema, prefsSchema, profileSchema } from '../schemas.js'
import { getPrefs, setPrefs, unreadMessages, unreadNotifications } from '../notify.js'
import { sessionOf } from './auth.js'
import type { UserRow } from '../mappers'
import type { JobSeeker } from '../../src/types'

const userRow = async (ctx: Ctx, id: string) => (await get<UserRow>(ctx.db, 'SELECT * FROM users WHERE id = ?', id))!
const withIds = (list: z.infer<typeof availabilitySchema>) => list.map(a => ({ id: `${a.dayOfWeek}-${a.startHour}`, ...a }))

export function meRoutes(ctx: Ctx) {
  const r = Router(), { db } = ctx
  r.use(requireAuth)

  r.patch('/name', async (req, res) => {
    const { name } = parse(z.object({ name: nameSchema }), req.body), u = await userRow(ctx, req.user!.id)
    const profile = u.profile ? JSON.stringify({ ...JSON.parse(u.profile), name }) : null
    await run(db, 'UPDATE users SET name = ?, profile = ? WHERE id = ?', name, profile, u.id)
    res.json({ session: await sessionOf(ctx, u.id) })
  })

  r.post('/password', async (req, res) => {
    const { current, next } = parse(z.object({ current: z.string().max(200), next: passwordSchema }), req.body), u = await userRow(ctx, req.user!.id)
    if (!(await verifyPassword(current, u.pw_hash))) throw bad('Your current password is incorrect.')
    if (current === next) throw bad('Choose a password you have not used just now.')
    await run(db, 'UPDATE users SET pw_hash = ? WHERE id = ?', await hashPassword(next), u.id)
    const keep = readCookie(req, COOKIE)
    await run(db, 'DELETE FROM sessions WHERE user_id = ? AND id <> ?', u.id, keep ? sha256(keep) : '')   // sign out every other device
    res.status(204).end()
  })

  r.put('/company', requireRole('employer'), async (req, res) => {
    const c = parse(companySchema, req.body)
    await run(db, 'UPDATE users SET company = ?, name = ? WHERE id = ?', JSON.stringify(c), c.name, req.user!.id)
    res.json({ session: await sessionOf(ctx, req.user!.id) })
  })

  r.put('/profile', requireRole('seeker'), async (req, res) => {
    const p = parse(profileSchema, req.body), u = await userRow(ctx, req.user!.id), old = u.profile ? (JSON.parse(u.profile) as JobSeeker) : null
    const profile: JobSeeker = {
      id: u.id, name: u.name, email: u.email, role: 'seeker', headline: p.headline, city: p.city, district: p.district,
      skills: p.skills.filter((x, i, a) => a.findIndex(y => y.toLowerCase() === x.toLowerCase()) === i),   // drop case-insensitive duplicates, keep the first spelling
      languages: old?.languages ?? [], rating: old?.rating ?? 0, education: p.education, experience: p.experience, jobTypes: p.jobTypes, remoteOk: p.remoteOk, flexible: p.flexible,
      availableFrom: p.availableFrom, availableUntil: p.availableUntil, availability: withIds(p.availability),
    }
    await run(db, 'UPDATE users SET profile = ?, onboarded = 1 WHERE id = ?', JSON.stringify(profile), u.id)
    res.json({ session: await sessionOf(ctx, u.id) })
  })

  r.put('/availability', requireRole('seeker'), async (req, res) => {
    const availability = parse(z.object({ availability: availabilitySchema }), req.body).availability, u = await userRow(ctx, req.user!.id)
    if (!u.profile) throw bad('Finish your profile first.')
    await run(db, 'UPDATE users SET profile = ? WHERE id = ?', JSON.stringify({ ...JSON.parse(u.profile), availability: withIds(availability) }), u.id)
    res.status(204).end()
  })

  r.get('/prefs', async (req, res) => { res.json(await getPrefs(db, req.user!.id)) })
  r.put('/prefs', async (req, res) => { const p = parse(prefsSchema, req.body); await setPrefs(db, req.user!.id, p); res.json(p) })
  r.get('/counts', async (req, res) => {
    const [notifications, messages] = await Promise.all([unreadNotifications(db, req.user!.id), unreadMessages(db, req.user!.id)])
    res.json({ notifications, messages })
  })
  return r
}
