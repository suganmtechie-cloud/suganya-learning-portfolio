import type { LearningPathDraft } from './pathwayTypes'
import { assessCertificationReadiness } from './certificationReadiness.mjs'

type Props = {
  pathway: LearningPathDraft
  progress: { totalLessons: number; completedLessons: number; percentage: number }
}

export default function CertificationReadiness({ pathway, progress }: Props) {
  const readiness = assessCertificationReadiness(pathway, progress)
  const ready = readiness.status === 'ready-for-review'
  const heading = readiness.status === 'not-configured'
    ? 'Certification requirements not configured'
    : ready ? 'Ready for certification review' : 'Certification progress'

  return (
    <section className="mt-3 rounded-xl border border-white/10 bg-slate-950/40 p-3" aria-label={heading}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h6 className="text-xs font-bold text-slate-100">{heading}</h6>
        <span className={ready ? 'text-xs font-semibold text-teal-200' : 'text-xs font-medium text-slate-300'}>
          {readiness.percentage}% / {readiness.threshold}%
        </span>
      </div>
      <p className="mt-2 text-xs leading-5 text-slate-300">{readiness.reason}</p>
      {readiness.status === 'in-progress' && (
        <p className="mt-1 text-xs text-slate-400">{readiness.outstandingLessons} learning activity(ies) remaining.</p>
      )}
      <p className="mt-2 text-[11px] leading-5 text-slate-500">
        This is a learning-completion indicator, not a certificate. Required assessments, attendance and facilitator approval must be checked separately.
      </p>
    </section>
  )
}
