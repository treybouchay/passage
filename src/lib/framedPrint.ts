export const PRINT_SIZES = {
  '8x10': { width: 1200, height: 1500, label: '8×10″', inches: { w: 8, h: 10 } },
  '11x14': { width: 1100, height: 1400, label: '11×14″', inches: { w: 11, h: 14 } },
} as const

export type PrintSize = keyof typeof PRINT_SIZES

/**
 * Colors tuned to Printful Enhanced Matte Paper Framed Poster
 * (Black / White / Red Oak, ~0.75″ Ayous wood, no mat).
 */
export const FRAME_STYLES = {
  black: {
    label: 'black',
    surface: '#1a1a1a',
    highlight: '#2e2e2e',
    shadow: '#0d0d0d',
  },
  white: {
    label: 'white',
    surface: '#f4f2ef',
    highlight: '#ffffff',
    shadow: '#d5d2cc',
  },
  oak: {
    label: 'oak',
    surface: '#d4a489',
    highlight: '#e8c4ae',
    shadow: '#b8896e',
  },
} as const

export type FrameStyle = keyof typeof FRAME_STYLES

/** Printful frame moulding width in inches. */
export const PRINTFUL_FRAME_INCHES = 0.75

/** Preview width for the art area inside the frame (px). */
export const FRAMED_PREVIEW_ART_WIDTH = 200

export function getFramedPreviewScale(printSize: PrintSize): number {
  const { width } = PRINT_SIZES[printSize]
  return FRAMED_PREVIEW_ART_WIDTH / width
}

/** Frame border thickness in preview px (~0.75″ at print scale). */
export function getFramedPreviewBorderPx(printSize: PrintSize): number {
  const inchesWide = PRINT_SIZES[printSize].inches.w
  const pxPerInch = FRAMED_PREVIEW_ART_WIDTH / inchesWide
  return Math.max(10, Math.round(PRINTFUL_FRAME_INCHES * pxPerInch))
}
