import test from 'node:test'
import assert from 'node:assert/strict'
import { assessCertificationReadiness } from '../src/features/pathways/certificationReadiness.mjs'

const pathway = { modules: [{ id: 'm1', lessons: [{ id: 'l1' }, { id: 'l2' }] }] }

test('reports in progress when a lesson remains incomplete', () => {
  const result = assessCertificationReadiness(pathway, { totalLessons: 2, completedLessons: 1, percentage: 50 })
  assert.equal(result.status, 'in-progress')
  assert.equal(result.eligible, false)
  assert.equal(result.outstandingLessons, 1)
})

test('marks full learning completion ready for review, not certified', () => {
  const result = assessCertificationReadiness(pathway, { totalLessons: 2, completedLessons: 2, percentage: 100 })
  assert.equal(result.status, 'ready-for-review')
  assert.equal(result.eligible, true)
  assert.match(result.reason, /Assessment and facilitator approval/)
})

test('supports an explicit completion threshold', () => {
  const result = assessCertificationReadiness(pathway, { totalLessons: 2, completedLessons: 1, percentage: 50 }, { minimumCompletionPercentage: 50 })
  assert.equal(result.eligible, true)
  assert.equal(result.status, 'ready-for-review')
  assert.equal(result.outstandingLessons, 1)
})

test('does not trust a forged percentage when lesson counts show incomplete work', () => {
  const result = assessCertificationReadiness(pathway, { totalLessons: 2, completedLessons: 0, percentage: 100 })
  assert.equal(result.percentage, 0)
  assert.equal(result.eligible, false)
  assert.equal(result.status, 'in-progress')
})

test('rejects lesson counts that do not match the pathway or exceed its bounds', () => {
  assert.throws(
    () => assessCertificationReadiness(pathway, { totalLessons: 3, completedLessons: 3, percentage: 100 }),
    /must match the pathway/,
  )
  assert.throws(
    () => assessCertificationReadiness(pathway, { totalLessons: 2, completedLessons: 3, percentage: 150 }),
    /valid bounds/,
  )
})

test('does not assess empty pathways as certification-ready', () => {
  const result = assessCertificationReadiness({ modules: [] }, { totalLessons: 0, completedLessons: 0, percentage: 0 })
  assert.equal(result.status, 'not-configured')
  assert.equal(result.eligible, false)
})

test('rejects invalid completion thresholds', () => {
  assert.throws(
    () => assessCertificationReadiness(pathway, { totalLessons: 2, completedLessons: 2, percentage: 100 }, { minimumCompletionPercentage: 101 }),
    /whole number from 1 to 100/,
  )
})
