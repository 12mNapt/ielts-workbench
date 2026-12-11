import Dexie, { type Table } from 'dexie'
import type {
  Attempt,
  ContentPack,
  ErrorItem,
  Essay,
  ListeningTest,
  Question,
  ReadingTest,
  SettingsRow,
  SpeakingSession,
  VocabProgress,
} from '@/lib/types'

export interface DraftRow {
  promptId: string
  content: string
  updatedAt: number
}

class WorkbenchDB extends Dexie {
  tests!: Table<ReadingTest, string>
  listeningTests!: Table<ListeningTest, string>
  questions!: Table<Question, string>
  listeningQuestions!: Table<Question, string>
  attempts!: Table<Attempt, string>
  errors!: Table<ErrorItem, string>
  packs!: Table<ContentPack, string>
  settings!: Table<SettingsRow, string>
  vocabProgress!: Table<VocabProgress, string>
  essays!: Table<Essay, string>
  speakingSessions!: Table<SpeakingSession, string>
  drafts!: Table<DraftRow, string>

  constructor() {
    super('ielts-workbench')
    this.version(1).stores({
      tests: 'id, subject, source',
      questions: 'id, testId, [testId+order]',
      attempts: 'id, testId, submittedAt',
      errors: 'id, subject, questionId, errorReason, mastered',
      packs: 'id',
      settings: 'key',
    })
    this.version(2).stores({
      tests: 'id, subject, source, packId',
      listeningTests: 'id, subject, source, packId',
      questions: 'id, testId, [testId+order]',
      listeningQuestions: 'id, testId, [testId+order]',
      attempts: 'id, testId, submittedAt',
      errors: 'id, subject, questionId, errorReason, mastered',
      packs: 'id',
      settings: 'key',
    })
    this.version(3).stores({
      tests: 'id, subject, source, packId',
      listeningTests: 'id, subject, source, packId',
      questions: 'id, testId, [testId+order]',
      listeningQuestions: 'id, testId, [testId+order]',
      attempts: 'id, testId, submittedAt',
      errors: 'id, subject, questionId, errorReason, mastered',
      packs: 'id',
      settings: 'key',
      vocabProgress: 'wordId, dueAt, box',
      essays: 'id, promptId, submittedAt',
      speakingSessions: 'id, topicId, createdAt, part',
      drafts: 'promptId, updatedAt',
    })
  }
}

export const db = new WorkbenchDB()
