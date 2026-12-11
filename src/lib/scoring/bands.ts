/**
 * 原始分 → 分数换算。表是常见公开换算，允许后续在设置里覆盖。
 * 每行表示 [minRaw, band]，按 minRaw 降序匹配。
 */

export interface BandRow {
  min: number
  band: number
}

export const LISTENING_BANDS: BandRow[] = [
  { min: 39, band: 9.0 },
  { min: 37, band: 8.5 },
  { min: 35, band: 8.0 },
  { min: 32, band: 7.5 },
  { min: 30, band: 7.0 },
  { min: 26, band: 6.5 },
  { min: 23, band: 6.0 },
  { min: 18, band: 5.5 },
  { min: 16, band: 5.0 },
  { min: 13, band: 4.5 },
  { min: 11, band: 4.0 },
  { min: 8, band: 3.5 },
  { min: 6, band: 3.0 },
  { min: 4, band: 2.5 },
]

export const READING_ACADEMIC_BANDS: BandRow[] = [
  { min: 39, band: 9.0 },
  { min: 37, band: 8.5 },
  { min: 35, band: 8.0 },
  { min: 33, band: 7.5 },
  { min: 30, band: 7.0 },
  { min: 27, band: 6.5 },
  { min: 23, band: 6.0 },
  { min: 19, band: 5.5 },
  { min: 15, band: 5.0 },
  { min: 13, band: 4.5 },
  { min: 10, band: 4.0 },
  { min: 8, band: 3.5 },
  { min: 6, band: 3.0 },
  { min: 4, band: 2.5 },
]

export function bandForRaw(raw: number, table: BandRow[] = READING_ACADEMIC_BANDS): number {
  for (const row of table) {
    if (raw >= row.min) return row.band
  }
  return 2.0
}

export function formatBand(band: number): string {
  return band.toFixed(1)
}
