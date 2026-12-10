import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { useCountUp } from '../hooks/useMotion'

/** Numbers (and "85%"-style strings) count up when they arrive; anything else, like "…" while loading, shows as-is. */
function Value({ value }: { value: string | number }) {
  const m = typeof value === 'number' ? { n: value, suffix: '' } : /^(\d+)(%?)$/.exec(value) ? { n: Number(/^(\d+)/.exec(value)![1]), suffix: value.endsWith('%') ? '%' : '' } : null
  const shown = useCountUp(m?.n ?? 0)
  if (!m) return <span className="animate-pulse rounded-md text-muted">{value}</span>
  return <>{shown}{m.suffix}</>
}

export default function StatCard({ label, value, hint, to }: { label: string; value: string | number; hint?: string; to?: string }) {
  const body = (<>
    <span aria-hidden="true" className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-gradient-to-br from-brand/20 to-violet/20 blur-2xl transition-opacity group-hover:opacity-100 md:opacity-60" />
    <p className="text-3xl font-extrabold tabular-nums tracking-tight"><Value value={value} /></p>
    <p className="mt-0.5 text-sm font-semibold">{label}</p>
    {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
    {to && <ArrowUpRight size={16} aria-hidden="true" className="absolute right-3 top-3 text-muted opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" />}
  </>)
  const cls = 'spotlight group relative overflow-hidden rounded-2xl border border-line bg-surface p-4'
  return to ? <Link to={to} className={`${cls} block hover:-translate-y-0.5 hover:border-brand/60`}>{body}</Link> : <div className={cls}>{body}</div>
}
