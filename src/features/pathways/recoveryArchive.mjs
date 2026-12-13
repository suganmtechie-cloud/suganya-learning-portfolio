const ARCHIVE_KEY = 'suganya-learning-pathway-recovery-archive-v1'
const MAX_ARCHIVE_ENTRIES = 100
const MAX_IMPORT_BYTES = 2_000_000

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
function validText(value, min, max) {
  return typeof value === 'string' && value.trim().length >= min && value.length <= max
}

export function readRecoveryArchive(storage) {
  if (!storage || typeof storage.getItem !== 'function') throw new TypeError('Browser storage is required.')
  const raw = storage.getItem(ARCHIVE_KEY)
  if (!raw) return []
  const parsed = JSON.parse(raw)
  if (!Array.isArray(parsed)) throw new TypeError('The recovery archive must be a list.')
  return parsed.slice(-MAX_ARCHIVE_ENTRIES).filter((entry) =>
    entry && typeof entry.id === 'string' &&
    (entry.source === 'browser' || entry.source === 'cloud') &&
    isRecord(entry.draft) && typeof entry.archivedAt === 'string',
  )
}

export function serializeRecoveryArchive(entries) {
  if (!Array.isArray(entries)) throw new TypeError('Recovery entries must be a list.')
  return JSON.stringify({
    format: 'suganya-learning-pathway-recovery',
    version: 1,
    exportedAt: new Date().toISOString(),
    entries: entries.slice(-MAX_ARCHIVE_ENTRIES).map((entry) => ({
      id: entry.id, source: entry.source, draft: entry.draft, archivedAt: entry.archivedAt,
      ...(typeof entry.reason === 'string' ? { reason: entry.reason } : {}),
    })),
  }, null, 2)
}

export function validateRecoveryDraft(entry) {
  if (!isRecord(entry) || typeof entry.id !== 'string' || !isRecord(entry.draft)) throw new TypeError('The recovery entry is incomplete.')
  const draft = entry.draft
  if (!validText(draft.id, 1, 120) || draft.id !== entry.id ||
    !validText(draft.title, 3, 80) || !validText(draft.audience, 1, 100) ||
    !validText(draft.outcome, 1, 240) || !['Beginner', 'Intermediate', 'Advanced'].includes(draft.level) ||
    !Number.isInteger(draft.durationHours) || draft.durationHours < 1 || draft.durationHours > 40 ||
    typeof draft.createdAt !== 'string' || Number.isNaN(Date.parse(draft.createdAt)) ||
    !Array.isArray(draft.modules) || draft.modules.length > 12) {
    throw new TypeError('The pathway fields are invalid or exceed supported limits.')
  }
  const moduleIds = new Set()
  const modules = draft.modules.map((module, index) => {
    if (!isRecord(module) || !validText(module.id, 1, 120) || moduleIds.has(module.id) ||
      !validText(module.title, 1, 100) || !validText(module.learningObjective, 1, 240) ||
      typeof module.description !== 'string' || module.description.length > 1200 ||
      !Number.isInteger(module.estimatedMinutes) || module.estimatedMinutes < 0 || module.estimatedMinutes > 2400 ||
      !Array.isArray(module.lessons) || module.lessons.length > 20) throw new TypeError('A module is invalid or exceeds supported limits.')
    moduleIds.add(module.id)
    const lessonIds = new Set()
    const lessons = module.lessons.map((lesson, lessonIndex) => {
      if (!isRecord(lesson) || !validText(lesson.id, 1, 120) || lessonIds.has(lesson.id) ||
        !validText(lesson.title, 1, 120) || !['text', 'video', 'pdf', 'link'].includes(lesson.format) ||
        typeof lesson.content !== 'string' || lesson.content.length > 12000 ||
        !Number.isInteger(lesson.estimatedMinutes) || lesson.estimatedMinutes < 0 || lesson.estimatedMinutes > 600) {
        throw new TypeError('A lesson is invalid or exceeds supported limits.')
      }
      lessonIds.add(lesson.id)
      return { ...lesson, position: lessonIndex }
    })
    return { ...module, position: index, lessons }
  })
  return { ...draft, title: draft.title.trim(), audience: draft.audience.trim(), outcome: draft.outcome.trim(), modules }
}

export function parseRecoveryArchive(json) {
  if (typeof json !== 'string' || new TextEncoder().encode(json).byteLength > MAX_IMPORT_BYTES) throw new TypeError('The recovery file is invalid or exceeds 2 MB.')
  const parsed = JSON.parse(json)
  if (!parsed || parsed.format !== 'suganya-learning-pathway-recovery' || parsed.version !== 1 || !Array.isArray(parsed.entries)) {
    throw new TypeError('This is not a supported Learning Studio recovery file.')
  }
  return parsed.entries.slice(-MAX_ARCHIVE_ENTRIES).filter((entry) =>
    entry && typeof entry.id === 'string' && (entry.source === 'browser' || entry.source === 'cloud') &&
    isRecord(entry.draft) && typeof entry.archivedAt === 'string',
  )
}
