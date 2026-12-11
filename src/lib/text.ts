/** 按空白切分的英文词数（学术写作中连字符词按一个词计）。 */
export function countWords(text: string): number {
  const trimmed = text.trim()
  if (!trimmed) return 0
  return trimmed.split(/\s+/).filter(Boolean).length
}
