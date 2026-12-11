import type { PassageColorScheme, WallpaperColorStyle } from '../lib/passageColorScheme'
import {
  FRAME_STYLES,
  getFramedPreviewBorderPx,
  getFramedPreviewScale,
  PRINT_SIZES,
  type FrameStyle,
  type PrintSize,
} from '../lib/framedPrint'
import type { WallpaperSpacing } from '../lib/wallpaperSpacing'
import { PassageWallpaper } from './PassageWallpaper'

interface FramedPrintPreviewProps {
  reference: string
  lines: string[]
  printSize: PrintSize
  frameStyle: FrameStyle
  scheme: PassageColorScheme
  spacing: WallpaperSpacing
  colorStyle: WallpaperColorStyle
  layoutKey: string
  showCaption?: boolean
}

/** Preview of Printful Enhanced Matte Paper Framed Poster (no mat, ~0.75″ frame). */
export function FramedPrintPreview({
  reference,
  lines,
  printSize,
  frameStyle,
  scheme,
  spacing,
  colorStyle,
  layoutKey,
  showCaption = true,
}: FramedPrintPreviewProps) {
  const { width, height, label } = PRINT_SIZES[printSize]
  const frame = FRAME_STYLES[frameStyle]
  const artScale = getFramedPreviewScale(printSize)
  const frameBorder = getFramedPreviewBorderPx(printSize)
  const previewArtWidth = Math.round(width * artScale)
  const previewArtHeight = Math.round(height * artScale)
  const previewWidth = previewArtWidth + frameBorder * 2
  const previewHeight = previewArtHeight + frameBorder * 2

  return (
    <div className="framed-print-preview" aria-label={`Framed print preview, ${label}`}>
      <div className="framed-print-scene">
        <div
          className="framed-print-frame"
          style={{
            width: `${previewWidth}px`,
            height: `${previewHeight}px`,
            padding: `${frameBorder}px`,
            background: `linear-gradient(145deg, ${frame.highlight}, ${frame.surface} 45%, ${frame.shadow})`,
          }}
        >
          <div
            className="framed-print-art"
            style={{
              width: `${previewArtWidth}px`,
              height: `${previewArtHeight}px`,
            }}
          >
            <div
              className="framed-print-art-inner"
              style={{
                width: `${width}px`,
                height: `${height}px`,
                transform: `scale(${artScale})`,
              }}
            >
              <PassageWallpaper
                key={layoutKey}
                reference={reference}
                lines={lines}
                printSize={printSize}
                scheme={scheme}
                spacing={spacing}
                colorStyle={colorStyle}
              />
            </div>
          </div>
        </div>
      </div>
      {showCaption ? (
        <p className="framed-print-caption">
          {label} · {frame.label} frame · as fulfilled
        </p>
      ) : null}
    </div>
  )
}
