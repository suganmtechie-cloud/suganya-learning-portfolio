/**
 * Merge browser drafts with the cloud snapshot and migrate missing records.
 * Cloud records are authoritative when an ID exists in both sources.
 * Failed writes are reported individually so one failure does not stop later drafts.
 */
export async function migrateBrowserDrafts(cloudDrafts, browserDrafts, saveDraft) {
  if (!Array.isArray(cloudDrafts) || !Array.isArray(browserDrafts)) {
    throw new TypeError('Cloud and browser drafts must be arrays.')
  }
  if (typeof saveDraft !== 'function') {
    throw new TypeError('A draft save function is required.')
  }

  const merged = []
  const cloudIds = new Set()

  for (const draft of cloudDrafts) {
    if (!draft || typeof draft.id !== 'string' || draft.id.trim() === '' || cloudIds.has(draft.id)) continue
    cloudIds.add(draft.id)
    merged.push(draft)
  }

  const browserIds = new Set()
  const migratedIds = []
  const failedIds = []

  for (const draft of browserDrafts) {
    if (!draft || typeof draft.id !== 'string' || draft.id.trim() === '' || browserIds.has(draft.id)) continue
    browserIds.add(draft.id)
    if (cloudIds.has(draft.id)) continue

    merged.push(draft)
    try {
      await saveDraft(draft)
      migratedIds.push(draft.id)
      cloudIds.add(draft.id)
    } catch {
      failedIds.push(draft.id)
    }
  }

  return { drafts: merged, migratedIds, failedIds }
}
