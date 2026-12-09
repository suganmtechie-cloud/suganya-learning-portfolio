import type { LearningPathDraft } from './pathwayTypes'

export function migrateBrowserDrafts(
  cloudDrafts: LearningPathDraft[],
  browserDrafts: LearningPathDraft[],
  saveDraft: (draft: LearningPathDraft) => Promise<unknown>,
): Promise<{
  drafts: LearningPathDraft[]
  migratedIds: string[]
  failedIds: string[]
}>
