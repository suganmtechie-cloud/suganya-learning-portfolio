export type RecoveryArchiveEntry = {
  id: string
  source: 'browser' | 'cloud'
  draft: Record<string, unknown>
  archivedAt: string
  reason?: string
}

export function readRecoveryArchive(storage: Pick<Storage, 'getItem'>): RecoveryArchiveEntry[]
export function serializeRecoveryArchive(entries: RecoveryArchiveEntry[]): string
export function parseRecoveryArchive(json: string): RecoveryArchiveEntry[]
export function validateRecoveryDraft(entry: RecoveryArchiveEntry): import('./pathwayTypes').LearningPathDraft
