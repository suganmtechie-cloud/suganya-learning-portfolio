import test from 'node:test'
import assert from 'node:assert/strict'
import { parseRecoveryArchive, readRecoveryArchive, serializeRecoveryArchive } from '../src/features/pathways/recoveryArchive.mjs'

const entry = { id: 'path-1', source: 'browser', draft: { title: 'Coaching' }, archivedAt: '2026-12-12T00:00:00.000Z' }

test('reads valid recovery entries and ignores malformed records', () => {
  const storage = { getItem: () => JSON.stringify([entry, null, { id: 'bad' }]) }
  assert.deepEqual(readRecoveryArchive(storage), [entry])
})

test('exports and re-imports a versioned recovery file', () => {
  const exported = serializeRecoveryArchive([entry])
  assert.deepEqual(parseRecoveryArchive(exported), [entry])
})

test('rejects unsupported and oversized recovery files', () => {
  assert.throws(() => parseRecoveryArchive('{"format":"other","version":1,"entries":[]}'), /supported/)
  assert.throws(() => parseRecoveryArchive('x'.repeat(2_000_001)), /2 MB/)
})
