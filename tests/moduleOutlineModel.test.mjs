import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeModules } from '../src/features/pathways/moduleOutlineModel.mjs'
import { MAX_MODULES_PER_PATHWAY } from '../src/features/pathways/pathwayOutlineValidation.mjs'

function moduleDraft(overrides = {}) {
  return {
    id: 'module-1',
    title: 'Foundations',
    learningObjective: 'Apply the skill',
    description: 'A practical introduction',
    estimatedMinutes: 45,
    lessons: [],
    ...overrides,
  }
}

test('normalization trims module IDs and titles and rebuilds contiguous positions', () => {
  const modules = normalizeModules([
    moduleDraft({ id: ' module-1 ', title: ' Foundations ', position: 4 }),
    moduleDraft({ id: 'module-2', title: 'Practice', position: 1 }),
  ])

  assert.deepEqual(modules.map(({ id, title, position }) => ({ id, title, position })), [
    { id: 'module-2', title: 'Practice', position: 0 },
    { id: 'module-1', title: 'Foundations', position: 1 },
  ])
})

test('normalization drops malformed, blank, oversized and duplicate module IDs', () => {
  const modules = normalizeModules([
    moduleDraft({ id: ' module-1 ' }),
    moduleDraft({ id: 'module-1', title: 'Duplicate module' }),
    moduleDraft({ id: '   ', title: 'Blank identifier' }),
    moduleDraft({ id: 'x'.repeat(129), title: 'Oversized identifier' }),
    null,
    moduleDraft({ id: 'module-2', title: '  No  ' }),
    moduleDraft({ id: 'module-3', title: 'Valid module' }),
  ])

  assert.deepEqual(modules.map((module) => module.id), ['module-1', 'module-3'])
})

test('normalization clamps estimates, bounds text and preserves normalized lessons', () => {
  const modules = normalizeModules([
    moduleDraft({
      estimatedMinutes: 900,
      learningObjective: 'o'.repeat(350),
      description: 'd'.repeat(550),
      lessons: [{ id: 'lesson-1', title: 'Practice', format: 'text', content: 'Reflect' }],
    }),
  ])

  assert.equal(modules[0].estimatedMinutes, 600)
  assert.equal(modules[0].learningObjective.length, 300)
  assert.equal(modules[0].description.length, 500)
  assert.equal(modules[0].lessons[0].id, 'lesson-1')
})

test('normalization safely handles non-arrays and caps the module count', () => {
  assert.deepEqual(normalizeModules(null), [])
  const modules = normalizeModules(Array.from(
    { length: MAX_MODULES_PER_PATHWAY + 2 },
    (_, index) => moduleDraft({ id: `module-${index}`, title: `Module ${index}` }),
  ))
  assert.equal(modules.length, MAX_MODULES_PER_PATHWAY)
  assert.deepEqual(modules.map((module) => module.position), Array.from({ length: MAX_MODULES_PER_PATHWAY }, (_, i) => i))
})
