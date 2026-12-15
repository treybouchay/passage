/** Public-domain translations only (NIV removed — copyrighted). */
export type BibleTranslation = 'web' | 'bbe' | 'kjv' | 'asv'

export const BIBLE_TRANSLATIONS: Record<
  BibleTranslation,
  { label: string; title: string; apiCode: string }
> = {
  web: { label: 'WEB', title: 'World English Bible', apiCode: 'web' },
  bbe: { label: 'BBE', title: 'Bible in Basic English', apiCode: 'bbe' },
  kjv: { label: 'KJV', title: 'King James Version', apiCode: 'kjv' },
  asv: { label: 'ASV', title: 'American Standard Version', apiCode: 'asv' },
}

export const BIBLE_TRANSLATION_ORDER: BibleTranslation[] = ['web', 'bbe', 'kjv', 'asv']

/** Modern public-domain default (closest free stand-in for NIV-style readability). */
export const DEFAULT_BIBLE_TRANSLATION: BibleTranslation = 'web'

export function referenceForBibleApi(reference: string): string {
  return reference.replace(/\u2013|\u2014/g, '-').trim()
}

function normalizeApiText(text: string): string {
  return text
    .replace(/\s*\n\s*/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

export async function fetchBibleTranslation(
  reference: string,
  translation: BibleTranslation,
): Promise<string> {
  const { apiCode } = BIBLE_TRANSLATIONS[translation]
  const query = encodeURIComponent(referenceForBibleApi(reference))
  const response = await fetch(`https://bible-api.com/${query}?translation=${apiCode}`)

  if (!response.ok) {
    throw new Error(`Translation request failed (${response.status})`)
  }

  const data: { text?: string } = await response.json()
  if (!data.text?.trim()) {
    throw new Error('Translation response was empty')
  }

  return normalizeApiText(data.text)
}
