import { MAX_MODULES_PER_PATHWAY } from './pathwayOutlineValidation.mjs'
import { normalizeLessons } from './lessonModel.mjs'

const MAX_MODULE_ID_LENGTH = 128

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Recover a pathway's module outline from browser or cloud data.
 * Invalid modules are skipped; accepted IDs and positions are made stable.
 */
export function normalizeModules(value) {
  if (!Array.isArray(value)) return []

  const seenIds = new Set()

  return value
    .slice(0, MAX_MODULES_PER_PATHWAY * 3)
    .flatMap((item, index) => {
      if (!isRecord(item) || typeof item.id !== 'string' || typeof item.title !== 'string') return []

      const id = item.id.trim()
      const title = item.title.trim()
      if (
        id.length === 0 ||
        id.length > MAX_MODULE_ID_LENGTH ||
        seenIds.has(id) ||
        title.length < 3 ||
        title.length > 120
      ) return []

      const estimatedMinutes = Number.isInteger(item.estimatedMinutes)
        ? Math.min(600, Math.max(0, item.estimatedMinutes))
        : 30

      seenIds.add(id)
      return [{
        id,
        title,
        learningObjective: typeof item.learningObjective === 'string' ? item.learningObjective.slice(0, 300) : '',
        description: typeof item.description === 'string' ? item.description.slice(0, 500) : '',
        estimatedMinutes,
        position: Number.isInteger(item.position) ? item.position : index,
        lessons: normalizeLessons(item.lessons),
      }]
    })
    .sort((left, right) => left.position - right.position)
    .slice(0, MAX_MODULES_PER_PATHWAY)
    .map((module, position) => ({ ...module, position }))
}
