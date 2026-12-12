const CONFLICT_KEY = 'suganya-learning-pathway-conflicts-v1'
const ARCHIVE_KEY = 'suganya-learning-pathway-recovery-archive-v1'

/**
 * Resolve one browser/cloud conflict after an explicit learner choice.
 * The version not selected for the active workspace is archived first.
 */
export async function resolvePathwayConflict({ conflict, choice, storage, saveDraft }) {
  if (!conflict || typeof conflict.id !== 'string' || !conflict.cloudDraft || !conflict.browserDraft) {
    throw new TypeError('A complete pathway conflict is required.')
  }
  if (choice !== 'cloud' && choice !== 'browser') {
    throw new TypeError('Choose either the cloud or browser version.')
  }
  if (!storage || typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function') {
    throw new TypeError('Browser storage is required.')
  }
  if (choice === 'browser' && typeof saveDraft !== 'function') {
    throw new TypeError('A cloud save function is required to restore the browser version.')
  }

  const archivedDraft = choice === 'cloud' ? conflict.browserDraft : conflict.cloudDraft
  const archivedSource = choice === 'cloud' ? 'browser' : 'cloud'
  const previousArchive = storage.getItem(ARCHIVE_KEY)
  const archive = previousArchive ? JSON.parse(previousArchive) : []
  if (!Array.isArray(archive)) throw new TypeError('The recovery archive is invalid.')

  const entry = {
    id: conflict.id,
    source: archivedSource,
    draft: archivedDraft,
    archivedAt: new Date().toISOString(),
    reason: 'Unselected version retained during explicit conflict resolution',
  }
  const alreadyArchived = archive.some((item) => item?.id === entry.id && item?.source === entry.source && JSON.stringify(item?.draft) === JSON.stringify(entry.draft))
  if (!alreadyArchived) storage.setItem(ARCHIVE_KEY, JSON.stringify([...archive, entry]))

  if (choice === 'browser') {
    await saveDraft(conflict.browserDraft)
  }

  const previousConflicts = storage.getItem(CONFLICT_KEY)
  const conflicts = previousConflicts ? JSON.parse(previousConflicts) : []
  if (!Array.isArray(conflicts)) throw new TypeError('The conflict list is invalid.')
  storage.setItem(CONFLICT_KEY, JSON.stringify(conflicts.filter((item) => item?.id !== conflict.id)))
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('learning-studio-recovery-updated'))

  return {
    activeDraft: choice === 'cloud' ? conflict.cloudDraft : conflict.browserDraft,
    archivedEntry: entry,
  }
}
