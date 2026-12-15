import { useEffect, useState } from 'react'
import type { Passage } from '../data/passages'
import { useBibleTranslation } from '../lib/bibleTranslationContext'

interface PassageTextProps {
  passage: Passage
  className?: string
}

export function PassageText({ passage, className = 'passage-text' }: PassageTextProps) {
  const { translation, getDisplayText } = useBibleTranslation()
  const [text, setText] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    setLoading(true)

    getDisplayText(passage)
      .then((nextText) => {
        if (!cancelled) {
          setText(nextText)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setText('Unable to load this translation right now.')
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [passage, translation, getDisplayText])

  return (
    <blockquote className={`${className}${loading ? ' passage-text--loading' : ''}`}>
      {loading && !text ? '…' : text}
    </blockquote>
  )
}
