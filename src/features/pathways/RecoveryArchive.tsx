import { useEffect, useState } from 'react'
import type { User } from 'firebase/auth'
import type { LearningPathDraft } from './pathwayTypes'
import { listCloudPathways, saveCloudPathway } from '../../lib/pathwayRepository'
import { parseRecoveryArchive, readRecoveryArchive, serializeRecoveryArchive, validateRecoveryDraft } from './recoveryArchive.mjs'

type Entry = {
  id: string
  source: 'browser' | 'cloud'
  draft: Record<string, unknown>
  archivedAt: string
  reason?: string
}

function downloadFile(filename: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

export default function RecoveryArchive({ user, onRestore }: { user: User; onRestore: (draft: LearningPathDraft) => void }) {
  const [entries, setEntries] = useState<Entry[]>([])
  const [imports, setImports] = useState<LearningPathDraft[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    function refreshArchive() {
      try {
        setEntries(readRecoveryArchive(window.localStorage) as Entry[])
        setMessage('')
      } catch {
        setMessage('The recovery archive could not be read. Avoid clearing this browser’s site data.')
      }
    }
    refreshArchive()
    window.addEventListener('learning-studio-recovery-updated', refreshArchive)
    return () => window.removeEventListener('learning-studio-recovery-updated', refreshArchive)
  }, [])

  async function inspectImport(file?: File) {
    setImports([])
    setSelectedId('')
    setMessage('')
    if (!file) return
    if (file.size > 2_000_000) {
      setMessage('The selected recovery file exceeds the 2 MB limit.')
      return
    }
    try {
      const parsed = parseRecoveryArchive(await file.text())
      const valid = parsed.map((entry) => validateRecoveryDraft(entry))
      if (valid.length === 0) throw new TypeError('No valid pathway records were found in this recovery file.')
      setImports(valid)
      setSelectedId(valid[0].id)
      setMessage(`Preview ready: ${valid.length} valid pathway version(s). Nothing has been saved yet.`)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'The recovery file could not be validated.')
    }
  }

  async function restoreImport() {
    const draft = imports.find((item) => item.id === selectedId)
    if (!draft) return
    setBusy(true)
    setMessage('')
    try {
      const cloudDrafts = await listCloudPathways(user.uid)
      if (cloudDrafts.some((item) => item.id === draft.id)) {
        throw new Error('A cloud pathway already uses this ID. It was not overwritten. Keep the existing pathway or create a separate copy manually.')
      }
      await saveCloudPathway(user.uid, draft)
      onRestore(draft)
      setImports((current) => current.filter((item) => item.id !== draft.id))
      setMessage('Recovery copy restored to your Firebase account. The imported file remains unchanged.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'The recovery copy could not be restored. Your file remains unchanged.')
    } finally {
      setBusy(false)
    }
  }

  if (entries.length === 0 && imports.length === 0 && !message) return null

  return (
    <section aria-labelledby="recovery-archive-heading" className="mt-5 rounded-2xl border border-teal-300/20 bg-teal-300/[.04] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[.18em] text-teal-200">Safety copies</p>
          <h3 id="recovery-archive-heading" className="mt-2 text-xl font-bold text-white">Recovery archive</h3>
          <p className="mt-1 text-sm text-slate-300">Review, export and safely restore pathway versions.</p>
        </div>
        {entries.length > 0 && <button type="button" onClick={() => downloadFile('learning-studio-recovery.json', serializeRecoveryArchive(entries))} className="min-h-10 rounded-lg bg-teal-200 px-3 py-2 text-sm font-bold text-slate-950 hover:bg-teal-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-200">Export all ({entries.length})</button>}
      </div>
      {entries.length > 0 && <ul className="mt-3 space-y-2">
        {entries.map((entry, index) => (
          <li key={entry.id + entry.source + entry.archivedAt + index} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-slate-950/50 p-3">
            <div className="min-w-0">
              <p className="font-semibold text-white">{String(entry.draft.title || 'Untitled pathway')}</p>
              <p className="mt-1 text-xs text-slate-400">{entry.source} copy · {Array.isArray(entry.draft.modules) ? entry.draft.modules.length : 0} modules · {entry.archivedAt ? new Date(entry.archivedAt).toLocaleString() : 'Date unavailable'}</p>
            </div>
            <button type="button" onClick={() => downloadFile('pathway-recovery-' + (entry.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || 'draft') + '.json', serializeRecoveryArchive([entry]))} className="min-h-9 rounded-lg border border-teal-200/40 px-3 py-2 text-xs font-semibold text-teal-100 hover:bg-teal-200/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-200">Export copy</button>
          </li>
        ))}
      </ul>}
      <div className="mt-5 border-t border-white/10 pt-4">
        <h4 className="font-semibold text-white">Import a recovery file</h4>
        <p className="mt-1 text-sm text-slate-300">Choose a previously exported JSON file. It will be validated and previewed before anything is saved.</p>
        <label htmlFor="recovery-import-file" className="mt-3 block text-sm font-medium text-slate-200">Recovery JSON file</label>
        <input id="recovery-import-file" type="file" accept=".json,application/json" onChange={(event) => void inspectImport(event.currentTarget.files?.[0])} className="mt-2 block w-full text-sm text-slate-300 file:mr-3 file:min-h-10 file:rounded-lg file:border-0 file:bg-slate-700 file:px-3 file:font-semibold file:text-white" />
        {imports.length > 0 && <div className="mt-3 rounded-xl border border-teal-200/20 bg-slate-950/50 p-3">
          <label htmlFor="recovery-import-choice" className="text-sm font-semibold text-teal-100">Preview pathway</label>
          <select id="recovery-import-choice" value={selectedId} onChange={(event) => setSelectedId(event.target.value)} className="mt-2 min-h-10 w-full rounded-lg border border-white/15 bg-slate-900 px-3 text-sm text-white">
            {imports.map((draft) => <option key={draft.id} value={draft.id}>{draft.title} · {draft.modules.length} modules</option>)}
          </select>
          {imports.filter((draft) => draft.id === selectedId).map((draft) => <div key={draft.id} className="mt-3 text-sm text-slate-300">
            <p><strong className="text-white">Audience:</strong> {draft.audience}</p>
            <p className="mt-1"><strong className="text-white">Outcome:</strong> {draft.outcome}</p>
            <p className="mt-1">{draft.level} · {draft.durationHours} hours · {draft.modules.length} modules</p>
          </div>)}
          <button type="button" disabled={busy || !selectedId} onClick={() => void restoreImport()} className="mt-3 min-h-10 rounded-lg bg-teal-200 px-4 py-2 text-sm font-bold text-slate-950 disabled:opacity-50">{busy ? 'Restoring…' : 'Confirm restore to my cloud account'}</button>
          <p className="mt-2 text-xs text-slate-400">An existing cloud pathway with the same ID is never overwritten. You must be signed in to restore.</p>
        </div>}
      </div>
      {message && <p className="mt-4 text-sm text-amber-100" role="status" aria-live="polite">{message}</p>}
      <p className="mt-3 text-xs leading-5 text-slate-400">Recovery copies may contain confidential programme content. Keep exported files private and do not upload learner personal information.</p>
    </section>
  )
}
