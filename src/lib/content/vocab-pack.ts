import type { VocabPackFile, VocabPackWord } from '@/lib/types'

export class VocabPackValidationError extends Error {
  readonly issues: string[]

  constructor(issues: string[]) {
    super(issues[0] ?? '词库包格式不正确')
    this.name = 'VocabPackValidationError'
    this.issues = issues
  }
}

export interface ParsedVocabPack {
  file: VocabPackFile
  warnings: string[]
}

const APP = 'ielts-workbench-vocab'
const MAX_WORDS = 2000
const MAX_TERM = 80
const MAX_MEANING = 300

/** 解析 JSON 词库包或 CSV 文本；任何结构性错误都会整体拒绝，并附带可读的问题列表。 */
export function parseVocabPackFile(raw: unknown): ParsedVocabPack {
  if (typeof raw === 'string') return parseCsvPack(raw)
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new VocabPackValidationError(['文件内容不是有效的 JSON 对象或 CSV 文本'])
  }

  const data = raw as Record<string, unknown>
  const issues: string[] = []
  const warnings: string[] = []

  if (data.app !== APP) issues.push(`app 字段必须是 "${APP}"`)
  if (!asString(data.id)) issues.push('缺少 id')
  if (!asString(data.name)) issues.push('缺少 name')
  if (!Array.isArray(data.words) || data.words.length === 0) {
    issues.push('words 必须是非空数组')
  }

  const words = Array.isArray(data.words) ? normalizeWords(data.words, issues, warnings) : []

  if (issues.length > 0) throw new VocabPackValidationError(issues.slice(0, 5))

  return {
    file: {
      app: APP,
      schemaVersion: 1,
      id: asString(data.id)!.toLowerCase().replace(/[^a-z0-9-]/g, '-'),
      name: asString(data.name)!,
      version: asString(data.version) ?? '1.0.0',
      description: asString(data.description) ?? undefined,
      words,
    },
    warnings,
  }
}

function normalizeWords(input: unknown[], issues: string[], warnings: string[]): VocabPackWord[] {
  if (input.length > MAX_WORDS) issues.push(`词条数量超过上限 ${MAX_WORDS}`)

  const seen = new Set<string>()
  const words: VocabPackWord[] = []

  input.slice(0, MAX_WORDS).forEach((item, index) => {
    const row = (item ?? {}) as Record<string, unknown>
    const term = asString(row.term)
    const meaning = asString(row.meaning)
    const label = term ? `第 ${index + 1} 条（${term}）` : `第 ${index + 1} 条`

    if (!term) {
      issues.push(`${label}缺少 term`)
      return
    }
    if (!meaning) {
      issues.push(`${label}缺少 meaning`)
      return
    }
    if (term.length > MAX_TERM) issues.push(`${label}的 term 超过 ${MAX_TERM} 字符`)
    if (meaning.length > MAX_MEANING) issues.push(`${label}的 meaning 超过 ${MAX_MEANING} 字符`)

    const key = term.toLowerCase()
    if (seen.has(key)) {
      warnings.push(`重复词条已跳过：${term}`)
      return
    }
    seen.add(key)

    words.push({
      term,
      meaning,
      phonetic: asString(row.phonetic) ?? '',
      pos: asString(row.pos) ?? '',
      example: asString(row.example) ?? '',
      exampleCn: asString(row.exampleCn) ?? '',
      synonyms: asStringList(row.synonyms),
      tags: asStringList(row.tags),
    })
  })

  if (words.length === 0 && issues.length === 0) issues.push('没有解析出任何有效词条')
  if (issues.length > 0) throw new VocabPackValidationError(issues.slice(0, 5))

  return words
}

/** CSV：第一行表头（至少含 term, meaning），逗号分隔，支持双引号包裹与 "" 转义。 */
export function parseCsvPack(text: string): ParsedVocabPack {
  const rows = parseCsvRows(text.replace(/^\uFEFF/, ''))
  const issues: string[] = []

  if (rows.length < 2) throw new VocabPackValidationError(['CSV 至少需要表头和一行词条'])

  const header = rows[0].map((cell) => cell.trim().toLowerCase())
  const index = (name: string) => header.indexOf(name)
  const termAt = index('term')
  const meaningAt = index('meaning')

  if (termAt < 0) issues.push('CSV 表头缺少 term 列')
  if (meaningAt < 0) issues.push('CSV 表头缺少 meaning 列')
  if (issues.length > 0) throw new VocabPackValidationError(issues)

  const pick = (cells: string[], name: string): string | undefined => {
    const at = index(name)
    return at >= 0 ? cells[at]?.trim() || undefined : undefined
  }

  const words: VocabPackWord[] = []
  const seen = new Set<string>()

  rows.slice(1).forEach((cells, rowIndex) => {
    if (cells.every((cell) => !cell.trim())) return
    const term = (cells[termAt] ?? '').trim()
    const meaning = (cells[meaningAt] ?? '').trim()
    if (!term || !meaning) {
      issues.push(`第 ${rowIndex + 2} 行缺少 term 或 meaning`)
      return
    }
    const key = term.toLowerCase()
    if (seen.has(key)) return
    seen.add(key)

    words.push({
      term,
      meaning,
      phonetic: pick(cells, 'phonetic') ?? '',
      pos: pick(cells, 'pos') ?? '',
      example: pick(cells, 'example') ?? '',
      exampleCn: pick(cells, 'examplecn') ?? '',
      synonyms: splitList(pick(cells, 'synonyms')),
      tags: splitList(pick(cells, 'tags')),
    })
  })

  if (issues.length > 0) throw new VocabPackValidationError(issues.slice(0, 5))
  if (words.length === 0) throw new VocabPackValidationError(['CSV 中没有有效词条'])

  return {
    file: {
      app: APP,
      schemaVersion: 1,
      id: `csv-${Date.now().toString(36)}`,
      name: 'CSV 导入词库',
      version: '1.0.0',
      words,
    },
    warnings: [],
  }
}

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i]
    if (quoted) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          cell += '"'
          i += 1
        } else {
          quoted = false
        }
      } else {
        cell += char
      }
      continue
    }
    if (char === '"') {
      quoted = true
    } else if (char === ',') {
      row.push(cell)
      cell = ''
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[i + 1] === '\n') i += 1
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else {
      cell += char
    }
  }
  row.push(cell)
  rows.push(row)
  return rows.filter((cells) => cells.some((item) => item.trim() !== ''))
}

function splitList(value: string | undefined): string[] {
  if (!value) return []
  return value
    .split(/[/;|、]/)
    .map((item) => item.trim())
    .filter(Boolean)
}

function asString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

function asStringList(value: unknown): string[] {
  if (typeof value === 'string') return splitList(value)
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === 'string' && item.trim() !== '').map((item) => item.trim())
  return []
}
