import { useEffect, useMemo, useState } from 'react'
import type { Passage } from '../data/passages'
import { RESULTS_PER_PAGE } from '../lib/matchPassages'
import { FavoriteSongCard } from './FavoriteSongCard'
import { PassageCard } from './PassageCard'
import { PassageList } from './PassageList'
import { PassageTranslationBar } from './PassageTranslationBar'
import {
  resolveFavorites,
  resolveFavoriteSongs,
  type SavedPrayer,
} from '../lib/userContent'
import { BibleTranslationProvider } from '../lib/bibleTranslationContext'

type TypeFilter = 'passages' | 'songs'

/** Same page size as passage search — keeps scroll-focus proportions consistent. */
const FAVORITES_PAGE_SIZE = RESULTS_PER_PAGE

const TYPE_TABS: { id: TypeFilter; label: string }[] = [
  { id: 'passages', label: 'passages' },
  { id: 'songs', label: 'songs' },
]

interface FavoritesSectionProps {
  favoriteIds: string[]
  favoriteSongIds: string[]
  prayers: SavedPrayer[]
  onToggleFavorite: (id: string) => void
  onToggleFavoriteSong: (id: string) => void
  onPray?: (passage: Passage) => void
}

function initialTypeFilter(hasPassages: boolean, hasSongs: boolean): TypeFilter {
  if (hasPassages) return 'passages'
  if (hasSongs) return 'songs'
  return 'passages'
}

export function FavoritesSection({
  favoriteIds,
  favoriteSongIds,
  prayers,
  onToggleFavorite,
  onToggleFavoriteSong,
  onPray,
}: FavoritesSectionProps) {
  const items = resolveFavorites(favoriteIds, prayers)
  const favoritePassages = items.filter((item) => item.kind === 'passage')
  const favoriteSongs = resolveFavoriteSongs(favoriteSongIds)

  const [typeFilter, setTypeFilter] = useState<TypeFilter>(() =>
    initialTypeFilter(favoritePassages.length > 0, favoriteSongs.length > 0),
  )
  const [themeFilter, setThemeFilter] = useState<string | null>(null)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [page, setPage] = useState(1)

  const passageThemes = useMemo(() => {
    const themes = new Set<string>()
    for (const item of favoritePassages) {
      for (const theme of item.passage.themes) themes.add(theme)
    }
    return [...themes].sort()
  }, [favoritePassages])

  const songThemes = useMemo(() => {
    const themes = new Set<string>()
    for (const { song } of favoriteSongs) {
      for (const theme of song.themes) themes.add(theme)
    }
    return [...themes].sort()
  }, [favoriteSongs])

  const themesForType = typeFilter === 'passages' ? passageThemes : songThemes

  const filteredPassages = useMemo(() => {
    if (!themeFilter) return favoritePassages
    return favoritePassages.filter((item) => item.passage.themes.includes(themeFilter))
  }, [favoritePassages, themeFilter])

  const filteredSongs = useMemo(() => {
    if (!themeFilter) return favoriteSongs
    return favoriteSongs.filter(({ song }) => song.themes.includes(themeFilter))
  }, [favoriteSongs, themeFilter])

  const filteredCount =
    typeFilter === 'passages' ? filteredPassages.length : filteredSongs.length

  const totalPages = Math.max(1, Math.ceil(filteredCount / FAVORITES_PAGE_SIZE))

  useEffect(() => {
    setPage(1)
  }, [typeFilter, themeFilter])

  useEffect(() => {
    if (page > totalPages) setPage(totalPages)
  }, [page, totalPages])

  const pageStart = (page - 1) * FAVORITES_PAGE_SIZE
  const pagedPassages = filteredPassages.slice(
    pageStart,
    pageStart + FAVORITES_PAGE_SIZE,
  )
  const pagedSongs = filteredSongs.slice(
    pageStart,
    pageStart + FAVORITES_PAGE_SIZE,
  )

  const isEmpty = favoritePassages.length === 0 && favoriteSongs.length === 0
  const currentEmpty =
    (typeFilter === 'passages' && filteredPassages.length === 0) ||
    (typeFilter === 'songs' && filteredSongs.length === 0)

  function handleTypeChange(next: TypeFilter) {
    setTypeFilter(next)
    setThemeFilter(null)
    setPage(1)
  }

  return (
    <section className="favorites-section" aria-labelledby="favorites-heading">
      <h2 id="favorites-heading" className="section-title">
        favorites
      </h2>
      <p className="section-lead">
        Passages and songs you have marked with the halo. Favorite prayers live
        under Prayer → favorites.
      </p>

      {isEmpty ? (
        <p className="favorites-empty">
          Nothing saved yet. Tap the halo on a passage or song to add it here.
        </p>
      ) : (
        <>
          <div
            className="bible-translation-tabs favorites-type-tabs"
            role="tablist"
            aria-label="Favorite type"
          >
            {TYPE_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`favorites-tab-${tab.id}`}
                aria-selected={typeFilter === tab.id}
                className={`bible-translation-tab${typeFilter === tab.id ? ' bible-translation-tab--active' : ''}`}
                onClick={() => handleTypeChange(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {themesForType.length > 0 ? (
            <div className="favorites-filters">
              <button
                type="button"
                className="favorites-filters-toggle"
                aria-expanded={filtersOpen}
                aria-controls="favorites-filters-panel"
                onClick={() => setFiltersOpen((open) => !open)}
              >
                <span className="favorites-filters-toggle-label">theme filters</span>
                {themeFilter ? (
                  <span className="favorites-filters-active" aria-label="Active filters">
                    <span className="favorites-filter-tag">{themeFilter}</span>
                  </span>
                ) : null}
                <span
                  className={`favorites-filters-chevron${filtersOpen ? ' favorites-filters-chevron--open' : ''}`}
                  aria-hidden
                />
              </button>

              {filtersOpen ? (
                <div id="favorites-filters-panel" className="favorites-filters-panel">
                  <div className="favorites-filter-group" role="group" aria-label="Filter by theme">
                    <span className="favorites-filter-label">theme</span>
                    <div className="favorites-filter-chips">
                      <button
                        type="button"
                        className={`favorites-filter-chip${themeFilter === null ? ' favorites-filter-chip--active' : ''}`}
                        aria-pressed={themeFilter === null}
                        onClick={() => setThemeFilter(null)}
                      >
                        all
                      </button>
                      {themesForType.map((theme) => (
                        <button
                          key={theme}
                          type="button"
                          className={`favorites-filter-chip${themeFilter === theme ? ' favorites-filter-chip--active' : ''}`}
                          aria-pressed={themeFilter === theme}
                          onClick={() => setThemeFilter(theme)}
                        >
                          {theme}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          {currentEmpty ? (
            <p className="favorites-empty">
              {themeFilter
                ? `No ${typeFilter} match this theme.`
                : `No favorite ${typeFilter} yet.`}
            </p>
          ) : (
            <div
              className="favorites-groups"
              role="tabpanel"
              aria-labelledby={`favorites-tab-${typeFilter}`}
            >
              {typeFilter === 'passages' ? (
                <BibleTranslationProvider>
                  <PassageTranslationBar className="passage-translation-bar passage-translation-bar--group" />
                  <PassageList itemCount={pagedPassages.length}>
                    {pagedPassages.map(({ passage, favoritedAt }) => (
                      <PassageCard
                        key={passage.id}
                        passage={passage}
                        favoriteActive
                        onToggleFavorite={onToggleFavorite}
                        favoriteLabel="Remove from favorites"
                        favoritedAt={favoritedAt}
                        showThemes
                        showWallpaper
                        onPray={onPray}
                      />
                    ))}
                  </PassageList>
                </BibleTranslationProvider>
              ) : null}

              {typeFilter === 'songs' ? (
                <PassageList
                  itemCount={pagedSongs.length}
                  className="favorites-song-cards"
                  itemSelector=":scope > .favorite-song-card"
                >
                  {pagedSongs.map(({ song, favoritedAt }) => (
                    <FavoriteSongCard
                      key={song.id}
                      song={song}
                      onToggleFavorite={onToggleFavoriteSong}
                      favoritedAt={favoritedAt}
                    />
                  ))}
                </PassageList>
              ) : null}

              {totalPages > 1 ? (
                <nav className="results-pagination" aria-label="Favorites pages">
                  {Array.from({ length: totalPages }, (_, index) => {
                    const pageNumber = index + 1
                    return (
                      <button
                        key={pageNumber}
                        type="button"
                        className={`results-page-btn${page === pageNumber ? ' results-page-btn--active' : ''}`}
                        aria-current={page === pageNumber ? 'page' : undefined}
                        onClick={() => {
                          setPage(pageNumber)
                          window.scrollTo({ top: 0, behavior: 'smooth' })
                        }}
                      >
                        {pageNumber}
                      </button>
                    )
                  })}
                </nav>
              ) : null}
            </div>
          )}
        </>
      )}
    </section>
  )
}
