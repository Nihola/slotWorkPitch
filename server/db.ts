import { createRequire } from 'node:module'
import fs from 'node:fs'
import path from 'node:path'

/**
 * One async database interface with two backends:
 * - Postgres (Neon) when DATABASE_URL is set: required on Vercel, where the filesystem is temporary and per-instance.
 * - SQLite (built into Node) otherwise: local development and tests, zero setup.
 * SQL is written once in SQLite style (`?` / `?1` placeholders, `rowid` for insertion order) and translated for Postgres.
 */
export type Param = string | number | null
export interface DB {
  dialect: 'sqlite' | 'pg'
  get<T>(sql: string, ...p: Param[]): Promise<T | undefined>
  all<T>(sql: string, ...p: Param[]): Promise<T[]>
  run(sql: string, ...p: Param[]): Promise<{ changes: number }>
  /** Runs fn in a transaction (rolled back if it throws). Inside fn, use the `t` it receives, not the outer db. */
  tx<T>(fn: (t: DB) => Promise<T>): Promise<T>
  close(): Promise<void>
}
export const get = <T>(db: DB, sql: string, ...p: Param[]) => db.get<T>(sql, ...p)
export const all = <T>(db: DB, sql: string, ...p: Param[]) => db.all<T>(sql, ...p)
export const run = (db: DB, sql: string, ...p: Param[]) => db.run(sql, ...p)
export const tx = <T>(db: DB, fn: (t: DB) => Promise<T>) => db.tx(fn)

const TABLES = (pg: boolean) => `
CREATE TABLE IF NOT EXISTS users (${pg ? 'seq BIGSERIAL, ' : ''}id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE${pg ? '' : ' COLLATE NOCASE'}, name TEXT NOT NULL, role TEXT NOT NULL CHECK (role IN ('seeker','employer','admin')),
  pw_hash TEXT NOT NULL, onboarded INTEGER NOT NULL DEFAULT 0, profile TEXT, company TEXT, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at BIGINT NOT NULL, created_at BIGINT NOT NULL);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
CREATE TABLE IF NOT EXISTS login_attempts (email TEXT PRIMARY KEY, fails INTEGER NOT NULL, first_at BIGINT NOT NULL, locked_until BIGINT NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS jobs (${pg ? 'seq BIGSERIAL, ' : ''}id TEXT PRIMARY KEY, employer_id TEXT NOT NULL, moderation TEXT NOT NULL, moderation_note TEXT, posted_at TEXT NOT NULL, data TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS jobs_employer ON jobs(employer_id);
CREATE INDEX IF NOT EXISTS jobs_moderation ON jobs(moderation);
CREATE TABLE IF NOT EXISTS applications (id TEXT PRIMARY KEY, job_id TEXT NOT NULL, seeker_id TEXT NOT NULL, employer_id TEXT NOT NULL, status TEXT NOT NULL,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, data TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS apps_seeker ON applications(seeker_id);
CREATE INDEX IF NOT EXISTS apps_employer ON applications(employer_id);
CREATE INDEX IF NOT EXISTS apps_job ON applications(job_id, seeker_id);
CREATE TABLE IF NOT EXISTS conversations (id TEXT PRIMARY KEY, application_id TEXT NOT NULL, job_id TEXT NOT NULL, job_title TEXT NOT NULL, company TEXT NOT NULL, shift_label TEXT,
  seeker_id TEXT NOT NULL, seeker_name TEXT NOT NULL, employer_id TEXT NOT NULL, last_message TEXT NOT NULL, last_at TEXT NOT NULL, unread_seeker INTEGER NOT NULL DEFAULT 0, unread_employer INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS conv_seeker ON conversations(seeker_id);
CREATE INDEX IF NOT EXISTS conv_employer ON conversations(employer_id);
CREATE TABLE IF NOT EXISTS messages (${pg ? 'seq BIGSERIAL, ' : ''}id TEXT PRIMARY KEY, conversation_id TEXT NOT NULL, sender_id TEXT NOT NULL, sender_name TEXT NOT NULL, body TEXT NOT NULL, sent_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS msg_conv ON messages(conversation_id, sent_at);
CREATE TABLE IF NOT EXISTS notifications (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, category TEXT NOT NULL, kind TEXT NOT NULL, params TEXT NOT NULL DEFAULT '{}', body TEXT NOT NULL,
  link TEXT, ref TEXT, read INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS notif_user ON notifications(user_id, created_at);
CREATE TABLE IF NOT EXISTS password_resets (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at BIGINT NOT NULL, used INTEGER NOT NULL DEFAULT 0, created_at BIGINT NOT NULL);
CREATE INDEX IF NOT EXISTS resets_user ON password_resets(user_id, created_at);
CREATE TABLE IF NOT EXISTS prefs (user_id TEXT PRIMARY KEY, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS saved (${pg ? 'seq BIGSERIAL, ' : ''}user_id TEXT NOT NULL, job_id TEXT NOT NULL, PRIMARY KEY (user_id, job_id));
CREATE TABLE IF NOT EXISTS reports (id TEXT PRIMARY KEY, target_id TEXT NOT NULL, reason TEXT NOT NULL, details TEXT, reporter_id TEXT NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS reports_target ON reports(target_id);
CREATE TABLE IF NOT EXISTS moderation_log (seq ${pg ? 'BIGSERIAL PRIMARY KEY' : 'INTEGER PRIMARY KEY AUTOINCREMENT'}, id TEXT UNIQUE NOT NULL, job_id TEXT NOT NULL, job_title TEXT NOT NULL, action TEXT NOT NULL, reason TEXT,
  actor_id TEXT NOT NULL, actor_name TEXT NOT NULL, at TEXT NOT NULL);
`
const statements = (sql: string) => sql.split(';').map(s => s.trim()).filter(Boolean)

// ---------------------------------------------------------------- SQLite

function openSqlite(file: string): DB {
  // Loaded through require so bundlers/test runners that don't know `node:sqlite` leave it alone.
  const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite')
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true })
  const raw = new DatabaseSync(file)
  raw.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;')
  raw.exec(TABLES(false))
  // node:sqlite is synchronous, so a transaction's statements can't interleave with others except across an `await`.
  // Transactions are queued so two never overlap on the single connection.
  let queue: Promise<unknown> = Promise.resolve()
  const db: DB = {
    dialect: 'sqlite',
    get: async <T>(sql: string, ...p: Param[]) => raw.prepare(sql).get(...p) as T | undefined,
    all: async <T>(sql: string, ...p: Param[]) => raw.prepare(sql).all(...p) as T[],
    run: async (sql: string, ...p: Param[]) => ({ changes: Number(raw.prepare(sql).run(...p).changes) }),
    tx: <T>(fn: (t: DB) => Promise<T>) => {
      const next = queue.then(async () => {
        raw.exec('BEGIN')
        try { const r = await fn(db); raw.exec('COMMIT'); return r } catch (e) { raw.exec('ROLLBACK'); throw e }
      })
      queue = next.catch(() => undefined)
      return next
    },
    close: async () => raw.close(),
  }
  return db
}

// ---------------------------------------------------------------- Postgres

/** `?` / `?N` placeholders become `$N` (SQLite numbering rules), and `rowid` becomes the `seq` insertion-order column. */
export function toPg(sql: string) {
  let n = 0
  return sql.replace(/\?(\d+)?/g, (_m, num?: string) => { if (num) { n = Math.max(n, Number(num)); return `$${num}` } return `$${++n}` }).replace(/\browid\b/g, 'seq')
}
interface PgResult { rows: Record<string, unknown>[]; rowCount?: number | null; affectedRows?: number; fields?: { name: string; dataTypeID: number }[] }
type Exec = (sql: string, params: Param[]) => Promise<PgResult>
const NUMERIC_TYPES = new Set([20, 1700])   // int8 and numeric arrive as strings; our values (counts, ms timestamps) fit in a JS number
function normalize(r: PgResult) {
  const cols = (r.fields ?? []).filter(f => NUMERIC_TYPES.has(f.dataTypeID)).map(f => f.name)
  if (cols.length) for (const row of r.rows) for (const c of cols) if (row[c] != null) row[c] = Number(row[c])
  return r
}
function pgDb(exec: Exec, transaction: <T>(fn: (exec: Exec) => Promise<T>) => Promise<T>, close: () => Promise<void>): DB {
  const q = async (sql: string, p: Param[]) => normalize(await exec(toPg(sql), p))
  return {
    dialect: 'pg',
    get: async <T>(sql: string, ...p: Param[]) => (await q(sql, p)).rows[0] as T | undefined,
    all: async <T>(sql: string, ...p: Param[]) => (await q(sql, p)).rows as T[],
    run: async (sql: string, ...p: Param[]) => { const r = await q(sql, p); return { changes: r.rowCount ?? r.affectedRows ?? 0 } },
    tx: fn => transaction(e => fn(pgDb(e, f => f(e), async () => {}))),
    close,
  }
}

/** Neon: plain queries go over HTTP (stateless, ideal for serverless); each transaction gets its own short-lived WebSocket client. */
async function openNeon(url: string): Promise<DB> {
  const { neon, Client } = await import('@neondatabase/serverless')
  const sql = neon(url, { fullResults: true })
  const exec: Exec = (text, params) => sql.query(text, params) as unknown as Promise<PgResult>
  const db = pgDb(exec, async fn => {
    const client = new Client(url)
    client.on('error', e => console.error('Postgres client error:', e.message))
    await client.connect()
    try {
      await client.query('BEGIN')
      try { const r = await fn((text, params) => client.query(text, params) as unknown as Promise<PgResult>); await client.query('COMMIT'); return r }
      catch (e) { await client.query('ROLLBACK').catch(() => undefined); throw e }
    } finally { await client.end().catch(() => undefined) }
  }, async () => {})
  await initPg(db)
  return db
}

async function initPg(db: DB) {
  for (const s of statements(TABLES(true))) await db.run(s)
  // Earlier versions stored only users in `slotwork_users`; bring those accounts across once so nobody loses their login.
  const legacy = await db.get<{ t: string | null }>("SELECT to_regclass('public.slotwork_users')::text t")
  if (legacy?.t) await db.run('INSERT INTO users (id,email,name,role,pw_hash,onboarded,profile,company,created_at) SELECT id,lower(email),name,role,pw_hash,onboarded,profile,company,created_at FROM slotwork_users ON CONFLICT DO NOTHING')
}

/** DATABASE_URL (or POSTGRES_URL) selects Postgres; otherwise the SQLite file at `file`. */
export async function openDb(opts: { url?: string; file: string }): Promise<DB> {
  return opts.url ? openNeon(opts.url) : openSqlite(opts.file)
}
