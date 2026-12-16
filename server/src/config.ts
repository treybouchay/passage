import { config as loadEnv } from 'dotenv'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { FrameStyle, PrintSize } from './types.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
loadEnv({ path: resolve(__dirname, '../../.env') })

const dataRoot = process.env.DATA_DIR
  ? resolve(process.env.DATA_DIR)
  : resolve(__dirname, '../data')

const shopifyStoreDomain = (process.env.SHOPIFY_STORE_DOMAIN ?? '')
  .trim()
  .replace(/^https?:\/\//, '')
  .replace(/\/$/, '')
const shopifyAdminToken = process.env.SHOPIFY_ADMIN_ACCESS_TOKEN ?? ''
const stripeSecretKey = process.env.STRIPE_SECRET_KEY ?? ''

const forcedProvider = (process.env.CHECKOUT_PROVIDER ?? '').trim().toLowerCase()
const shopifyReady = Boolean(shopifyStoreDomain && shopifyAdminToken)
const stripeReady = Boolean(stripeSecretKey)

/** Prefer Shopify when configured; Stripe remains available as fallback. */
export type CheckoutProvider = 'shopify' | 'stripe' | 'mock'

function resolveCheckoutProvider(): CheckoutProvider {
  if (process.env.MOCK_PAYMENTS === 'true') return 'mock'
  if (forcedProvider === 'shopify' || forcedProvider === 'stripe' || forcedProvider === 'mock') {
    if (forcedProvider === 'shopify' && !shopifyReady) return 'mock'
    if (forcedProvider === 'stripe' && !stripeReady) return 'mock'
    return forcedProvider
  }
  if (shopifyReady) return 'shopify'
  if (stripeReady) return 'stripe'
  return 'mock'
}

const checkoutProvider = resolveCheckoutProvider()

export const config = {
  port: Number(process.env.PORT ?? 3001),
  clientOrigin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5176',
  dataDir: dataRoot,
  uploadsDir: resolve(dataRoot, 'uploads'),
  checkoutProvider,
  stripeSecretKey,
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET ?? '',
  shopifyStoreDomain,
  shopifyAdminToken,
  shopifyWebhookSecret: process.env.SHOPIFY_WEBHOOK_SECRET ?? '',
  shopifyApiVersion: process.env.SHOPIFY_API_VERSION ?? '2024-10',
  printfulApiKey: process.env.PRINTFUL_API_KEY ?? '',
  mockPayments: checkoutProvider === 'mock',
  mockPrintful: process.env.MOCK_PRINTFUL === 'true' || !process.env.PRINTFUL_API_KEY,
  spotifyClientId: process.env.SPOTIFY_CLIENT_ID ?? '',
  spotifyClientSecret: process.env.SPOTIFY_CLIENT_SECRET ?? '',
  spotifyPlaylistId:
    process.env.SPOTIFY_PLAYLIST_ID ?? '3zweaDyE8UZiMdBAsPagxd',
  ticketmasterApiKey: process.env.TICKETMASTER_API_KEY ?? '',
}

/** Retail prices in USD cents (update to match your margin). */
export const PRINT_PRICES_USD: Record<PrintSize, number> = {
  '8x10': 4900,
  '11x14': 6900,
}

/**
 * Printful catalog variant IDs for Enhanced Matte Paper Framed Poster (in).
 * Product 2 — oak maps to Printful "Red Oak".
 */
export const PRINTFUL_VARIANTS: Record<PrintSize, Record<FrameStyle, number | null>> = {
  '8x10': { black: 4651, white: 10754, oak: 15021 },
  '11x14': { black: 14292, white: 14293, oak: 15023 },
}

export function isStripeConfigured(): boolean {
  return Boolean(config.stripeSecretKey)
}

export function isShopifyConfigured(): boolean {
  return Boolean(config.shopifyStoreDomain && config.shopifyAdminToken)
}

export function isPrintfulConfigured(): boolean {
  return Boolean(config.printfulApiKey) && !config.mockPrintful
}
