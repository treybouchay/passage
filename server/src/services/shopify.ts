import { createHmac, timingSafeEqual } from 'node:crypto'
import { config, isShopifyConfigured } from '../config.js'
import type { ShippingAddress } from '../types.js'

interface ShopifyDraftOrderResponse {
  draft_order?: {
    id: number
    name?: string
    invoice_url?: string
    status?: string
  }
  errors?: unknown
}

export interface CreateShopifyCheckoutParams {
  orderId: string
  designId: string
  amountCents: number
  label: string
  reference?: string
  designImageUrl?: string
}

export interface ShopifyOrderPayload {
  id?: number
  email?: string
  financial_status?: string
  draft_order_id?: number
  shipping_address?: {
    first_name?: string
    last_name?: string
    name?: string
    address1?: string
    address2?: string
    city?: string
    province?: string
    province_code?: string
    country?: string
    country_code?: string
    zip?: string
  }
  note_attributes?: Array<{ name?: string; value?: string }>
  line_items?: Array<{ properties?: Array<{ name?: string; value?: string }> }>
}

function shopifyApiBase(): string {
  const domain = config.shopifyStoreDomain.replace(/^https?:\/\//, '').replace(/\/$/, '')
  return `https://${domain}/admin/api/${config.shopifyApiVersion}`
}

async function shopifyFetch<T>(path: string, init?: RequestInit): Promise<T> {
  if (!isShopifyConfigured()) {
    throw new Error('Shopify is not configured')
  }

  const response = await fetch(`${shopifyApiBase()}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      'X-Shopify-Access-Token': config.shopifyAdminToken,
      ...(init?.headers ?? {}),
    },
  })

  const data = (await response.json()) as T & { errors?: unknown }
  if (!response.ok) {
    const message =
      typeof data.errors === 'string'
        ? data.errors
        : JSON.stringify(data.errors ?? data)
    throw new Error(`Shopify API ${response.status}: ${message}`)
  }

  return data
}

/** Create a draft order invoice URL — Shopify checkout collects email + shipping. */
export async function createShopifyDraftCheckout(
  params: CreateShopifyCheckoutParams,
): Promise<{ checkoutUrl: string; draftOrderId: string }> {
  const price = (params.amountCents / 100).toFixed(2)

  const properties: Array<{ name: string; value: string }> = [
    { name: 'passage_order_id', value: params.orderId },
    { name: 'design_id', value: params.designId },
  ]
  if (params.reference) {
    properties.push({ name: 'reference', value: params.reference })
  }
  if (params.designImageUrl) {
    properties.push({ name: 'design_image_url', value: params.designImageUrl })
  }

  const body = {
    draft_order: {
      note: `Passage order ${params.orderId}`,
      note_attributes: [
        { name: 'passage_order_id', value: params.orderId },
        { name: 'design_id', value: params.designId },
      ],
      line_items: [
        {
          title: params.label,
          price,
          quantity: 1,
          requires_shipping: true,
          properties,
        },
      ],
      tags: 'passage-print',
    },
  }

  const data = await shopifyFetch<ShopifyDraftOrderResponse>('/draft_orders.json', {
    method: 'POST',
    body: JSON.stringify(body),
  })

  const draft = data.draft_order
  if (!draft?.id || !draft.invoice_url) {
    throw new Error('Shopify did not return a draft order invoice URL')
  }

  return {
    checkoutUrl: draft.invoice_url,
    draftOrderId: String(draft.id),
  }
}

export function verifyShopifyWebhookHmac(rawBody: Buffer, hmacHeader: string): boolean {
  if (!config.shopifyWebhookSecret) return false
  const digest = createHmac('sha256', config.shopifyWebhookSecret)
    .update(rawBody)
    .digest('base64')

  try {
    const a = Buffer.from(digest)
    const b = Buffer.from(hmacHeader)
    return a.length === b.length && timingSafeEqual(a, b)
  } catch {
    return false
  }
}

export function extractPassageOrderIdFromShopifyOrder(
  order: ShopifyOrderPayload,
): string | undefined {
  const fromNotes = order.note_attributes?.find(
    (attr) => attr.name === 'passage_order_id',
  )?.value
  if (fromNotes) return fromNotes

  for (const item of order.line_items ?? []) {
    const value = item.properties?.find((prop) => prop.name === 'passage_order_id')?.value
    if (value) return value
  }

  return undefined
}

export function extractShippingFromShopifyOrder(
  order: ShopifyOrderPayload,
): ShippingAddress | undefined {
  const address = order.shipping_address
  if (!address?.address1 || !address.city) return undefined

  const name =
    address.name?.trim() ||
    [address.first_name, address.last_name].filter(Boolean).join(' ').trim()

  if (!name) return undefined

  return {
    name,
    line1: address.address1,
    line2: address.address2 || undefined,
    city: address.city,
    state: address.province_code || address.province || '',
    postalCode: address.zip || '',
    country: address.country_code || address.country || 'US',
  }
}
