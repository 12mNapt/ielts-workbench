import { speakingBand, type SpeakingRatingScores } from '@/lib/assessment/band'
import type { SpeakingSession, SpeakingTopic } from '@/lib/types'
import { db } from './schema'

export interface SaveSpeakingInput {
  topic: SpeakingTopic
  durationSec: number
  ratings: SpeakingRatingScores
  note: string
}

export async function saveSpeakingSession(input: SaveSpeakingInput): Promise<SpeakingSession> {
  const { topic, durationSec, ratings, note } = input
  const session: SpeakingSession = {
    id: `speak-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    topicId: topic.id,
    part: topic.part,
    title: topic.title,
    durationSec,
    ratings,
    band: speakingBand(ratings),
    note,
    createdAt: Date.now(),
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
