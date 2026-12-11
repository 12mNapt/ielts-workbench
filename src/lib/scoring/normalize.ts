/**
 * 答案归一化。判分全部经过这里，避免"大小写不同就算错"这类低级误判。
 * 刻意不做同义词联想：雅思填空的同义必须在 acceptable 里显式声明。
 */

export function normalize(value: string): string {
  return value
    .normalize('NFKC')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[.,;:!?。，；：！？]+$/g, '')
}

export type Tfng = 'true' | 'false' | 'notgiven'

const TFNG_ALIASES: Record<string, Tfng> = {
  true: 'true',
  t: 'true',
  yes: 'true',
  y: 'true',
  false: 'false',
  f: 'false',
  no: 'false',
  n: 'false',
  'not given': 'notgiven',
  notgiven: 'notgiven',
  ng: 'notgiven',
  'n/g': 'notgiven',
  nil: 'notgiven',
  '未提及': 'notgiven',
}

export function normalizeTfng(value: string): Tfng | null {
  return TFNG_ALIASES[normalize(value)] ?? null
}

/** Levenshtein 距离，早停：距离一旦超过 limit 立刻返回 limit + 1 */
export function editDistance(a: string, b: string, limit = 3): number {
  if (a === b) return 0
  if (Math.abs(a.length - b.length) > limit) return limit + 1

  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    let rowMin = i
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost)
      if (cur[j] < rowMin) rowMin = cur[j]
    }
    if (rowMin > limit) return limit + 1
    prev = cur
  }
  return prev[b.length]
}

/**
 * 只用于复盘提示"疑似拼写错误"，不参与判分。
 * 雅思拼写错误算错，所以这里给提示而不给分。
 */
export function isNearMiss(value: string, answer: string): boolean {
  const v = normalize(value)
  const a = normalize(answer)
  if (!v || v === a) return false
  if (a.length <= 5) return false
  return editDistance(v, a, 1) === 1
}
