import type { LearningPathDraft } from './pathwayTypes'

export type CertificationReadiness = {
  status: 'not-configured' | 'in-progress' | 'ready-for-review'
  eligible: boolean
  threshold: number
  percentage: number
  outstandingLessons: number
  reason: string
}

export function assessCertificationReadiness(
  pathway: LearningPathDraft,
  progress: { totalLessons: number; completedLessons: number; percentage: number },
  criteria?: { minimumCompletionPercentage?: number },
): CertificationReadiness
