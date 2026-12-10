import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Briefcase, ShieldCheck, UserRound, type LucideIcon } from 'lucide-react'
import AuthShell from '../components/AuthShell'
import { TextField } from '../components/TextField'
import { useAuth } from '../context/AuthContext'
import { AuthError, DEMO_PASSWORD } from '../services/authService'
import { validateEmail } from '../utils/validation'
import { t } from '../i18n'

const DEMOS: [string, string, string, LucideIcon][] = [[t('Job seeker'), 'seeker@demo.test', t('Find shifts'), UserRound], [t('Employer'), 'employer@demo.test', t('Hire & cover'), Briefcase], [t('Admin'), 'admin@demo.test', t('Moderate'), ShieldCheck]]
export default function LoginPage() {
  const { login } = useAuth()
  const [email, setEmail] = useState(''); const [password, setPassword] = useState('')
  const [errs, setErrs] = useState<{ email?: string; password?: string }>({}); const [formErr, setFormErr] = useState(''); const [busy, setBusy] = useState(false)
  const submit = async (ev: FormEvent) => {
    ev.preventDefault(); setFormErr('')
    const e = { email: validateEmail(email) || undefined, password: password ? undefined : 'Enter your password.' }
    setErrs(e); if (e.email || e.password) return
    setBusy(true)
    try { await login(email, password) } // GuestOnly redirects once the session exists
    catch (err) { setFormErr(err instanceof AuthError ? err.message : t("We couldn't sign you in. Please try again.")) }
    finally { setBusy(false) }
  }
  return (
    <AuthShell title={t('Welcome back')} subtitle="Sign in to see work that fits your week.">
      <form onSubmit={submit} noValidate className="grid gap-4">
        <TextField id="email" label={t('Email')} type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} error={errs.email} />
        <TextField id="password" label={t('Password')} type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} error={errs.password} />
        {formErr && <p role="alert" className="rounded-xl bg-red-500/10 p-3 text-sm font-semibold text-redfg">{formErr}</p>}
        <button disabled={busy} className="rounded-2xl bg-gradient-to-br from-brand to-violet py-3.5 font-bold text-white disabled:opacity-60">{busy ? t('Signing in…') : t('Sign in')}</button>
        <div className="flex justify-between text-sm"><Link to="/forgot-password" className="font-semibold text-brandfg">{t('Forgot password?')}</Link><Link to="/register" className="font-semibold text-brandfg">{t('Create an account')}</Link></div>
      </form>
      <div className="mt-8 rounded-3xl border border-line bg-raised/60 p-4 text-sm">
        <div className="flex flex-wrap items-baseline justify-between gap-2"><p className="font-bold">{t('Try a demo account')}</p><p className="text-xs text-muted">{t('Password for all:')} <code className="rounded bg-surface px-1.5 py-0.5 font-bold">{DEMO_PASSWORD}</code></p></div>
        <div className="mt-3 grid grid-cols-3 gap-2">{DEMOS.map(([label, mail, hint, Icon]) => {
          const on = email === mail
          return (
            <button key={mail} type="button" aria-pressed={on} onClick={() => { setEmail(mail); setPassword(DEMO_PASSWORD); setErrs({}) }}
              className={`flex flex-col items-center gap-1 rounded-2xl border p-3 text-center hover:-translate-y-0.5 ${on ? 'border-brand bg-brand/10 text-brandfg shadow-glow' : 'border-line bg-surface hover:border-brand/50'}`}>
              <Icon size={20} aria-hidden="true" /><span className="font-bold">{label}</span><span aria-hidden="true" className="text-[11px] font-semibold text-muted">{hint}</span>
            </button>
          )
        })}</div>
      </div>
    </AuthShell>
  )
}
