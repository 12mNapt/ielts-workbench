import type {
  ListeningTest,
  PackFile,
  PackTestItem,
  Question,
  QuestionType,
  ReadingTest,
  Subject,
} from '@/lib/types'

export const PACK_APP = 'ielts-workbench-pack'
export const PACK_SCHEMA_VERSION = 1

export interface ValidatedPack {
  meta: {
    id: string
    name: string
    version: string
    description?: string
    license?: string
  }
  reading: { test: ReadingTest; questions: Question[] }[]
  listening: { test: ListeningTest; questions: Question[] }[]
  warnings: string[]
}

export class PackValidationError extends Error {
  readonly issues: string[]

  constructor(issues: string[]) {
    super(issues.slice(0, 3).join('；') || '题库包格式不正确')
    this.name = 'PackValidationError'
    this.issues = issues
  }
}

const QUESTION_TYPES: QuestionType[] = ['tfng', 'mcq', 'matching', 'heading', 'gapfill']

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

export function parsePack(raw: unknown): ValidatedPack {
  const issues: string[] = []
  const warnings: string[] = []
  const fail = (message: string) => {
    if (issues.length < 25) issues.push(message)
  }

  if (!isObject(raw)) {
    throw new PackValidationError(['文件内容不是 JSON 对象'])
  }

  if (raw.app !== PACK_APP) {
    fail(`app 字段必须是 "${PACK_APP}"`)
  }

  const schemaVersion = raw.schemaVersion === undefined ? 1 : Number(raw.schemaVersion)
  if (!Number.isInteger(schemaVersion) || schemaVersion < 1 || schemaVersion > PACK_SCHEMA_VERSION) {
    fail(`schemaVersion 需要是 1~${PACK_SCHEMA_VERSION} 的整数`)
  }

  const id = text(raw.id)
  if (!/^[A-Za-z0-9][\w.-]{0,59}$/.test(id)) {
    fail('id 必填，只能包含字母、数字、下划线、点和短横线（最长 60 字符）')
  }
  const name = text(raw.name)
  if (!name) fail('name 必填')
  const version = text(raw.version)
  if (!version) fail('version 必填，例如 "1.0.0"')

  const tests = Array.isArray(raw.tests) ? raw.tests : []
  if (tests.length === 0) fail('tests 至少需要包含 1 套题')
  if (tests.length > 200) fail('一次最多导入 200 套题')

  const seenTests = new Set<string>()
  const seenQuestions = new Set<string>()
  const reading: ValidatedPack['reading'] = []
  const listening: ValidatedPack['listening'] = []

  const validateQuestions = (
    testId: string,
    testTitle: string,
    subject: Subject,
    linesCount: number,
    list: unknown[],
  ): Question[] => {
    const questions: Question[] = []
    if (list.length === 0) fail(`《${testTitle}》至少需要 1 道题`)
    if (list.length > 100) fail(`《${testTitle}》最多 100 道题`)
    const orders = new Set<number>()

    list.forEach((item, index) => {
      const label = `《${testTitle}》第 ${index + 1} 题`
      if (!isObject(item)) {
        fail(`${label}不是对象`)
        return
      }
      const questionId = text(item.id)
      if (!questionId) fail(`${label}缺少 id`)
      else if (seenQuestions.has(questionId)) fail(`题目 id 重复：${questionId}`)
      else seenQuestions.add(questionId)

      const order = Number.isInteger(item.order) ? Number(item.order) : index + 1
      if (order < 1) fail(`${label}的 order 必须从 1 开始`)
      if (orders.has(order)) fail(`《${testTitle}》的 order ${order} 重复`)
      orders.add(order)

      const type = text(item.type) as QuestionType
      if (!QUESTION_TYPES.includes(type)) {
        fail(`${label}的 type 不合法（${text(item.type) || '空'}）`)
        return
      }
      const prompt = text(item.prompt)
      if (!prompt) fail(`${label}缺少题干 prompt`)

      const options = Array.isArray(item.options)
        ? item.options
            .filter(isObject)
            .map((option) => ({
              key: text(option.key).toUpperCase(),
              text: text(option.text),
            }))
            .filter((option) => option.key && option.text)
        : []
      const needsOptions = type === 'mcq' || type === 'matching' || type === 'heading'
      if (needsOptions && options.length < 2) fail(`${label}至少需要 2 个选项`)
      if (options.length > 0 && new Set(options.map((option) => option.key)).size !== options.length) {
        fail(`${label}的选项 key 重复`)
      }

      const answer = text(item.answer)
      if (!answer) fail(`${label}缺少 answer`)
      else if (needsOptions && !options.some((option) => option.key === answer.toUpperCase())) {
        fail(`${label}的 answer "${answer}" 不在选项 key 中`)
      }

      const acceptable = Array.isArray(item.acceptable)
        ? item.acceptable.map(text).filter(Boolean)
        : undefined

      let evidence: Question['evidence']
      if (isObject(item.evidence)) {
        const paragraphIndex = Number.isInteger(item.evidence.paragraphIndex)
          ? Number(item.evidence.paragraphIndex)
          : -1
        const quote = text(item.evidence.quote)
        const timeSec =
          subject === 'listening' && Number.isFinite(Number(item.evidence.timeSec))
            ? Number(item.evidence.timeSec)
            : undefined
        if (paragraphIndex < 0 || paragraphIndex >= linesCount) {
          warnings.push(`${label}的证据段落超出范围，已忽略`)
        } else {
          evidence = { paragraphIndex, quote, ...(timeSec !== undefined ? { timeSec } : {}) }
        }
      }

      questions.push({
        id: questionId || `${testId}-q${String(index + 1).padStart(2, '0')}`,
        testId,
        order,
        type,
        prompt,
        ...(options.length > 0 ? { options } : {}),
        answer: needsOptions ? answer.toUpperCase() : answer,
        ...(acceptable && acceptable.length > 0 ? { acceptable } : {}),
        explanation: text(item.explanation),
        ...(evidence ? { evidence } : {}),
      })
    })

    return questions
  }

  tests.forEach((item, index) => {
    const label = `tests[${index}]`
    if (!isObject(item)) {
      fail(`${label}不是对象`)
      return
    }
    const testRaw = item.test
    const questionsRaw = Array.isArray(item.questions) ? item.questions : []
    if (!isObject(testRaw)) {
      fail(`${label}.test 缺失`)
      return
    }
    const testId = text(testRaw.id)
    if (!testId) {
      fail(`${label}.test.id 必填`)
      return
    }
    if (seenTests.has(testId)) fail(`套题 id 重复：${testId}`)
    seenTests.add(testId)

    const subject = text(testRaw.subject) as Subject
    if (subject !== 'reading' && subject !== 'listening') {
      fail(`${label}.test.subject 只能是 reading 或 listening`)
      return
    }
    const title = text(testRaw.title)
    if (!title) fail(`${label}.test.title 必填`)
    const durationSec = Number(testRaw.durationSec)
    if (!Number.isFinite(durationSec) || durationSec <= 0) {
      fail(`${label}.test.durationSec 必须大于 0（单位秒）`)
    }
    const difficulty = Number.isInteger(testRaw.difficulty) ? Number(testRaw.difficulty) : 3
    if (difficulty < 1 || difficulty > 5) fail(`${label}.test.difficulty 需要在 1~5 之间`)
    const tags = Array.isArray(testRaw.tags)
      ? testRaw.tags.map(text).filter(Boolean).slice(0, 12)
      : []

    const base = {
      id: testId,
      title,
      ...(text(testRaw.subtitle) ? { subtitle: text(testRaw.subtitle) } : {}),
      difficulty: difficulty as 1 | 2 | 3 | 4 | 5,
      durationSec,
      tags,
      source: 'imported' as const,
      packId: id,
    }

    if (subject === 'reading') {
      const passageRaw = Array.isArray(testRaw.passage) ? testRaw.passage : []
      const passage = passageRaw
        .filter(isObject)
        .map((paragraph, paragraphIndex) => ({
          index: paragraphIndex,
          text: text(paragraph.text),
        }))
        .filter((paragraph) => paragraph.text.length > 0)
        .map((paragraph, paragraphIndex) => ({ ...paragraph, index: paragraphIndex }))
      if (passage.length === 0) {
        fail(`《${title}》缺少阅读原文 passage`)
        return
      }
      if (passage.length > 20) fail(`《${title}》最多 20 段原文`)

      const questions = validateQuestions(testId, title, 'reading', passage.length, questionsRaw)
      reading.push({ test: { ...base, subject: 'reading', passage }, questions })
      return
    }

    const audioRaw = isObject(testRaw.audio) ? testRaw.audio : undefined
    const transcriptRaw = Array.isArray(audioRaw?.transcript) ? audioRaw.transcript : []
    const transcript = transcriptRaw
      .filter(isObject)
      .map((line) => ({
        ...(text(line.speaker) ? { speaker: text(line.speaker) } : {}),
        text: text(line.text),
      }))
      .filter((line) => line.text.length > 0)
    if (!audioRaw || !text(audioRaw.src)) {
      fail(`《${title}》缺少 audio.src（可以是音频地址或 "tts:<id>"）`)
    }
    if (transcript.length === 0) {
      fail(`《${title}》缺少 audio.transcript（听力题目证据与逐句精听都依赖它）`)
    }
    if (transcript.length > 300) fail(`《${title}》字幕最多 300 句`)

    const questions = validateQuestions(testId, title, 'listening', transcript.length, questionsRaw)
    listening.push({
      test: {
        ...base,
        subject: 'listening',
        audio: { src: text(audioRaw?.src), transcript },
      },
      questions,
    })
  })

  if (issues.length > 0) throw new PackValidationError(issues)

  return {
    meta: {
      id,
      name,
      version,
      ...(text(raw.description) ? { description: text(raw.description) } : {}),
      ...(text(raw.license) ? { license: text(raw.license) } : {}),
    },
    reading,
    listening,
    warnings,
  }
}

export function isPackFile(raw: unknown): raw is PackFile {
  return isObject(raw) && raw.app === PACK_APP
}

export type { PackTestItem }
