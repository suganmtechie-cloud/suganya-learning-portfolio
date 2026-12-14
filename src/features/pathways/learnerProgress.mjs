const PROGRESS_KEY = 'suganya-learning-progress-v1'

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function lessonIds(pathway) {
  if (!pathway || !Array.isArray(pathway.modules)) return new Set()
  return new Set(pathway.modules.flatMap((module) =>
    Array.isArray(module?.lessons)
      ? module.lessons.map((lesson) => lesson?.id).filter((id) => typeof id === 'string' && id.length > 0)
      : [],
  ))
}

/** Read only completion IDs that still belong to this pathway. */
export function readCompletedLessonIds(storage, scope, pathway) {
  if (!storage || typeof storage.getItem !== 'function') throw new TypeError('Browser storage is required.')
  if (typeof scope !== 'string' || !scope.trim() || typeof pathway?.id !== 'string') {
    throw new TypeError('A progress scope and pathway ID are required.')
  }
  try {
    const parsed = JSON.parse(storage.getItem(PROGRESS_KEY) || '{}')
    if (!isRecord(parsed)) return []
    const saved = parsed[`${scope}:${pathway.id}`]
    if (!Array.isArray(saved)) return []
    const available = lessonIds(pathway)
    return [...new Set(saved.filter((id) => typeof id === 'string' && available.has(id)))]
  } catch {
    return []
  }
}

/** Persist a learner's completion choice in the browser, scoped to their account. */
export function setLessonCompletion(storage, scope, pathway, lessonId, completed) {
  if (!storage || typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function') {
    throw new TypeError('Writable browser storage is required.')
  }
  if (typeof scope !== 'string' || !scope.trim() || typeof pathway?.id !== 'string' ||
      !lessonIds(pathway).has(lessonId) || typeof completed !== 'boolean') {
    throw new TypeError('A valid learner, pathway, lesson and completion value are required.')
  }
  let parsed = {}
  try {
    const current = JSON.parse(storage.getItem(PROGRESS_KEY) || '{}')
    if (isRecord(current)) parsed = current
  } catch {
    parsed = {}
  }
  const key = `${scope}:${pathway.id}`
  const completedIds = new Set(Array.isArray(parsed[key]) ? parsed[key].filter((id) => typeof id === 'string') : [])
  if (completed) completedIds.add(lessonId)
  else completedIds.delete(lessonId)
  parsed[key] = [...completedIds]
  storage.setItem(PROGRESS_KEY, JSON.stringify(parsed))
  return [...completedIds]
}

export function summarizePathwayProgress(pathway, completedIds) {
  const modules = Array.isArray(pathway?.modules) ? pathway.modules : []
  const totalLessons = modules.reduce((total, module) =>
    total + (Array.isArray(module?.lessons) ? module.lessons.length : 0), 0)
  const completed = new Set(Array.isArray(completedIds) ? completedIds : [])
  const completedLessons = modules.reduce((total, module) =>
    total + (Array.isArray(module?.lessons)
      ? module.lessons.filter((lesson) => completed.has(lesson.id)).length
      : 0), 0)
  return {
    totalLessons,
    completedLessons,
    percentage: totalLessons === 0 ? 0 : Math.round(completedLessons / totalLessons * 100),
    completedModules: modules.filter((module) =>
      Array.isArray(module?.lessons) && module.lessons.length > 0 &&
      module.lessons.every((lesson) => completed.has(lesson.id)),
    ).length,
    totalModules: modules.length,
  }
}
