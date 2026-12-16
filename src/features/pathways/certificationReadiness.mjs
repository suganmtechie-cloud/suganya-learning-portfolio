const DEFAULT_COMPLETION_THRESHOLD = 100

/** Assess learning-completion readiness only; this never issues a certificate. */
export function assessCertificationReadiness(pathway, progress, criteria = {}) {
  const threshold = criteria.minimumCompletionPercentage ?? DEFAULT_COMPLETION_THRESHOLD
  if (!Number.isInteger(threshold) || threshold < 1 || threshold > 100) {
    throw new TypeError('The completion threshold must be a whole number from 1 to 100.')
  }

  const modules = Array.isArray(pathway?.modules) ? pathway.modules : []
  const totalLessonsInPathway = modules.reduce((total, module) =>
    total + (Array.isArray(module?.lessons) ? module.lessons.length : 0), 0)
  const totalModules = modules.length

  // Do not trust a caller-supplied percentage: derive readiness from lesson counts.
  const totalLessons = progress?.totalLessons
  const completedLessons = progress?.completedLessons
  if (!Number.isInteger(totalLessons) || totalLessons !== totalLessonsInPathway ||
      !Number.isInteger(completedLessons) || completedLessons < 0 ||
      completedLessons > totalLessons) {
    throw new TypeError('Progress lesson counts must match the pathway and remain within valid bounds.')
  }
  const percentage = totalLessons === 0 ? 0 : Math.round(completedLessons / totalLessons * 100)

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

  const outstandingLessons = totalLessons - completedLessons
  const eligible = percentage >= threshold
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
