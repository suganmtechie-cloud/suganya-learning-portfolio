const DEFAULT_COMPLETION_THRESHOLD = 100

/** Assess learning-completion readiness only; this never issues a certificate. */
export function assessCertificationReadiness(pathway, progress, criteria = {}) {
  const threshold = criteria.minimumCompletionPercentage ?? DEFAULT_COMPLETION_THRESHOLD
  if (!Number.isInteger(threshold) || threshold < 1 || threshold > 100) {
    throw new TypeError('The completion threshold must be a whole number from 1 to 100.')
  }
  const totalLessons = Number.isInteger(progress?.totalLessons) ? progress.totalLessons : 0
  const completedLessons = Number.isInteger(progress?.completedLessons) ? progress.completedLessons : 0
  const percentage = Number.isInteger(progress?.percentage) ? progress.percentage : 0
  const totalModules = Array.isArray(pathway?.modules) ? pathway.modules.length : 0

  if (totalLessons < 1 || totalModules < 1) {
    return {
      status: 'not-configured',
      eligible: false,
      threshold,
      percentage,
      outstandingLessons: Math.max(0, totalLessons - completedLessons),
      reason: 'Add at least one module and one lesson before evaluating completion.',
    }
  }

  const outstandingLessons = Math.max(0, totalLessons - completedLessons)
  const eligible = percentage >= threshold && outstandingLessons === 0
  return {
    status: eligible ? 'ready-for-review' : 'in-progress',
    eligible,
    threshold,
    percentage,
    outstandingLessons,
    reason: eligible
      ? 'Learning completion criteria are met. Assessment and facilitator approval may still be required.'
      : `Complete the remaining learning activities to reach the ${threshold}% completion requirement.`,
  }
}
