import { useEffect, useState } from 'react'
import type { User } from 'firebase/auth'
import type { LearningPathDraft } from './pathwayTypes'
import { saveCloudPathway } from '../../lib/pathwayRepository'
import { resolvePathwayConflict } from './pathwayConflictRecovery.mjs'

const CONFLICT_KEY = 'suganya-learning-pathway-conflicts-v1'

type Conflict = {
  id: string
  cloudDraft: LearningPathDraft
  browserDraft: LearningPathDraft
}

export default function PathwayConflictReview({
  user,
  onRestore,
}: {
  user: User
  onRestore: (draft: LearningPathDraft) => void
}) {
  const [conflicts, setConflicts] = useState<Conflict[]>([])
  const [busyId, setBusyId] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(CONFLICT_KEY)
      const parsed: unknown = raw ? JSON.parse(raw) : []
      setConflicts(Array.isArray(parsed) ? parsed.filter((item): item is Conflict =>
        Boolean(item && typeof item.id === 'string' && item.cloudDraft && item.browserDraft),
      ) : [])
    } catch {
      setMessage('Saved conflict records could not be read. Avoid clearing this browser’s site data.')
    }
  }, [])

  async function resolve(conflict: Conflict, choice: 'cloud' | 'browser') {
    setBusyId(conflict.id)
    setMessage('')
    try {
      const result = await resolvePathwayConflict({
        conflict,
        choice,
        storage: window.localStorage,
        saveDraft: (draft) => saveCloudPathway(user.uid, draft),
      })
      if (choice === 'browser') onRestore(result.activeDraft)
      setConflicts((current) => current.filter((item) => item.id !== conflict.id))
      setMessage(
        choice === 'cloud'
          ? 'Cloud version kept. The browser version is preserved in this browser’s recovery archive.'
          : 'Browser version restored to the cloud. The previous cloud version is preserved in this browser’s recovery archive.',
      )
    } catch (error) {
      setMessage(error instanceof Error ? `Could not resolve this conflict: ${error.message}. Both versions remain available for retry.` : 'Could not resolve this conflict. Both versions remain available for retry.')
    } finally {
      setBusyId('')
    }
  }

  if (conflicts.length === 0 && !message) return null

  return (
    <section aria-labelledby="pathway-conflicts-heading" className="mt-5 rounded-2xl border border-amber-300/30 bg-amber-300/[.06] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[.18em] text-amber-200">Draft recovery</p>
          <h3 id="pathway-conflicts-heading" className="mt-2 text-xl font-bold text-white">Review saved versions</h3>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">
            Choose which version should remain active. The version you do not choose is retained in this browser’s recovery archive.
          </p>
        </div>
        <span className="rounded-full border border-amber-200/30 px-3 py-1 text-xs text-amber-100">{conflicts.length} to review</span>
      </div>

      {conflicts.map((conflict) => (
        <article key={conflict.id} className="mt-4 rounded-xl border border-white/10 bg-slate-950/60 p-4">
          <h4 className="font-semibold text-white">{conflict.cloudDraft.title || conflict.browserDraft.title || 'Untitled pathway'}</h4>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-white/10 p-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-teal-200">Cloud version</p>
              <p className="mt-2 text-sm text-slate-200">{conflict.cloudDraft.outcome}</p>
              <p className="mt-2 text-xs text-slate-400">{conflict.cloudDraft.modules?.length ?? 0} modules · {conflict.cloudDraft.durationHours} hours</p>
              <button type="button" disabled={busyId !== ''} onClick={() => void resolve(conflict, 'cloud')} className="mt-3 min-h-10 rounded-lg border border-teal-200/40 px-3 py-2 text-sm font-semibold text-teal-100 hover:bg-teal-200/10 disabled:opacity-50">
                {busyId === conflict.id ? 'Saving…' : 'Keep cloud version'}
              </button>
            </div>
            <div className="rounded-lg border border-white/10 p-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-amber-200">This browser</p>
              <p className="mt-2 text-sm text-slate-200">{conflict.browserDraft.outcome}</p>
              <p className="mt-2 text-xs text-slate-400">{conflict.browserDraft.modules?.length ?? 0} modules · {conflict.browserDraft.durationHours} hours</p>
              <button type="button" disabled={busyId !== ''} onClick={() => void resolve(conflict, 'browser')} className="mt-3 min-h-10 rounded-lg bg-amber-200 px-3 py-2 text-sm font-bold text-slate-950 hover:bg-amber-100 disabled:opacity-50">
                {busyId === conflict.id ? 'Saving…' : 'Restore browser version'}
              </button>
            </div>
          </div>
        </article>
      ))}
      {message && <p className="mt-4 text-sm text-amber-100" role="status" aria-live="polite">{message}</p>}
      <p className="mt-3 text-xs leading-5 text-slate-400">Recovery copies are stored only in this browser. Export or review them before clearing site data or changing devices.</p>
    </section>
  )
}
