import { speakingBand, type SpeakingRatingScores } from '@/lib/assessment/band'
import type { SpeakingAiFeedback, SpeakingAiFeedbackPayload, SpeakingSession, SpeakingTopic } from '@/lib/types'
import { db } from './schema'

export interface SaveSpeakingInput {
  topic: SpeakingTopic
  durationSec: number
  ratings: SpeakingRatingScores
  note: string
  /** 本次作答转写（AI 转写或手录），可选 */
  transcript?: string
  /** 已生成的 AI 内容评分，可选 */
  aiFeedback?: (SpeakingAiFeedbackPayload & { model: string }) | null
}

export async function saveSpeakingSession(input: SaveSpeakingInput): Promise<SpeakingSession> {
  const { topic, durationSec, ratings, note, transcript, aiFeedback } = input
  const now = Date.now()
  const sessionId = `speak-${now}-${Math.random().toString(36).slice(2, 6)}`

  let feedback: SpeakingAiFeedback | undefined
  if (aiFeedback) {
    feedback = {
      id: `sf-${now}-${Math.random().toString(36).slice(2, 6)}`,
      sessionId,
      source: 'ai',
      model: aiFeedback.model,
      overall: aiFeedback.overall,
      criteria: aiFeedback.criteria,
      summary: aiFeedback.summary,
      strengths: aiFeedback.strengths,
      improvements: aiFeedback.improvements,
      suggestions: aiFeedback.suggestions,
      pronunciationByAi: aiFeedback.pronunciationByAi,
      createdAt: now,
    }
  }

  const session: SpeakingSession = {
    id: sessionId,
    topicId: topic.id,
    part: topic.part,
    title: topic.title,
    durationSec,
    ratings,
    band: speakingBand(ratings),
    note,
    createdAt: now,
    ...(transcript && transcript.trim() ? { transcript: transcript.trim() } : {}),
    ...(feedback ? { aiFeedback: feedback } : {}),
  }

  await db.speakingSessions.put(session)
  return session
}

export async function listSpeakingSessions(limit = 20): Promise<SpeakingSession[]> {
  return db.speakingSessions.orderBy('createdAt').reverse().limit(limit).toArray()
}

export async function countSpeakingSessions(): Promise<number> {
  return db.speakingSessions.count()
}
