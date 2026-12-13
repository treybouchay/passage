declare global {
  interface Window {
    dataLayer?: unknown[]
    gtag?: (...args: unknown[]) => void
  }
}

const fromEnv = (import.meta.env.VITE_GA_MEASUREMENT_ID as string | undefined)?.trim()
/** Prod default so DO builds work even before App Spec env is updated. */
const MEASUREMENT_ID =
  fromEnv || (import.meta.env.PROD ? 'G-JNX6D41XB2' : undefined)

/** Load GA4 once in production when a Measurement ID is configured. */
export function initAnalytics(): void {
  if (!MEASUREMENT_ID || !MEASUREMENT_ID.startsWith('G-')) return
  if (typeof window === 'undefined') return
  if (window.gtag) return

  window.dataLayer = window.dataLayer ?? []
  window.gtag = function gtag(...args: unknown[]) {
    window.dataLayer?.push(args)
  }
  window.gtag('js', new Date())
  window.gtag('config', MEASUREMENT_ID)

  const script = document.createElement('script')
  script.async = true
  script.src = `https://www.googletagmanager.com/gtag/js?id=${MEASUREMENT_ID}`
  document.head.appendChild(script)
}

export function trackEvent(name: string, params?: Record<string, string | number | boolean>): void {
  if (!MEASUREMENT_ID || !window.gtag) return
  window.gtag('event', name, params)
}
