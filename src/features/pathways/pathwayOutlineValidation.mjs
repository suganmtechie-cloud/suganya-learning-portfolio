export const MAX_MODULES_PER_PATHWAY = 12
export const MAX_LESSONS_PER_MODULE = 20

function requireRecord(value, label) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError(`A pathway requires each ${label} to be an object.`)
  }
}

function requireUniqueIdentifier(value, label, seen) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new TypeError(`A pathway requires a non-empty ${label} ID.`)
  }
  if (seen.has(value)) {
    throw new TypeError(`A pathway cannot contain duplicate ${label} IDs.`)
  }
  seen.add(value)
}

/**
 * Validate the nested outline at the persistence boundary.
 * This is structural validation, not authorization or content sanitization.
 */
export function validatePathwayOutline(pathway) {
  requireRecord(pathway, 'pathway')
  if (!Array.isArray(pathway.modules)) {
    throw new TypeError('A pathway requires a modules array.')
  }
  if (pathway.modules.length > MAX_MODULES_PER_PATHWAY) {
    throw new RangeError(`A pathway cannot contain more than ${MAX_MODULES_PER_PATHWAY} modules.`)
  }

  const moduleIds = new Set()
  for (const module of pathway.modules) {
    requireRecord(module, 'module')
    requireUniqueIdentifier(module.id, 'module', moduleIds)

    if (!Array.isArray(module.lessons)) {
      throw new TypeError('A pathway module requires a lessons array.')
    }
    if (module.lessons.length > MAX_LESSONS_PER_MODULE) {
      throw new RangeError(`A module cannot contain more than ${MAX_LESSONS_PER_MODULE} lessons.`)
    }

    const lessonIds = new Set()
    for (const lesson of module.lessons) {
      requireRecord(lesson, 'lesson')
      requireUniqueIdentifier(lesson.id, 'lesson', lessonIds)
    }
  }

  return pathway
}
