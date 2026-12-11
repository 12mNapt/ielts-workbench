import Dexie, { type Table } from 'dexie'
import type {
  AiFeedback,
  Attempt,
  ContentPack,
  ErrorItem,
  Essay,
  ListeningTest,
  Question,
  ReadingTest,
  SettingsRow,
  SpeakingSession,
  VocabPackMeta,
  VocabProgress,
  VocabWord,
} from '@/lib/types'

export interface DraftRow {
  promptId: string
  content: string
  updatedAt: number
}

export type VocabWordRow = VocabWord & { packId: string }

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
  vocabPacks!: Table<VocabPackMeta, string>
  vocabWords!: Table<VocabWordRow, string>
  feedbacks!: Table<AiFeedback, string>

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
    // v4：自定义词库包 / 词条，以及作文 AI 批改结果
    this.version(4).stores({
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
      vocabPacks: 'id, importedAt',
      vocabWords: 'id, packId, term',
      feedbacks: 'id, essayId, createdAt',
    })
  }
}

export const db = new WorkbenchDB()
