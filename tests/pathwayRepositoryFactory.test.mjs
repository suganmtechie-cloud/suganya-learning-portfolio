import test from 'node:test'
import assert from 'node:assert/strict'
import { createPathwayRepository } from '../src/lib/pathwayRepositoryFactory.mjs'

test('repository factory rejects incomplete storage adapters', () => {
  assert.throws(() => createPathwayRepository(null), /must implement list, save and remove/)
  assert.throws(() => createPathwayRepository({ list() {}, save() {} }), /must implement list, save and remove/)
})

test('repository delegates valid operations without changing ownership arguments', async () => {
  const calls = []
  const pathway = { id: 'path-1', title: 'Coaching essentials' }
  const store = {
    async list(ownerId) { calls.push(['list', ownerId]); return [pathway] },
    async save(ownerId, value) { calls.push(['save', ownerId, value]) },
    async remove(ownerId, pathwayId) { calls.push(['remove', ownerId, pathwayId]) },
  }
  const repository = createPathwayRepository(store)

  assert.deepEqual(await repository.list('user-7'), [pathway])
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
  const repository = createPathwayRepository({
    async list(ownerId) { calls.push(['list', ownerId]); return [] },
    async save(ownerId, pathway) { calls.push(['save', ownerId, pathway]) },
    async remove(ownerId, pathwayId) { calls.push(['remove', ownerId, pathwayId]) },
  })

  await assert.rejects(repository.list('   '), /non-empty owner ID/)
  await assert.rejects(repository.save('', { id: 'path-1' }), /non-empty owner ID/)
  await assert.rejects(repository.save('user-7', {}), /non-empty pathway ID/)
  await assert.rejects(repository.remove('user-7', '  '), /non-empty pathway ID/)
  assert.deepEqual(calls, [])
})

test('repository rejects a missing pathway object before storage access', async () => {
  let called = false
  const repository = createPathwayRepository({
    async list() { return [] },
    async save() { called = true },
    async remove() {},
  })

  await assert.rejects(repository.save('user-7', null), /pathway object/)
  assert.equal(called, false)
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
