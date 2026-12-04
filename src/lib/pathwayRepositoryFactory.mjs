import { validatePathwayOutline } from '../features/pathways/pathwayOutlineValidation.mjs'

const REQUIRED_OPERATIONS = ['list', 'save', 'remove']

function requireIdentifier(value, label) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new TypeError(`A pathway repository requires a non-empty ${label}.`)
  }
}

export function createPathwayRepository(store) {
  if (
    store === null ||
    typeof store !== 'object' ||
    REQUIRED_OPERATIONS.some((operation) => typeof store[operation] !== 'function')
  ) {
    throw new TypeError('A pathway store must implement list, save and remove operations.')
  }

  return Object.freeze({
    async list(ownerId) {
      requireIdentifier(ownerId, 'owner ID')
      return store.list(ownerId)
    },
    async save(ownerId, pathway) {
      requireIdentifier(ownerId, 'owner ID')
      if (pathway === null || typeof pathway !== 'object') {
        throw new TypeError('A pathway repository requires a pathway object.')
      }
      requireIdentifier(pathway.id, 'pathway ID')
      validatePathwayOutline(pathway)
      return store.save(ownerId, pathway)
    },
    async remove(ownerId, pathwayId) {
      requireIdentifier(ownerId, 'owner ID')
      requireIdentifier(pathwayId, 'pathway ID')
      return store.remove(ownerId, pathwayId)
    },
  })
}
