import type { Request, Response } from 'express'
import { loadConfig } from './config.js'
import { createApp } from './app.js'

const config = loadConfig({ ...process.env, NODE_ENV: 'production', SERVE_STATIC: 'false', DATABASE_PATH: '/tmp/slotwork.db' })
// Vercel's filesystem is temporary and separate per instance, so the SQLite fallback would lose data and disagree between requests.
if (!config.databaseUrl) console.error('DATABASE_URL is not set: data will NOT persist on Vercel. Connect a Neon/Postgres database in the Vercel project settings.')

// Reused across warm invocations; a failed start is retried on the next request instead of being cached forever.
let appPromise: ReturnType<typeof createApp> | undefined
const getApp = () => (appPromise ??= createApp(config).catch(e => { appPromise = undefined; throw e }))

export default async function handler(req: Request, res: Response) {
  try {
    const { app } = await getApp()
    return app(req, res)
  } catch (error) {
    console.error('Slotwork API initialization failed:', error)
    return res.status(500).json({ error: { code: 'server_error', message: 'The API could not start.' } })
  }
}
