import { useState } from 'react'
import type { LearningPathDraft } from './pathwayTypes'
import { readCompletedLessonIds, setLessonCompletion, summarizePathwayProgress } from './learnerProgress.mjs'
import CertificationReadiness from './CertificationReadiness'

type Props = { pathway: LearningPathDraft; scope: string }

export default function PathwayProgress({ pathway, scope }: Props) {
  const [completedIds, setCompletedIds] = useState<string[]>(() => {
    try {
      return readCompletedLessonIds(window.localStorage, scope, pathway)
    } catch {
      return []
    }
  })
  const summary = summarizePathwayProgress(pathway, completedIds)

  function updateLesson(lessonId: string, completed: boolean) {
    try {
      setCompletedIds(setLessonCompletion(window.localStorage, scope, pathway, lessonId, completed))
    } catch {
      // Keep the current view intact if browser storage is unavailable.
    }
  }

  return (
    <section className="mt-4 rounded-xl border border-teal-300/20 bg-teal-300/5 p-4" aria-label={`Learner progress for ${pathway.title}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h5 className="text-sm font-bold text-white">Learning progress</h5>
        <span className="text-sm font-semibold text-teal-200">{summary.percentage}%</span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-label="Lesson completion" aria-valuemin={0} aria-valuemax={100} aria-valuenow={summary.percentage}>
        <div className="h-full rounded-full bg-teal-300 transition-all" style={{ width: summary.percentage + '%' }} />
      </div>
      <p className="mt-2 text-xs text-slate-300">
        {summary.completedLessons} of {summary.totalLessons} lessons complete · {summary.completedModules} of {summary.totalModules} modules complete
      </p>
      {summary.totalLessons === 0 ? (
        <p className="mt-3 text-xs text-slate-400">Add lessons to your modules to start tracking progress.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {pathway.modules.map((module) => (
            <li key={module.id}>
              <p className="text-xs font-semibold text-slate-200">{module.title}</p>
              {module.lessons.map((lesson) => (
                <label key={lesson.id} className="mt-1 flex min-h-9 items-center gap-2 text-xs text-slate-300">
                  <input
                    type="checkbox"
                    checked={completedIds.includes(lesson.id)}
                    onChange={(event) => updateLesson(lesson.id, event.target.checked)}
                    className="h-4 w-4 accent-teal-300"
                  />
                  <span>{lesson.title}</span>
                </label>
              ))}
            </li>
          ))}
        </ul>
      )}
      <CertificationReadiness pathway={pathway} progress={summary} />
      <p className="mt-3 text-[11px] text-slate-500">Progress is saved in this browser for the current signed-in account. It is not yet synchronized across devices.</p>
    </section>
  )
}
