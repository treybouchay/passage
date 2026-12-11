import { access, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { config, isPrintfulConfigured, PRINTFUL_VARIANTS } from '../config.js'
import type { Order, PrintDesign, ShippingAddress } from '../types.js'

const PRINTFUL_API = 'https://api.printful.com'

interface PrintfulCreateOrderResponse {
  code: number
  result?: {
    id: number
    status: string
  } | string
  error?: { message: string } | string
}

function resolveVariantId(design: PrintDesign): number | null {
  return PRINTFUL_VARIANTS[design.printSize][design.frameStyle]
}

function printfulErrorMessage(data: {
  error?: { message: string } | string
  result?: unknown
  code?: number
}, fallback: string): string {
  if (typeof data.error === 'string' && data.error.trim()) return data.error
  if (data.error && typeof data.error === 'object' && data.error.message) {
    return data.error.message
  }
  if (typeof data.result === 'string' && data.result.trim()) return data.result
  return fallback
}

async function uploadFileToPrintful(imagePath: string): Promise<string> {
  await access(imagePath)
  const buffer = await readFile(imagePath)
  const form = new FormData()
  form.append(
    'file',
    new File([buffer], 'passage-print.png', { type: 'image/png' }),
  )

  const response = await fetch(`${PRINTFUL_API}/files`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.printfulApiKey}`,
    },
    body: form,
  })

  const data = (await response.json()) as {
    code: number
    result?: { id: number } | string
    error?: { message: string } | string
  }

  const fileId =
    data.result && typeof data.result === 'object' ? data.result.id : undefined

  if (!response.ok || data.code !== 200 || !fileId) {
    throw new Error(printfulErrorMessage(data, 'Printful file upload failed'))
  }

  return String(fileId)
}

export async function submitPrintfulOrder(
  order: Order,
  design: PrintDesign,
): Promise<{ printfulOrderId: string }> {
  if (!isPrintfulConfigured()) {
    console.info('[printful:mock] order', order.id, design.reference, design.printSize)
    return { printfulOrderId: `mock-${order.id}` }
  }

  const variantId = resolveVariantId(design)
  if (!variantId) {
    throw new Error(
      `Printful variant not configured for ${design.printSize} / ${design.frameStyle}. Set PRINTFUL_VARIANTS in server config.`,
    )
  }

  const imagePath = join(config.uploadsDir, design.imageFilename)
  let fileId: string
  try {
    fileId = await uploadFileToPrintful(imagePath)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Printful file upload failed'
    if (message.includes('ENOENT') || message.includes('no such file')) {
      throw new Error('Print design image missing on server (ephemeral disk cleared)')
    }
    throw error instanceof Error ? error : new Error(message)
  }

  // Draft by default so smoke tests do not charge Printful. Set PRINTFUL_AUTO_CONFIRM=true to submit.
  const autoConfirm = process.env.PRINTFUL_AUTO_CONFIRM === 'true'

  const body = {
    confirm: autoConfirm,
    recipient: mapShipping(order.shipping, order.email),
    items: [
      {
        variant_id: variantId,
        quantity: 1,
        files: [{ type: 'default', id: Number(fileId) }],
      },
    ],
  }

  const response = await fetch(`${PRINTFUL_API}/orders`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.printfulApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  })

  const data = (await response.json()) as PrintfulCreateOrderResponse
  const orderId =
    data.result && typeof data.result === 'object' ? data.result.id : undefined

  if (!response.ok || data.code !== 200 || !orderId) {
    throw new Error(printfulErrorMessage(data, 'Printful order creation failed'))
  }

  return { printfulOrderId: String(orderId) }
}

function mapShipping(shipping: ShippingAddress, email: string) {
  const country = normalizeCountryCode(shipping.country)
  const state = shipping.state.trim().toUpperCase()
  return {
    name: shipping.name,
    address1: shipping.line1,
    address2: shipping.line2 ?? '',
    city: shipping.city,
    state_code: state,
    country_code: country,
    zip: shipping.postalCode,
    email,
  }
}

function normalizeCountryCode(country: string): string {
  const raw = country.trim()
  if (!raw) return 'US'
  if (raw.length === 2) return raw.toUpperCase()
  const lower = raw.toLowerCase()
  if (lower === 'united states' || lower === 'usa') return 'US'
  if (lower === 'canada') return 'CA'
  return raw.slice(0, 2).toUpperCase()
}
