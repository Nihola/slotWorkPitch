import { matchLabel } from '../utils/matching'
import { useCountUp } from '../hooks/useMotion'
const tone = (p: number) => (p >= 85 ? '#14B87E' : p >= 65 ? '#3B5BFF' : '#F5A100')
/** Circular match score. The ring and number sweep up from 0 on first show and glide between values. */
export default function MatchScore({ value, size = 56, showLabel = false }: { value: number; size?: number; showLabel?: boolean }) {
  const shown = useCountUp(value, 900)
  const r = size / 2 - 5, c = 2 * Math.PI * r
  return (
    <div className="flex items-center gap-2" role="img" aria-label={`${value}% ${matchLabel(value)}`}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" className="text-slate-200 dark:text-slate-700" strokeWidth={5} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={tone(value)} strokeWidth={5} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - shown / 100)}
          style={{ filter: `drop-shadow(0 0 4px ${tone(value)}55)` }} />
        <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" className="rotate-90 origin-center fill-current text-[13px] font-bold tabular-nums">{shown}%</text>
      </svg>
      {showLabel && <span className="text-sm font-semibold">{matchLabel(value)}</span>}
    </div>
  )
}
