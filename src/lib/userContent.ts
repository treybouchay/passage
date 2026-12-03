import { passages, type Passage } from '../data/passages'
import { playlistSongs, type PlaylistSong } from '../data/songs'

const PRAYERS_KEY = 'passage:prayers'
const FAVORITES_KEY = 'passage:favorites'
const FAVORITE_SONGS_KEY = 'passage:favoriteSongs'

export interface SavedPrayer {
  id: string
  text: string
  themes: string[]
  passageId?: string
  passageReference?: string
  createdAt: number
  updatedAt: number
}

export interface SavePrayerOptions {
  id?: string
  themes?: string[]
  passageId?: string
  passageReference?: string
}

function normalizePrayer(
  raw: Partial<SavedPrayer> & Pick<SavedPrayer, 'id' | 'text'>,
): SavedPrayer {
  const fromId = raw.id.startsWith('prayer-') ? Number(raw.id.slice(7)) : NaN
  const updatedAt = raw.updatedAt ?? (Number.isFinite(fromId) ? fromId : Date.now())
  const createdAt = raw.createdAt ?? updatedAt
  const themes = Array.isArray(raw.themes) ? raw.themes : []
  return {
    id: raw.id,
    text: raw.text,
    themes,
    passageId: raw.passageId,
    passageReference: raw.passageReference,
    createdAt,
    updatedAt,
  }
}

export function formatPrayerDate(timestamp: number): string {
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(timestamp))
}

/** Same calendar formatting used for favorited-at dates. */
export const formatFavoriteDate = formatPrayerDate

export interface FavoriteEntry {
  id: string
  /** Epoch ms when the user favorited this item. Missing for legacy entries. */
  favoritedAt?: number
}

export type FavoriteItem =
  | { kind: 'passage'; passage: Passage; favoritedAt?: number }
  | { kind: 'prayer'; prayer: SavedPrayer; favoritedAt?: number }

export type FavoriteSongItem = {
  song: PlaylistSong
  favoritedAt?: number
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function writeJson(key: string, value: unknown): void {
  localStorage.setItem(key, JSON.stringify(value))
}

export function loadPrayers(): SavedPrayer[] {
  return readJson<Array<Partial<SavedPrayer> & Pick<SavedPrayer, 'id' | 'text'>>>(
    PRAYERS_KEY,
    [],
  ).map(normalizePrayer)
}

export function savePrayer(
  text: string,
  idOrOptions?: string | SavePrayerOptions,
  themesArg: string[] = [],
): SavedPrayer[] {
  const options: SavePrayerOptions =
    typeof idOrOptions === 'string' || idOrOptions === undefined
      ? { id: idOrOptions, themes: themesArg }
      : idOrOptions

  const trimmed = text.trim()
  if (!trimmed) return loadPrayers()

  const prayers = loadPrayers()
  const now = Date.now()
  const uniqueThemes = [...new Set(options.themes ?? [])]
  const passageId = options.passageId
  const passageReference = options.passageReference

  if (options.id) {
    const next = prayers.map((p) =>
      p.id === options.id
        ? {
            ...p,
            text: trimmed,
            themes: uniqueThemes,
            passageId: options.passageId,
            passageReference: options.passageReference,
            updatedAt: now,
          }
        : p,
    )
    writeJson(PRAYERS_KEY, next)
    return next
  }

  const prayer: SavedPrayer = {
    id: `prayer-${now}`,
    text: trimmed,
    themes: uniqueThemes,
    passageId,
    passageReference,
    createdAt: now,
    updatedAt: now,
  }
  const next = [prayer, ...prayers]
  writeJson(PRAYERS_KEY, next)
  return next
}

export function deletePrayer(id: string): SavedPrayer[] {
  const next = loadPrayers().filter((p) => p.id !== id)
  writeJson(PRAYERS_KEY, next)
  return next
}

function favoritedAtFromActivities(
  id: string,
  kind: 'favorite-passage' | 'favorite-song',
): number | undefined {
  try {
    const raw = localStorage.getItem('passage:activities')
    if (!raw) return undefined
    const activities = JSON.parse(raw) as Array<{
      kind?: string
      entityId?: string
      at?: number
    }>
    if (!Array.isArray(activities)) return undefined
    let latest: number | undefined
    for (const item of activities) {
      if (item.kind !== kind || item.entityId !== id) continue
      if (typeof item.at !== 'number' || !Number.isFinite(item.at)) continue
      if (latest === undefined || item.at > latest) latest = item.at
    }
    return latest
  } catch {
    return undefined
  }
}

function resolveFavoritedAt(
  id: string,
  storedAt: unknown,
  activityKind?: 'favorite-passage' | 'favorite-song',
): number {
  if (typeof storedAt === 'number' && Number.isFinite(storedAt)) return storedAt
  if (activityKind) {
    const fromActivity = favoritedAtFromActivities(id, activityKind)
    if (fromActivity !== undefined) return fromActivity
  }
  // Legacy favorites had no timestamp — stamp once so the UI can show a date.
  return Date.now()
}

function normalizeFavoriteEntries(
  raw: unknown,
  activityKind?: 'favorite-passage' | 'favorite-song',
): FavoriteEntry[] {
  if (!Array.isArray(raw)) return []

  const entries: FavoriteEntry[] = []
  for (const item of raw) {
    if (typeof item === 'string' && item) {
      entries.push({
        id: item,
        favoritedAt: resolveFavoritedAt(item, undefined, activityKind),
      })
      continue
    }
    if (
      item &&
      typeof item === 'object' &&
      typeof (item as FavoriteEntry).id === 'string' &&
      (item as FavoriteEntry).id
    ) {
      const id = (item as FavoriteEntry).id
      entries.push({
        id,
        favoritedAt: resolveFavoritedAt(
          id,
          (item as FavoriteEntry).favoritedAt,
          activityKind,
        ),
      })
    }
  }
  return entries
}

function readFavoriteEntries(
  key: string,
  activityKind?: 'favorite-passage' | 'favorite-song',
): FavoriteEntry[] {
  const raw = readJson<unknown>(key, [])
  const entries = normalizeFavoriteEntries(raw, activityKind)
  // Persist upgraded shape so dates stick after activity backfill.
  if (JSON.stringify(raw) !== JSON.stringify(entries)) {
    writeJson(key, entries)
  }
  return entries
}

export function loadFavoriteEntries(): FavoriteEntry[] {
  return readFavoriteEntries(FAVORITES_KEY, 'favorite-passage')
}

export function loadFavoriteSongEntries(): FavoriteEntry[] {
  return readFavoriteEntries(FAVORITE_SONGS_KEY, 'favorite-song')
}

export function loadFavoriteIds(): string[] {
  return loadFavoriteEntries().map((entry) => entry.id)
}

export function toggleFavoriteId(id: string): string[] {
  const favorites = loadFavoriteEntries()
  const exists = favorites.some((entry) => entry.id === id)
  const next = exists
    ? favorites.filter((entry) => entry.id !== id)
    : [...favorites, { id, favoritedAt: Date.now() }]
  writeJson(FAVORITES_KEY, next)
  return next.map((entry) => entry.id)
}

export function loadFavoriteSongIds(): string[] {
  return loadFavoriteSongEntries().map((entry) => entry.id)
}

export function toggleFavoriteSongId(id: string): string[] {
  const favorites = loadFavoriteSongEntries()
  const exists = favorites.some((entry) => entry.id === id)
  const next = exists
    ? favorites.filter((entry) => entry.id !== id)
    : [...favorites, { id, favoritedAt: Date.now() }]
  writeJson(FAVORITE_SONGS_KEY, next)
  return next.map((entry) => entry.id)
}

export function getPassageById(id: string): Passage | undefined {
  return passages.find((p) => p.id === id)
}

export function getSongById(id: string): PlaylistSong | undefined {
  return playlistSongs.find((s) => s.id === id)
}

export function resolveFavoriteSongs(
  favoriteSongIds: string[],
): FavoriteSongItem[] {
  const favoritedAtById = new Map(
    loadFavoriteSongEntries().map((entry) => [entry.id, entry.favoritedAt]),
  )
  const songs: FavoriteSongItem[] = []
  for (const id of favoriteSongIds) {
    const song = getSongById(id)
    if (song) {
      songs.push({ song, favoritedAt: favoritedAtById.get(id) })
    }
  }
  return songs
}

export function resolveFavorites(
  favoriteIds: string[],
  prayers: SavedPrayer[],
): FavoriteItem[] {
  const favoritedAtById = new Map(
    loadFavoriteEntries().map((entry) => [entry.id, entry.favoritedAt]),
  )
  const items: FavoriteItem[] = []

  for (const id of favoriteIds) {
    const favoritedAt = favoritedAtById.get(id)
    const passage = getPassageById(id)
    if (passage) {
      items.push({ kind: 'passage', passage, favoritedAt })
      continue
    }
    const prayer = prayers.find((p) => p.id === id)
    if (prayer) {
      items.push({ kind: 'prayer', prayer, favoritedAt })
    }
  }

  return items
}
