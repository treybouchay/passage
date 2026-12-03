import { passages, type Passage } from '../data/passages'
import { canGenerateWallpaper } from './formatVerseLines'

const DEFAULT_LIMIT = 5

/**
 * Other wallpaper-eligible passages ranked by shared themes with the current one.
 */
export function suggestRelatedWallpapers(
  current: Passage,
  limit: number = DEFAULT_LIMIT,
): Passage[] {
  const themeSet = new Set(current.themes)
  if (themeSet.size === 0) return []

  const scored: { passage: Passage; score: number }[] = []

  for (const candidate of passages) {
    if (candidate.id === current.id) continue
    if (!canGenerateWallpaper(candidate.text)) continue

    let score = 0
    for (const theme of candidate.themes) {
      if (themeSet.has(theme)) score += 1
    }
    if (score === 0) continue
    scored.push({ passage: candidate, score })
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score
    return a.passage.reference.localeCompare(b.passage.reference)
  })

  return scored.slice(0, limit).map((item) => item.passage)
}
