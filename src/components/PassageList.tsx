import {
  Children,
  cloneElement,
  isValidElement,
  useEffect,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from 'react'

const DEFAULT_ITEM_SELECTOR = ':scope > .passage-card, :scope > .favorite-song-card'

/**
 * Scroll-spy focus for passage / prayer / song cards.
 * Picks the visible card whose title area is nearest a focus line mid-viewport,
 * so the 2nd/3rd items can activate even when the list starts below a form.
 */
export function usePassageScrollFocus(
  listRef: RefObject<HTMLElement | null>,
  itemCount: number,
  itemSelector: string = DEFAULT_ITEM_SELECTOR,
): number {
  const [focusedIndex, setFocusedIndex] = useState(0)

  useEffect(() => {
    setFocusedIndex(0)
  }, [itemCount])

  useEffect(() => {
    const list = listRef.current
    if (!list || itemCount === 0) return

    let frame = 0

    const update = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const cards = [...list.querySelectorAll<HTMLElement>(itemSelector)]
        if (!cards.length) return

        const vh = window.innerHeight
        // Mid-upper band — works when cards sit below a form/header.
        const target = vh * 0.45
        const docHeight = document.documentElement.scrollHeight
        const maxScroll = Math.max(0, docHeight - vh)
        const canScroll = maxScroll > 80
        const nearEnd = canScroll && window.scrollY >= maxScroll - 32

        if (nearEnd) {
          setFocusedIndex(cards.length - 1)
          return
        }

        // Always pick by proximity to the focus band so the 2nd/3rd cards can
        // activate (even when the list sits below a form and never crosses y=0.3vh).
        let best = 0
        let bestDist = Number.POSITIVE_INFINITY
        for (let i = 0; i < cards.length; i++) {
          const rect = cards[i].getBoundingClientRect()
          if (rect.bottom <= 48 || rect.top >= vh - 24) continue
          const anchor = rect.top + Math.min(rect.height * 0.18, 64)
          const dist = Math.abs(anchor - target)
          if (dist < bestDist) {
            bestDist = dist
            best = i
          }
        }
        setFocusedIndex(best)
      })
    }

    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [listRef, itemCount, itemSelector])

  return focusedIndex
}

interface PassageListProps {
  children: ReactNode
  itemCount: number
  className?: string
  itemSelector?: string
}

/** List with scroll-spy focus (first active, then next as you scroll). */
export function PassageList({
  children,
  itemCount,
  className,
  itemSelector = DEFAULT_ITEM_SELECTOR,
}: PassageListProps) {
  const listRef = useRef<HTMLDivElement>(null)
  const focusedIndex = usePassageScrollFocus(listRef, itemCount, itemSelector)

  return (
    <div
      ref={listRef}
      className={className ? `passage-list ${className}` : 'passage-list'}
    >
      {Children.map(children, (child, index) => {
        if (!isValidElement(child)) return child
        return cloneElement(
          child as ReactElement<{ focused?: boolean }>,
          { focused: index === focusedIndex },
        )
      })}
    </div>
  )
}
