import type { LearningPathDraft } from './pathwayTypes'

export type PathwayConflict = {
  id: string
  cloudDraft: LearningPathDraft
  browserDraft: LearningPathDraft
}

export function resolvePathwayConflict(options: {
  conflict: PathwayConflict
  choice: 'cloud' | 'browser'
  storage: Pick<Storage, 'getItem' | 'setItem'>
  saveDraft?: (draft: LearningPathDraft) => Promise<unknown>
}): Promise<{
  activeDraft: LearningPathDraft
  archivedEntry: {
    id: string
    source: 'browser' | 'cloud'
    draft: LearningPathDraft
    archivedAt: string
    reason: string
  }
}>
