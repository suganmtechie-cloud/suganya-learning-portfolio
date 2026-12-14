import test from 'node:test'
import assert from 'node:assert/strict'
import { readCompletedLessonIds, setLessonCompletion, summarizePathwayProgress } from '../src/features/pathways/learnerProgress.mjs'

function storageWith(value = null) {
  let stored = value
  return {
    getItem: () => stored,
    setItem: (_key, next) => { stored = next },
    value: () => stored,
  }
}

const pathway = {
  id: 'path-1',
  modules: [
    { id: 'module-1', lessons: [{ id: 'lesson-1' }, { id: 'lesson-2' }] },
    { id: 'module-2', lessons: [{ id: 'lesson-3' }] },
  ],
}

test('completion is isolated by learner scope and pathway', () => {
  const storage = storageWith()
  setLessonCompletion(storage, 'learner-a', pathway, 'lesson-1', true)
  assert.deepEqual(readCompletedLessonIds(storage, 'learner-a', pathway), ['lesson-1'])
  assert.deepEqual(readCompletedLessonIds(storage, 'learner-b', pathway), [])
})

test('completion can be checked and unchecked without losing other lessons', () => {
  const storage = storageWith()
  setLessonCompletion(storage, 'learner-a', pathway, 'lesson-1', true)
  setLessonCompletion(storage, 'learner-a', pathway, 'lesson-2', true)
  setLessonCompletion(storage, 'learner-a', pathway, 'lesson-1', false)
  assert.deepEqual(readCompletedLessonIds(storage, 'learner-a', pathway), ['lesson-2'])
})

test('progress summary counts lessons and fully completed modules', () => {
  const summary = summarizePathwayProgress(pathway, ['lesson-1', 'lesson-2'])
  assert.deepEqual(summary, {
    totalLessons: 3,
    completedLessons: 2,
    percentage: 67,
    completedModules: 1,
    totalModules: 2,
  })
})

test('stale lesson IDs are ignored after a pathway outline changes', () => {
  const storage = storageWith(JSON.stringify({ 'learner-a:path-1': ['lesson-1', 'removed-lesson'] }))
  assert.deepEqual(readCompletedLessonIds(storage, 'learner-a', pathway), ['lesson-1'])
})

test('invalid lesson IDs cannot be written', () => {
  const storage = storageWith()
  assert.throws(() => setLessonCompletion(storage, 'learner-a', pathway, 'missing', true), /valid learner/)
})
