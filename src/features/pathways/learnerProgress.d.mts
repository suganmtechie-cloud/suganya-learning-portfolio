import type { LearningPathDraft } from './pathwayTypes'

export function readCompletedLessonIds(storage: Storage, scope: string, pathway: LearningPathDraft): string[]
export function setLessonCompletion(storage: Storage, scope: string, pathway: LearningPathDraft, lessonId: string, completed: boolean): string[]
export function summarizePathwayProgress(pathway: LearningPathDraft, completedIds: string[]): {
  totalLessons: number
  completedLessons: number
  percentage: number
  completedModules: number
  totalModules: number
}
