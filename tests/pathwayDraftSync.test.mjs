import test from 'node:test'
import assert from 'node:assert/strict'
import { migrateBrowserDrafts } from '../src/features/pathways/pathwayDraftSync.mjs'

test('cloud versions win and only missing browser drafts are migrated', async () => {
  const cloud = [{ id: 'existing', title: 'Cloud version' }]
  const browser = [
    { id: 'existing', title: 'Older browser version' },
    { id: 'local-1', title: 'Local one' },
    { id: 'local-2', title: 'Local two' },
  ]
  const saved = []

  const result = await migrateBrowserDrafts(cloud, browser, async (draft) => saved.push(draft.id))

  assert.deepEqual(result.drafts, [cloud[0], browser[1], browser[2]])
  assert.deepEqual(saved, ['local-1', 'local-2'])
  assert.deepEqual(result.migratedIds, ['local-1', 'local-2'])
  assert.deepEqual(result.failedIds, [])
})

test('one failed cloud write does not prevent later browser drafts from migrating', async () => {
  const browser = [{ id: 'retry-me' }, { id: 'save-me' }]
  const saved = []

  const result = await migrateBrowserDrafts([], browser, async (draft) => {
    if (draft.id === 'retry-me') throw new Error('Temporary network failure')
    saved.push(draft.id)
  })

  assert.deepEqual(saved, ['save-me'])
  assert.deepEqual(result.migratedIds, ['save-me'])
  assert.deepEqual(result.failedIds, ['retry-me'])
  assert.deepEqual(result.drafts, browser)
})

test('duplicate cloud and browser identifiers are included only once', async () => {
  const cloud = [{ id: 'cloud-1' }, { id: 'cloud-1' }]
  const browser = [{ id: 'browser-1' }, { id: 'browser-1' }, { id: 'cloud-1' }]
  const saved = []

  const result = await migrateBrowserDrafts(cloud, browser, async (draft) => saved.push(draft.id))

  assert.deepEqual(result.drafts.map((draft) => draft.id), ['cloud-1', 'browser-1'])
  assert.deepEqual(saved, ['browser-1'])
})

test('stale browser versions are returned as conflicts without overwriting cloud data', async () => {
  const cloud = [{ id: 'path-1', title: 'Cloud version', updatedAt: '2026-12-10T06:00:00Z' }]
  const browser = [{ id: 'path-1', title: 'Browser edits', updatedAt: '2026-12-09T06:00:00Z' }]
  let writes = 0

  const result = await migrateBrowserDrafts(cloud, browser, async () => { writes += 1 })

  assert.equal(writes, 0)
  assert.deepEqual(result.drafts, cloud)
  assert.deepEqual(result.conflicts, [{
    id: 'path-1',
    cloudDraft: cloud[0],
    browserDraft: browser[0],
  }])
})
