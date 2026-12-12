import { useEffect, useState } from 'react'
import { readRecoveryArchive, serializeRecoveryArchive } from './recoveryArchive.mjs'

type Entry = {
  id: string
  source: 'browser' | 'cloud'
  draft: { title?: string; outcome?: string; modules?: unknown[]; durationHours?: number }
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

export default function RecoveryArchive() {
  const [entries, setEntries] = useState<Entry[]>([])
  const [message, setMessage] = useState('')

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

  if (entries.length === 0 && !message) return null

  return (
    <section aria-labelledby="recovery-archive-heading" className="mt-5 rounded-2xl border border-teal-300/20 bg-teal-300/[.04] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[.18em] text-teal-200">Safety copies</p>
          <h3 id="recovery-archive-heading" className="mt-2 text-xl font-bold text-white">Recovery archive</h3>
          <p className="mt-1 text-sm text-slate-300">Review and export versions retained during conflict resolution.</p>
        </div>
        {entries.length > 0 && <button type="button" onClick={() => downloadFile('learning-studio-recovery.json', serializeRecoveryArchive(entries))} className="min-h-10 rounded-lg bg-teal-200 px-3 py-2 text-sm font-bold text-slate-950 hover:bg-teal-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-200">Export all ({entries.length})</button>}
      </div>
      {message && <p role="status" className="mt-3 text-sm text-amber-100">{message}</p>}
      <ul className="mt-3 space-y-2">
        {entries.map((entry, index) => (
          <li key={entry.id + entry.source + entry.archivedAt + index} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-slate-950/50 p-3">
            <div className="min-w-0">
              <p className="font-semibold text-white">{entry.draft.title || 'Untitled pathway'}</p>
              <p className="mt-1 text-xs text-slate-400">{entry.source} copy · {entry.draft.modules?.length ?? 0} modules · {entry.archivedAt ? new Date(entry.archivedAt).toLocaleString() : 'Date unavailable'}</p>
            </div>
            <button type="button" onClick={() => downloadFile('pathway-recovery-' + (entry.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || 'draft') + '.json', serializeRecoveryArchive([entry]))} className="min-h-9 rounded-lg border border-teal-200/40 px-3 py-2 text-xs font-semibold text-teal-100 hover:bg-teal-200/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-200">Export copy</button>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs leading-5 text-slate-400">Exports are JSON backups, not automatic restores. Keep them somewhere private; recovery copies may contain confidential programme content.</p>
    </section>
  )
}
