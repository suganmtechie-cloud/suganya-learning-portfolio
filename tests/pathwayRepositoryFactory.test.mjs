import test from 'node:test'
import assert from 'node:assert/strict'
import { createPathwayRepository } from '../src/lib/pathwayRepositoryFactory.mjs'
import { MAX_LESSONS_PER_MODULE, MAX_MODULES_PER_PATHWAY } from '../src/features/pathways/pathwayOutlineValidation.mjs'

function validPathway(overrides = {}) {
  return {
    id: 'path-1',
    title: 'Coaching essentials',
    modules: [{
      id: 'module-1',
      lessons: [{ id: 'lesson-1' }],
    }],
    ...overrides,
  }
}

function createStore(calls = []) {
  return {
    async list(ownerId) { calls.push(['list', ownerId]); return [] },
    async save(ownerId, pathway) { calls.push(['save', ownerId, pathway]) },
    async remove(ownerId, pathwayId) { calls.push(['remove', ownerId, pathwayId]) },
  }
}

test('repository factory rejects incomplete storage adapters', () => {
  assert.throws(() => createPathwayRepository(null), /must implement list, save and remove/)
  assert.throws(() => createPathwayRepository({ list() {}, save() {} }), /must implement list, save and remove/)
})

test('repository delegates valid operations without changing ownership arguments', async () => {
  const calls = []
  const pathway = validPathway()
  const repository = createPathwayRepository(createStore(calls))

  assert.deepEqual(await repository.list('user-7'), [])
  await repository.save('user-7', pathway)
  await repository.remove('user-7', 'path-1')

  assert.deepEqual(calls, [
    ['list', 'user-7'],
    ['save', 'user-7', pathway],
    ['remove', 'user-7', 'path-1'],
  ])
  assert.equal(Object.isFrozen(repository), true)
})

test('repository rejects blank owner and pathway identifiers before storage access', async () => {
  const calls = []
  const repository = createPathwayRepository(createStore(calls))

  await assert.rejects(repository.list('   '), /non-empty owner ID/)
  await assert.rejects(repository.save('', validPathway()), /non-empty owner ID/)
  await assert.rejects(repository.save('user-7', { ...validPathway(), id: '' }), /non-empty pathway ID/)
  await assert.rejects(repository.remove('user-7', '  '), /non-empty pathway ID/)
  assert.deepEqual(calls, [])
})

test('repository rejects a missing pathway object before storage access', async () => {
  const calls = []
  const repository = createPathwayRepository(createStore(calls))
  await assert.rejects(repository.save('user-7', null), /pathway object/)
  assert.deepEqual(calls, [])
})

test('repository rejects malformed nested outlines before storage access', async () => {
  const calls = []
  const repository = createPathwayRepository(createStore(calls))
  const invalidOutlines = [
    { ...validPathway(), modules: null },
    validPathway({ modules: [{ id: ' ', lessons: [] }] }),
    validPathway({ modules: [{ id: 'module-1', lessons: null }] }),
    validPathway({ modules: [{ id: 'module-1', lessons: [{ id: '' }] }] }),
    validPathway({ modules: [{ id: 'module-1', lessons: [{ id: 'same' }, { id: 'same' }] }] }),
    validPathway({ modules: [{ id: 'same', lessons: [] }, { id: 'same', lessons: [] }] }),
    validPathway({ modules: Array.from({ length: MAX_MODULES_PER_PATHWAY + 1 }, (_, index) => ({ id: String(index), lessons: [] })) }),
    validPathway({ modules: [{ id: 'module-1', lessons: Array.from({ length: MAX_LESSONS_PER_MODULE + 1 }, (_, index) => ({ id: String(index) })) }] }),
  ]

  for (const pathway of invalidOutlines) {
    await assert.rejects(repository.save('user-7', pathway))
  }
  assert.deepEqual(calls, [])
})

test('repository accepts outlines at the supported module and lesson limits', async () => {
  const calls = []
  const repository = createPathwayRepository(createStore(calls))
  const pathway = validPathway({
    modules: Array.from({ length: MAX_MODULES_PER_PATHWAY }, (_, moduleIndex) => ({
      id: `module-${moduleIndex}`,
      lessons: Array.from({ length: MAX_LESSONS_PER_MODULE }, (_, lessonIndex) => ({
        id: `lesson-${moduleIndex}-${lessonIndex}`,
      })),
    })),
  })

  await repository.save('user-7', pathway)
  assert.equal(calls.length, 1)
  assert.equal(calls[0][1], 'user-7')
})

test('repository propagates storage failures to the caller', async () => {
  const failure = new Error('Storage is unavailable')
  const repository = createPathwayRepository({
    list: async () => { throw failure },
    save: async () => {},
    remove: async () => {},
  })

  await assert.rejects(repository.list('user-7'), failure)
})
