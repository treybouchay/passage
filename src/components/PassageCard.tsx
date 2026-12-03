import { FavoriteButton } from './FavoriteButton'
import { PassageWallpaperTrigger } from './PassageWallpaperModal'
import { PassageText } from './PassageText'
import { OliveBranchIcon } from '../icons/OliveBranchIcon'
import { canGenerateWallpaper } from '../lib/formatVerseLines'
import { formatFavoriteDate } from '../lib/userContent'
import type { Passage } from '../data/passages'

interface PassageCardProps {
  passage: Passage
  favoriteActive: boolean
  onToggleFavorite: (id: string) => void
  favoriteLabel?: string
  favoritedAt?: number
  focused?: boolean
  showThemes?: boolean
  showWallpaper?: boolean
  onPray?: (passage: Passage) => void
}

export function PassageCard({
  passage,
  favoriteActive,
  onToggleFavorite,
  favoriteLabel,
  favoritedAt,
  focused = false,
  showThemes = false,
  showWallpaper = false,
  onPray,
}: PassageCardProps) {
  const showWallpaperAction = showWallpaper && canGenerateWallpaper(passage.text)
  const showActions = Boolean(onPray) || showWallpaperAction
  const showFavoritedAt =
    typeof favoritedAt === 'number' && Number.isFinite(favoritedAt)

  return (
    <article
      className={`passage-card${focused ? ' passage-card--focused' : ''}`}
    >
      <div
        className={`passage-card-header${showFavoritedAt ? '' : ' passage-card-header--end'}`}
      >
        {showFavoritedAt ? (
          <time
            className="prayer-date"
            dateTime={new Date(favoritedAt).toISOString()}
          >
            favorited {formatFavoriteDate(favoritedAt)}
          </time>
        ) : null}
        <FavoriteButton
          active={favoriteActive}
          onToggle={() => onToggleFavorite(passage.id)}
          label={favoriteLabel}
        />
      </div>
      <PassageText passage={passage} />
      <p className="passage-reflection">{passage.reflection}</p>
      <cite className="passage-ref passage-ref--footer">{passage.reference}</cite>
      {showThemes ? (
        <ul className="passage-themes" aria-label="Themes">
          {passage.themes.map((theme) => (
            <li key={theme}>
              <span className="passage-theme-tag">{theme}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {showActions ? (
        <div className="passage-card-actions">
          {onPray ? (
            <button
              type="button"
              className="prayer-text-btn passage-pray-link"
              onClick={() => onPray(passage)}
            >
              <OliveBranchIcon className="passage-pray-icon" />
              pray
            </button>
          ) : null}
          {showWallpaperAction ? <PassageWallpaperTrigger passage={passage} /> : null}
        </div>
      ) : null}
    </article>
  )
}
