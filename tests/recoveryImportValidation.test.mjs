import test from 'node:test'
import assert from 'node:assert/strict'
import { parseRecoveryArchive, readRecoveryArchive, serializeRecoveryArchive, validateRecoveryDraft } from '../src/features/pathways/recoveryArchive.mjs'

const draft = {
  id: 'path-1', title: 'Coaching', audience: 'New managers', outcome: 'Coach a team member',
  level: 'Beginner', durationHours: 4, createdAt: '2026-12-12T00:00:00.000Z',
  modules: [{
    id: 'module-1', title: 'Foundations', learningObjective: 'Explain coaching',
    description: '', estimatedMinutes: 60, position: 0,
    lessons: [{ id: 'lesson-1', title: 'Introduction', format: 'text', content: 'Start here', estimatedMinutes: 10, position: 0 }],
  }],
}
const entry = { id: 'path-1', source: 'browser', draft, archivedAt: '2026-12-12T00:00:00.000Z' }

test('reads valid recovery entries and ignores malformed records', () => {
  const storage = { getItem: () => JSON.stringify([entry, null, { id: 'bad' }]) }
  assert.deepEqual(readRecoveryArchive(storage), [entry])
})
test('exports and re-imports a versioned recovery file', () => {
  assert.deepEqual(parseRecoveryArchive(serializeRecoveryArchive([entry])), [entry])
})
test('rejects unsupported and oversized recovery files', () => {
  assert.throws(() => parseRecoveryArchive('{"format":"other","version":1,"entries":[]}'), /supported/)
  assert.throws(() => parseRecoveryArchive('x'.repeat(2_000_001)), /2 MB/)
})
test('validates a complete pathway and rebuilds nested positions', () => {
  const restored = validateRecoveryDraft(entry)
  assert.equal(restored.modules[0].position, 0)
  assert.equal(restored.modules[0].lessons[0].position, 0)
})
test('rejects duplicate module IDs and invalid nested records', () => {
  const invalid = structuredClone(entry)
  invalid.draft.modules.push({ ...invalid.draft.modules[0] })
  assert.throws(() => validateRecoveryDraft(invalid), /module/)
})
test('rejects mismatched archive and pathway IDs', () => {
  assert.throws(() => validateRecoveryDraft({ ...entry, draft: { ...draft, id: 'different' } }), /pathway fields/)
})
