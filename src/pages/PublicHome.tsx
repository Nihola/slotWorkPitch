import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { homeFor } from '../utils/access'
import { Audiences, Featured, FinalCta, Hero, HowItWorks, RoleMarquee, ScrollProgress, ShiftDemo, Stats, Trust, WhyAvailability, scrollTo } from '../features/landing/sections'
import { t } from '../i18n'

const SECTIONS: [string, string][] = [['how', t('How it works')], ['why', t('Why availability')], ['shifts', t('For employers')], ['trust', t('Trust & safety')]]
export default function PublicHome() {
  const { session, loading } = useAuth()
  if (!loading && session) return <Navigate to={homeFor(session)} replace />
  return (
    <div>
      <nav aria-label={t('Page sections')} className="no-scrollbar -mx-4 flex gap-1 overflow-x-auto whitespace-nowrap px-4 text-sm font-semibold text-muted sm:mx-0 sm:flex-wrap sm:justify-center sm:px-0 lg:justify-start">
        {SECTIONS.map(([id, l]) => <button key={id} onClick={() => scrollTo(id)} className="shrink-0 rounded-full border border-line/70 bg-surface/60 px-3.5 py-2 hover:bg-raised sm:border-transparent sm:bg-transparent sm:py-1.5 hover:text-brandfg">{l}</button>)}
      </nav>
      <ScrollProgress /><Hero /><RoleMarquee /><div className="mt-6"><Stats /></div><HowItWorks /><WhyAvailability /><Featured /><ShiftDemo /><Audiences /><Trust /><FinalCta />
    </div>
  )
}
