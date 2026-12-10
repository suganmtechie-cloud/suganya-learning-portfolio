/**
 * Merge browser drafts with the cloud snapshot and migrate missing records.
 * Cloud records are authoritative when an ID exists in both sources.
 * Stale browser copies are returned separately so callers can preserve them
 * for manual recovery instead of silently discarding them.
 */
export async function migrateBrowserDrafts(cloudDrafts, browserDrafts, saveDraft) {
  if (!Array.isArray(cloudDrafts) || !Array.isArray(browserDrafts)) {
    throw new TypeError('Cloud and browser drafts must be arrays.')
  }
  if (typeof saveDraft !== 'function') {
    throw new TypeError('A draft save function is required.')
  }

  const merged = []
  const cloudById = new Map()

  for (const draft of cloudDrafts) {
    if (!draft || typeof draft.id !== 'string' || draft.id.trim() === '' || cloudById.has(draft.id)) continue
    cloudById.set(draft.id, draft)
    merged.push(draft)
  }

  const browserIds = new Set()
  const migratedIds = []
  const failedIds = []
  const conflicts = []

  for (const draft of browserDrafts) {
    if (!draft || typeof draft.id !== 'string' || draft.id.trim() === '' || browserIds.has(draft.id)) continue
    browserIds.add(draft.id)

    const cloudVersion = cloudById.get(draft.id)
    if (cloudVersion) {
      if (JSON.stringify(cloudVersion) !== JSON.stringify(draft)) {
        conflicts.push({ id: draft.id, cloudDraft: cloudVersion, browserDraft: draft })
      }
      continue
    }

    merged.push(draft)
    try {
      await saveDraft(draft)
      migratedIds.push(draft.id)
      cloudById.set(draft.id, draft)
    } catch {
      failedIds.push(draft.id)
    }
  }

  return { drafts: merged, migratedIds, failedIds, conflicts }
}
