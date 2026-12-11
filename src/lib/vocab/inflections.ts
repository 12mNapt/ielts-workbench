/**
 * 词形变化匹配：例句里常出现术语的复数、过去式、进行时等形式。
 * 只覆盖常见英语屈折变化（含 y→ies、去 e 加 ing、双写辅音），足够背诵场景使用。
 */
export function inflectionForms(term: string): string[] {
  const base = term.toLowerCase()
  const forms = new Set<string>([base])

  if (base.endsWith('y')) {
    forms.add(`${base.slice(0, -1)}ies`)
    forms.add(`${base.slice(0, -1)}ied`)
  }
  if (base.endsWith('e')) {
    forms.add(`${base}d`)
    forms.add(`${base.slice(0, -1)}ing`)
    forms.add(`${base}s`)
  } else {
    forms.add(`${base}s`)
    forms.add(`${base}ed`)
    forms.add(`${base}ing`)
  }
  if (/(s|x|ch|sh)$/.test(base)) forms.add(`${base}es`)
  if (/[bcdfgklmnprstv]$/.test(base)) {
    forms.add(`${base}${base.at(-1)}ing`)
    forms.add(`${base}${base.at(-1)}ed`)
  }

  return [...forms]
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function termPattern(term: string): RegExp {
  const alternation = inflectionForms(term).map(escapeRegExp).join('|')
  return new RegExp(`\\b(${alternation})\\b`, 'i')
}

/** 例句是否包含该词或其常见屈折形式。 */
export function containsTerm(text: string, term: string): boolean {
  return termPattern(term).test(text)
}

/** 把例句中的目标词（含词形变化）替换为空格占位，用于背诵模式遮词。 */
export function maskTermInExample(example: string, term: string): string {
  return example.replace(termPattern(term), '＿＿＿')
}
