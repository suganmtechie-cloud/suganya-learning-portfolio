import type { LearningModuleDraft } from './pathwayTypes'

/**
 * Normalize untrusted browser or cloud module data into the pathway draft shape.
 * Invalid modules are skipped and accepted module positions are made contiguous.
 */
export function normalizeModules(value: unknown): LearningModuleDraft[]
