import { db } from '@/lib/db/schema'
import { buildStudyReport, type StudyReport } from '@/lib/report'
import { getVocabStats } from '@/lib/db/vocab'
import { countDrafts, countEssays } from '@/lib/db/writing'
import { countSpeakingSessions } from '@/lib/db/speaking'

/** 从本地 IndexedDB 汇总学习报告（7 天趋势 + 模块强度 + 错因 + 建议）。 */
export async function getStudyReport(now = Date.now()): Promise<StudyReport> {
  const [attempts, errors, vocab, essays, speaking, drafts] = await Promise.all([
    db.attempts.toArray(),
    db.errors.toArray(),
    getVocabStats(now),
    countEssays(),
    countSpeakingSessions(),
    countDrafts(),
  ])

  return buildStudyReport(
    {
      attempts: attempts.map((attempt) => ({
        submittedAt: attempt.submittedAt,
        subject: attempt.subject ?? 'reading',
        total: attempt.total,
      })),
      errors: errors.map((error) => ({ reason: error.errorReason ?? null })),
      vocab: { due: vocab.due, newCount: vocab.newCount, reviews: vocab.reviews },
      essays,
      speaking,
      drafts,
      now,
    },
    now,
  )
}
