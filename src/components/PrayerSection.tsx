import { useEffect, useMemo, useState } from 'react'
import { allThemes, type Passage } from '../data/passages'
import { BibleTranslationProvider } from '../lib/bibleTranslationContext'
import { RESULTS_PER_PAGE } from '../lib/matchPassages'
import { FavoriteButton } from './FavoriteButton'
import { PassageList } from './PassageList'
import { PassagePreviewModal, PrayerPassageLink } from './PassagePreviewModal'
import { PassageText } from './PassageText'
import { PassageTranslationBar } from './PassageTranslationBar'
import { PassagePrayerReflections } from './PassagePrayerReflections'
import { PrayerCardModal } from './PrayerCardModal'
import { SavedPrayerCards } from './SavedPrayerCards'
import { loadSavedPrayerCardIds, removeSavedPrayerCard } from '../lib/savedPrayerCards'
import {
  deletePrayer,
  formatPrayerDate,
  getPassageById,
  loadPrayers,
  savePrayer,
  type SavedPrayer,
} from '../lib/userContent'

const PRAYERS_PAGE_SIZE = RESULTS_PER_PAGE

interface PrayerSectionProps {
  favoriteIds: string[]
  onToggleFavorite: (id: string) => void
  onPrayersChange: (prayers: SavedPrayer[]) => void
  seedPassage?: Passage | null
  onSeedConsumed?: () => void
}

function toggleTheme(themes: string[], theme: string): string[] {
  return themes.includes(theme)
    ? themes.filter((item) => item !== theme)
    : [...themes, theme]
}

type LibraryTab = 'prayers' | 'reflections' | 'cards' | 'favorites'

function FavPrayerCard({
  prayer,
  focused = false,
  onToggleFavorite,
  onOpenPassage,
}: {
  prayer: SavedPrayer
  focused?: boolean
  onToggleFavorite: (id: string) => void
  onOpenPassage: (prayer: SavedPrayer) => void
}) {
  return (
    <article
      className={`passage-card passage-card--prayer${focused ? ' passage-card--focused' : ''}`}
    >
      <div className="passage-card-header passage-card-header--end">
        <FavoriteButton
          active
          onToggle={() => onToggleFavorite(prayer.id)}
          label="Remove prayer from favorites"
        />
      </div>
      <p className="passage-text passage-text--prayer">{prayer.text}</p>
      {prayer.passageReference ? (
        <PrayerPassageLink
          passageId={prayer.passageId}
          passageReference={prayer.passageReference}
          onOpen={() => onOpenPassage(prayer)}
        />
      ) : null}
      <div className="prayer-card-meta" aria-label="Date and themes">
        {prayer.themes.length > 0 ? (
          <ul className="passage-themes prayer-card-meta-themes" aria-label="Themes">
            {prayer.themes.map((theme) => (
              <li key={theme}>
                <span className="passage-theme-tag">{theme}</span>
              </li>
            ))}
          </ul>
        ) : null}
        <time
          className="prayer-date prayer-card-meta-date"
          dateTime={new Date(prayer.createdAt).toISOString()}
        >
          {formatPrayerDate(prayer.createdAt)}
        </time>
      </div>
    </article>
  )
}

function LibraryPrayerCard({
  prayer,
  focused = false,
  favoriteActive,
  cardSaved,
  onToggleFavorite,
  onOpenPassage,
  onCard,
  onEdit,
  onDelete,
}: {
  prayer: SavedPrayer
  focused?: boolean
  favoriteActive: boolean
  cardSaved: boolean
  onToggleFavorite: (id: string) => void
  onOpenPassage: (prayer: SavedPrayer) => void
  onCard: (prayer: SavedPrayer) => void
  onEdit: (prayer: SavedPrayer) => void
  onDelete: (id: string) => void
}) {
  return (
    <article
      className={`passage-card passage-card--prayer${focused ? ' passage-card--focused' : ''}`}
    >
      <div className="passage-card-header passage-card-header--end">
        <FavoriteButton
          active={favoriteActive}
          onToggle={() => onToggleFavorite(prayer.id)}
          label={
            favoriteActive
              ? 'Remove prayer from favorites'
              : 'Add prayer to favorites'
          }
        />
      </div>
      <p className="passage-text passage-text--prayer">{prayer.text}</p>
      {prayer.passageReference ? (
        <PrayerPassageLink
          passageId={prayer.passageId}
          passageReference={prayer.passageReference}
          onOpen={() => onOpenPassage(prayer)}
        />
      ) : null}
      <div className="prayer-card-meta" aria-label="Date and themes">
        {prayer.themes.length > 0 ? (
          <ul className="passage-themes prayer-card-meta-themes" aria-label="Themes">
            {prayer.themes.map((theme) => (
              <li key={theme}>
                <span className="passage-theme-tag">{theme}</span>
              </li>
            ))}
          </ul>
        ) : null}
        <time
          className="prayer-date prayer-card-meta-date"
          dateTime={new Date(prayer.createdAt).toISOString()}
        >
          {formatPrayerDate(prayer.createdAt)}
        </time>
      </div>
      <div className="prayer-card-actions">
        <button
          type="button"
          className="prayer-text-btn"
          onClick={() => onCard(prayer)}
        >
          {cardSaved ? 'card saved' : 'card'}
        </button>
        <button
          type="button"
          className="prayer-text-btn"
          onClick={() => onEdit(prayer)}
        >
          edit
        </button>
        <button
          type="button"
          className="prayer-text-btn prayer-text-btn--danger"
          onClick={() => onDelete(prayer.id)}
        >
          delete
        </button>
      </div>
    </article>
  )
}

export function PrayerSection({
  favoriteIds,
  onToggleFavorite,
  onPrayersChange,
  seedPassage = null,
  onSeedConsumed,
}: PrayerSectionProps) {
  const [draft, setDraft] = useState('')
  const [selectedThemes, setSelectedThemes] = useState<string[]>([])
  const [linkedPassage, setLinkedPassage] = useState<Passage | null>(null)
  const [prayers, setPrayers] = useState<SavedPrayer[]>(() => loadPrayers())
  const [editingId, setEditingId] = useState<string | null>(null)
  const [themeFilter, setThemeFilter] = useState<string | null>(null)
  const [themesOpen, setThemesOpen] = useState(false)
  const [cardPrayer, setCardPrayer] = useState<SavedPrayer | null>(null)
  const [previewPrayer, setPreviewPrayer] = useState<SavedPrayer | null>(null)
  const [previewLinkedPassage, setPreviewLinkedPassage] = useState(false)
  const [savedCardIds, setSavedCardIds] = useState<string[]>(() => loadSavedPrayerCardIds())
  const [libraryTab, setLibraryTab] = useState<LibraryTab>('prayers')
  const [page, setPage] = useState(1)

  useEffect(() => {
    if (!seedPassage) return
    setLinkedPassage(seedPassage)
    setSelectedThemes(seedPassage.themes.slice(0, 2))
    setEditingId(null)
    setDraft('')
    onSeedConsumed?.()
  }, [seedPassage, onSeedConsumed])

  const prayerThemes = useMemo(() => {
    const themes = new Set<string>()
    for (const prayer of prayers) {
      for (const theme of prayer.themes) {
        themes.add(theme)
      }
    }
    return [...themes].sort()
  }, [prayers])

  const filteredPrayers = useMemo(() => {
    if (!themeFilter) return prayers
    return prayers.filter((prayer) => prayer.themes.includes(themeFilter))
  }, [prayers, themeFilter])

  const favoritePrayers = useMemo(() => {
    const fav = new Set(favoriteIds)
    return prayers.filter((prayer) => fav.has(prayer.id))
  }, [prayers, favoriteIds])

  const filteredFavoritePrayers = useMemo(() => {
    if (!themeFilter) return favoritePrayers
    return favoritePrayers.filter((prayer) => prayer.themes.includes(themeFilter))
  }, [favoritePrayers, themeFilter])

  const favoritePrayerThemes = useMemo(() => {
    const themes = new Set<string>()
    for (const prayer of favoritePrayers) {
      for (const theme of prayer.themes) themes.add(theme)
    }
    return [...themes].sort()
  }, [favoritePrayers])

  const activePrayerList =
    libraryTab === 'favorites' ? filteredFavoritePrayers : filteredPrayers
  const activePrayerThemes =
    libraryTab === 'favorites' ? favoritePrayerThemes : prayerThemes

  const totalPrayerPages = Math.max(
    1,
    Math.ceil(activePrayerList.length / PRAYERS_PAGE_SIZE),
  )
  const prayerPageStart = (page - 1) * PRAYERS_PAGE_SIZE
  const pagedPrayers = activePrayerList.slice(
    prayerPageStart,
    prayerPageStart + PRAYERS_PAGE_SIZE,
  )

  useEffect(() => {
    setPage(1)
  }, [themeFilter, libraryTab])

  useEffect(() => {
    if (page > totalPrayerPages) setPage(totalPrayerPages)
  }, [page, totalPrayerPages])

  const savedCards = useMemo(() => {
    const idSet = new Set(savedCardIds)
    return prayers.filter((prayer) => idSet.has(prayer.id))
  }, [prayers, savedCardIds])

  function resetForm() {
    setDraft('')
    setSelectedThemes([])
    setLinkedPassage(null)
    setEditingId(null)
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault()
    if (!draft.trim()) return
    const next = savePrayer(draft, {
      id: editingId ?? undefined,
      themes: selectedThemes,
      passageId: linkedPassage?.id,
      passageReference: linkedPassage?.reference,
    })
    setPrayers(next)
    onPrayersChange(next)
    resetForm()
  }

  function handleEdit(prayer: SavedPrayer) {
    setDraft(prayer.text)
    setSelectedThemes(prayer.themes)
    setEditingId(prayer.id)
    const fromId = prayer.passageId ? getPassageById(prayer.passageId) : undefined
    setLinkedPassage(
      fromId ??
        (prayer.passageReference
          ? {
              id: prayer.passageId ?? '',
              reference: prayer.passageReference,
              text: '',
              reflection: '',
              themes: prayer.themes,
              keywords: [],
            }
          : null),
    )
  }

  function handleDelete(id: string) {
    const next = deletePrayer(id)
    setPrayers(next)
    onPrayersChange(next)
    setSavedCardIds(removeSavedPrayerCard(id))
    if (editingId === id) {
      resetForm()
    }
    if (cardPrayer?.id === id) {
      setCardPrayer(null)
    }
  }

  return (
    <section className="prayer-section" aria-labelledby="prayer-heading">
      <h2 id="prayer-heading" className="section-title">
        {editingId ? 'update prayer' : linkedPassage ? 'pray with this passage' : 'your prayer'}
      </h2>
      {!editingId ? (
        <p className="section-lead">
          {linkedPassage
            ? 'Write a prayer shaped by this scripture. It will be saved with the passage.'
            : 'Write what is on your heart. Save prayers to return to them—or mark them with the halo to keep them close.'}
        </p>
      ) : null}

      <form className="prayer-form" onSubmit={handleSave}>
        {linkedPassage ? (
          <div className="prayer-linked-passage" role="group" aria-label="Linked passage">
            <div className="prayer-passage-link">
              <span className="passage-theme-tag passage-theme-tag--removable">
                <button
                  type="button"
                  className="passage-theme-tag-label"
                  onClick={() => setPreviewLinkedPassage(true)}
                  aria-label={`Open larger preview of ${linkedPassage.reference}`}
                >
                  {linkedPassage.reference}
                </button>
                <button
                  type="button"
                  className="passage-theme-tag-x"
                  onClick={() => setLinkedPassage(null)}
                  aria-label={`Remove ${linkedPassage.reference}`}
                >
                  ×
                </button>
              </span>
            </div>
            {linkedPassage.text ? (
              <aside className="prayer-passage-preview" aria-label={`${linkedPassage.reference} text`}>
                <BibleTranslationProvider>
                  <PassageTranslationBar className="passage-translation-bar passage-translation-bar--prayer-preview" />
                  <PassageText
                    passage={linkedPassage}
                    className="passage-text prayer-passage-preview-text"
                  />
                </BibleTranslationProvider>
              </aside>
            ) : null}
          </div>
        ) : null}
        <label htmlFor="prayer-draft" className="sr-only">
          Write your prayer
        </label>
        <textarea
          id="prayer-draft"
          className="prayer-input"
          placeholder={
            linkedPassage
              ? `dear Lord, as I hold ${linkedPassage.reference}…`
              : 'dear Lord…'
          }
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          rows={6}
          autoFocus={Boolean(linkedPassage)}
        />

        <div className="prayer-theme-picker">
          <button
            type="button"
            className="favorites-filters-toggle"
            aria-expanded={themesOpen}
            aria-controls="prayer-theme-picker-panel"
            onClick={() => setThemesOpen((open) => !open)}
          >
            <span className="favorites-filters-toggle-label">themes</span>
            {selectedThemes.length > 0 ? (
              <span className="favorites-filters-active" aria-label="Selected themes">
                {selectedThemes.map((theme) => (
                  <span key={theme} className="favorites-filter-tag">
                    {theme}
                  </span>
                ))}
              </span>
            ) : null}
            <span
              className={`favorites-filters-chevron${themesOpen ? ' favorites-filters-chevron--open' : ''}`}
              aria-hidden
            />
          </button>

          {themesOpen ? (
            <div
              id="prayer-theme-picker-panel"
              className="prayer-theme-picker-chips"
              role="group"
              aria-label="Tag prayer themes"
            >
              {allThemes.map((theme) => (
                <button
                  key={theme}
                  type="button"
                  className={`favorites-filter-chip${selectedThemes.includes(theme) ? ' favorites-filter-chip--active' : ''}`}
                  aria-pressed={selectedThemes.includes(theme)}
                  onClick={() => setSelectedThemes((themes) => toggleTheme(themes, theme))}
                >
                  {theme}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="prayer-form-actions">
          {editingId ? (
            <button type="button" className="prayer-secondary-btn" onClick={resetForm}>
              cancel
            </button>
          ) : null}
          <button type="submit" className="prayer-save-btn" disabled={!draft.trim()}>
            {editingId ? 'update prayer' : 'save prayer'}
          </button>
        </div>
      </form>

      {prayers.length > 0 && !editingId ? (
        <div className="saved-library">
          <div className="saved-library-tabs" role="tablist" aria-label="Saved prayers and cards">
            <button
              type="button"
              role="tab"
              id="saved-library-tab-prayers"
              aria-selected={libraryTab === 'prayers'}
              aria-controls="saved-library-panel-prayers"
              className={`favorites-filter-chip${libraryTab === 'prayers' ? ' favorites-filter-chip--active' : ''}`}
              onClick={() => setLibraryTab('prayers')}
            >
              prayers
            </button>
            <button
              type="button"
              role="tab"
              id="saved-library-tab-reflections"
              aria-selected={libraryTab === 'reflections'}
              aria-controls="saved-library-panel-reflections"
              className={`favorites-filter-chip${libraryTab === 'reflections' ? ' favorites-filter-chip--active' : ''}`}
              onClick={() => setLibraryTab('reflections')}
            >
              reflections
            </button>
            <button
              type="button"
              role="tab"
              id="saved-library-tab-cards"
              aria-selected={libraryTab === 'cards'}
              aria-controls="saved-library-panel-cards"
              className={`favorites-filter-chip${libraryTab === 'cards' ? ' favorites-filter-chip--active' : ''}`}
              onClick={() => setLibraryTab('cards')}
            >
              cards
            </button>
            <button
              type="button"
              role="tab"
              id="saved-library-tab-favorites"
              aria-selected={libraryTab === 'favorites'}
              aria-controls="saved-library-panel-favorites"
              className={`favorites-filter-chip${libraryTab === 'favorites' ? ' favorites-filter-chip--active' : ''}`}
              onClick={() => setLibraryTab('favorites')}
            >
              favorites
            </button>
          </div>

          {libraryTab === 'prayers' || libraryTab === 'favorites' ? (
            <div
              id={
                libraryTab === 'favorites'
                  ? 'saved-library-panel-favorites'
                  : 'saved-library-panel-prayers'
              }
              role="tabpanel"
              aria-labelledby={
                libraryTab === 'favorites'
                  ? 'saved-library-tab-favorites'
                  : 'saved-library-tab-prayers'
              }
              className="saved-library-panel"
            >
              {activePrayerThemes.length > 0 ? (
                <div className="prayer-saved-filters" role="group" aria-label="Filter saved prayers by theme">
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
                    {activePrayerThemes.map((theme) => (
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
              ) : null}

              {activePrayerList.length === 0 ? (
                <p className="favorites-group-empty">
                  {libraryTab === 'favorites'
                    ? themeFilter
                      ? 'No favorite prayers match this theme.'
                      : 'No favorite prayers yet. Tap the halo on a prayer to keep it here.'
                    : 'No prayers match this theme.'}
                </p>
              ) : (
                <>
                  <PassageList
                    itemCount={pagedPrayers.length}
                    className="favorites-prayer-list"
                  >
                    {libraryTab === 'favorites'
                      ? pagedPrayers.map((prayer) => (
                          <FavPrayerCard
                            key={prayer.id}
                            prayer={prayer}
                            onToggleFavorite={onToggleFavorite}
                            onOpenPassage={setPreviewPrayer}
                          />
                        ))
                      : pagedPrayers.map((prayer) => (
                          <LibraryPrayerCard
                            key={prayer.id}
                            prayer={prayer}
                            favoriteActive={favoriteIds.includes(prayer.id)}
                            cardSaved={savedCardIds.includes(prayer.id)}
                            onToggleFavorite={onToggleFavorite}
                            onOpenPassage={setPreviewPrayer}
                            onCard={setCardPrayer}
                            onEdit={handleEdit}
                            onDelete={handleDelete}
                          />
                        ))}
                  </PassageList>
                  {totalPrayerPages > 1 ? (
                    <nav
                      className="results-pagination"
                      aria-label={
                        libraryTab === 'favorites'
                          ? 'Favorite prayer pages'
                          : 'Prayer pages'
                      }
                    >
                      {Array.from({ length: totalPrayerPages }, (_, index) => {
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
                </>
              )}
            </div>
          ) : libraryTab === 'reflections' ? (
            <div
              id="saved-library-panel-reflections"
              role="tabpanel"
              aria-labelledby="saved-library-tab-reflections"
              className="saved-library-panel"
            >
              <PassagePrayerReflections prayers={prayers} onEdit={handleEdit} />
            </div>
          ) : (
            <div
              id="saved-library-panel-cards"
              role="tabpanel"
              aria-labelledby="saved-library-tab-cards"
              className="saved-library-panel"
            >
              <SavedPrayerCards cards={savedCards} onViewCard={setCardPrayer} />
            </div>
          )}
        </div>
      ) : null}

      {cardPrayer ? (
        <PrayerCardModal
          prayer={cardPrayer}
          onClose={() => setCardPrayer(null)}
          onCardSaved={(prayerId) => {
            setSavedCardIds((ids) => (ids.includes(prayerId) ? ids : [...ids, prayerId]))
            setLibraryTab('cards')
          }}
        />
      ) : null}

      {previewPrayer?.passageReference ? (
        <PassagePreviewModal
          passageId={previewPrayer.passageId}
          passageReference={previewPrayer.passageReference}
          onClose={() => setPreviewPrayer(null)}
        />
      ) : null}

      {previewLinkedPassage && linkedPassage ? (
        <PassagePreviewModal
          passageId={linkedPassage.id}
          passageReference={linkedPassage.reference}
          onClose={() => setPreviewLinkedPassage(false)}
        />
      ) : null}
    </section>
  )
}
