import test from 'node:test'
import assert from 'node:assert/strict'
import { resolvePathwayConflict } from '../src/features/pathways/pathwayConflictRecovery.mjs'

function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial))
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  }
}

const conflict = {
  id: 'path-1',
  cloudDraft: { id: 'path-1', title: 'Cloud version' },
  browserDraft: { id: 'path-1', title: 'Browser version' },
}

test('keeping cloud archives the browser version before clearing the conflict', async () => {
  const storage = memoryStorage({
    'suganya-learning-pathway-conflicts-v1': JSON.stringify([conflict]),
  })
  const result = await resolvePathwayConflict({ conflict, choice: 'cloud', storage })

  assert.equal(result.activeDraft, conflict.cloudDraft)
  assert.equal(result.archivedEntry.source, 'browser')
  assert.deepEqual(JSON.parse(storage.getItem('suganya-learning-pathway-conflicts-v1')), [])
  assert.equal(JSON.parse(storage.getItem('suganya-learning-pathway-recovery-archive-v1'))[0].draft.title, 'Browser version')
})

test('restoring browser archives cloud and writes the selected version first', async () => {
  const storage = memoryStorage({
    'suganya-learning-pathway-conflicts-v1': JSON.stringify([conflict]),
  })
  const saved = []
  const result = await resolvePathwayConflict({
    conflict,
    choice: 'browser',
    storage,
    saveDraft: async (draft) => saved.push(draft.title),
  })

  assert.deepEqual(saved, ['Browser version'])
  assert.equal(result.activeDraft, conflict.browserDraft)
  assert.equal(result.archivedEntry.source, 'cloud')
  assert.equal(JSON.parse(storage.getItem('suganya-learning-pathway-recovery-archive-v1'))[0].draft.title, 'Cloud version')
  assert.deepEqual(JSON.parse(storage.getItem('suganya-learning-pathway-conflicts-v1')), [])
})

test('failed cloud restore leaves the conflict available for retry', async () => {
  const storage = memoryStorage({
    'suganya-learning-pathway-conflicts-v1': JSON.stringify([conflict]),
  })
  await assert.rejects(
    resolvePathwayConflict({
      conflict,
      choice: 'browser',
      storage,
      saveDraft: async () => { throw new Error('network unavailable') },
    }),
    /network unavailable/,
  )
  assert.deepEqual(JSON.parse(storage.getItem('suganya-learning-pathway-conflicts-v1')), [conflict])
  assert.equal(JSON.parse(storage.getItem('suganya-learning-pathway-recovery-archive-v1')).length, 1)
})
