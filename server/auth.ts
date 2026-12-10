import type { NextFunction, Request, RequestHandler, Response } from 'express'
import { get, run } from './db.js'
import type { Ctx } from './context'
import { ApiError } from './http.js'
import { clearSessionCookie, COOKIE, newToken, readCookie, setSessionCookie, sha256 } from './security.js'
import type { UserRow } from './mappers'
import { toUser } from './mappers.js'
import type { Role } from '../src/types'

export const SESSION_MS = 7 * 24 * 3600_000
export const MAX_FAILS = 5, WINDOW_MS = 15 * 60_000, LOCK_MS = 15 * 60_000

export async function startSession(ctx: Ctx, res: Response, userId: string) {
  const token = newToken(), now = ctx.now()
  await run(ctx.db, 'DELETE FROM sessions WHERE expires_at < ?', now)
  await run(ctx.db, 'INSERT INTO sessions (id, user_id, expires_at, created_at) VALUES (?,?,?,?)', sha256(token), userId, now + SESSION_MS, now)   // only the token's hash is stored
  setSessionCookie(res, token, SESSION_MS / 1000, ctx.cfg.production)
}
/** Forgets the current session in the database only (used when a new one is about to replace it). */
export async function dropSession(ctx: Ctx, req: Request) {
  const t = readCookie(req, COOKIE)
  if (t) await run(ctx.db, 'DELETE FROM sessions WHERE id = ?', sha256(t))
}
export async function endSession(ctx: Ctx, req: Request, res: Response) {
  await dropSession(ctx, req)
  clearSessionCookie(res, ctx.cfg.production)
}
/** Attaches req.user when the session cookie is valid and unexpired. One indexed query per request. */
export const authenticate = (ctx: Ctx): RequestHandler => async (req, _res, next) => {
  const t = readCookie(req, COOKIE)
  if (t) {
    const id = sha256(t)
    const row = await get<UserRow & { expires_at: number }>(ctx.db, 'SELECT u.*, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = ?', id)
    if (row && row.expires_at > ctx.now()) req.user = toUser(row)
    else if (row) await run(ctx.db, 'DELETE FROM sessions WHERE id = ?', id)
  }
  next()
}
export const requireAuth: RequestHandler = (req, _res, next) => (req.user ? next() : next(new ApiError(401, 'Please sign in to continue.', 'unauthenticated')))
export const requireRole = (...roles: Role[]): RequestHandler => (req: Request, _res: Response, next: NextFunction) =>
  !req.user ? next(new ApiError(401, 'Please sign in to continue.', 'unauthenticated')) : roles.includes(req.user.role) ? next() : next(new ApiError(403, 'You do not have access to that.', 'forbidden'))
