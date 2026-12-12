const ARCHIVE_KEY = 'suganya-learning-pathway-recovery-archive-v1'
const MAX_ARCHIVE_ENTRIES = 100

export function readRecoveryArchive(storage) {
  if (!storage || typeof storage.getItem !== 'function') throw new TypeError('Browser storage is required.')
  const raw = storage.getItem(ARCHIVE_KEY)
  if (!raw) return []
  const parsed = JSON.parse(raw)
  if (!Array.isArray(parsed)) throw new TypeError('The recovery archive must be a list.')
  return parsed.slice(-MAX_ARCHIVE_ENTRIES).filter((entry) =>
    entry && typeof entry.id === 'string' &&
    (entry.source === 'browser' || entry.source === 'cloud') &&
    entry.draft && typeof entry.draft === 'object' && !Array.isArray(entry.draft) &&
    typeof entry.archivedAt === 'string',
  )
}

export function serializeRecoveryArchive(entries) {
  if (!Array.isArray(entries)) throw new TypeError('Recovery entries must be a list.')
  const safeEntries = entries.slice(-MAX_ARCHIVE_ENTRIES).map((entry) => ({
    id: entry.id,
    source: entry.source,
    draft: entry.draft,
    archivedAt: entry.archivedAt,
    reason: typeof entry.reason === 'string' ? entry.reason : 'Recovered pathway snapshot',
  }))
  return JSON.stringify({
    format: 'suganya-learning-pathway-recovery',
    version: 1,
    exportedAt: new Date().toISOString(),
    entries: safeEntries,
  }, null, 2)
}

export function parseRecoveryArchive(json) {
  if (typeof json !== 'string' || json.length > 2_000_000) throw new TypeError('The recovery file is invalid or exceeds 2 MB.')
  const parsed = JSON.parse(json)
  if (!parsed || parsed.format !== 'suganya-learning-pathway-recovery' || parsed.version !== 1 || !Array.isArray(parsed.entries)) {
    throw new TypeError('This is not a supported Learning Studio recovery file.')
  }
  return parsed.entries.slice(-MAX_ARCHIVE_ENTRIES).filter((entry) =>
    entry && typeof entry.id === 'string' &&
    (entry.source === 'browser' || entry.source === 'cloud') &&
    entry.draft && typeof entry.draft === 'object' && !Array.isArray(entry.draft) &&
    typeof entry.archivedAt === 'string',
  )
}
