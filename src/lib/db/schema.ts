import Dexie, { type Table } from 'dexie'
import type {
  Attempt,
  ContentPack,
  ErrorItem,
  ListeningTest,
  Question,
  ReadingTest,
  SettingsRow,
} from '@/lib/types'

class WorkbenchDB extends Dexie {
  tests!: Table<ReadingTest, string>
  listeningTests!: Table<ListeningTest, string>
  questions!: Table<Question, string>
  listeningQuestions!: Table<Question, string>
  attempts!: Table<Attempt, string>
  errors!: Table<ErrorItem, string>
  packs!: Table<ContentPack, string>
  settings!: Table<SettingsRow, string>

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
  }
}

export const db = new WorkbenchDB()
