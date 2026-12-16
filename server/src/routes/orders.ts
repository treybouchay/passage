import { Router } from 'express'
import { v4 as uuidv4 } from 'uuid'
import {
  config,
  isShopifyConfigured,
  isStripeConfigured,
  PRINT_PRICES_USD,
} from '../config.js'
import { getDesign, getOrder, upsertOrder } from '../store.js'
import { createCheckoutSession } from '../services/stripe.js'
import { createShopifyDraftCheckout } from '../services/shopify.js'
import { fulfillPaidOrder } from '../services/fulfillment.js'
import type { CheckoutRequestBody, Order, ShippingAddress } from '../types.js'

export const ordersRouter = Router()

const MOCK_SHIPPING: ShippingAddress = {
  name: 'Test Customer',
  line1: '1 Test Street',
  city: 'Toronto',
  state: 'ON',
  postalCode: 'M5V 2T6',
  country: 'CA',
}

ordersRouter.post('/checkout', async (req, res) => {
  try {
    const body = req.body as CheckoutRequestBody
    const { designId } = body

    if (!designId) {
      res.status(400).json({ error: 'Missing designId' })
      return
    }

    const design = await getDesign(designId)
    if (!design) {
      res.status(404).json({ error: 'Design not found' })
      return
    }

    const amountCents = PRINT_PRICES_USD[design.printSize]
    const orderId = uuidv4()
    const now = Date.now()

    const order: Order = {
      id: orderId,
      designId,
      email: '',
      shipping: {
        name: '',
        line1: '',
        city: '',
        state: '',
        postalCode: '',
        country: '',
      },
      amountCents,
      currency: 'usd',
      status: 'pending_payment',
      createdAt: now,
      updatedAt: now,
    }

    if (config.checkoutProvider === 'mock') {
      order.status = 'paid'
      order.email = 'test@mypassage.io'
      order.shipping = MOCK_SHIPPING
      order.stripeSessionId = `mock_session_${orderId}`
      await upsertOrder(order)
      await fulfillPaidOrder(orderId)
      res.json({
        orderId,
        mock: true,
        redirectUrl: `${config.clientOrigin}?order=success&orderId=${orderId}`,
      })
      return
    }

    const label = `Framed print ${design.printSize.replace('x', '×')}" · ${design.frameStyle}`
    const designImageUrl = `${config.clientOrigin.replace(/\/$/, '')}/api/designs/${design.id}/image`

    if (config.checkoutProvider === 'shopify') {
      if (!isShopifyConfigured()) {
        res.status(503).json({ error: 'Shopify is not configured' })
        return
      }

      const { checkoutUrl, draftOrderId } = await createShopifyDraftCheckout({
        orderId,
        designId: design.id,
        amountCents,
        label,
        reference: design.reference,
        designImageUrl,
      })

      order.shopifyDraftOrderId = draftOrderId
      await upsertOrder(order)
      res.json({ orderId, checkoutUrl, provider: 'shopify' })
      return
    }

    if (!isStripeConfigured()) {
      res.status(503).json({ error: 'Stripe is not configured' })
      return
    }

    const { url, sessionId } = await createCheckoutSession({
      orderId,
      amountCents,
      label,
      successUrl: `${config.clientOrigin}?order=success&orderId=${orderId}`,
      cancelUrl: `${config.clientOrigin}?order=cancelled&orderId=${orderId}`,
    })

    order.stripeSessionId = sessionId
    await upsertOrder(order)

    res.json({ orderId, checkoutUrl: url, provider: 'stripe' })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Checkout failed'
    res.status(500).json({ error: message })
  }
})

ordersRouter.get('/:id', async (req, res) => {
  const order = await getOrder(req.params.id)
  if (!order) {
    res.status(404).json({ error: 'Order not found' })
    return
  }

  res.json({
    id: order.id,
    status: order.status,
    email: order.email,
    amountCents: order.amountCents,
    currency: order.currency,
    printfulOrderId: order.printfulOrderId,
    error: order.error,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  })
})

ordersRouter.post('/:id/confirm-mock', async (req, res) => {
  if (!config.mockPayments) {
    res.status(404).json({ error: 'Not available' })
    return
  }

  const order = await getOrder(req.params.id)
  if (!order) {
    res.status(404).json({ error: 'Order not found' })
    return
  }

  order.status = 'paid'
  order.email = order.email || 'test@mypassage.io'
  order.shipping = order.shipping?.line1 ? order.shipping : MOCK_SHIPPING
  order.updatedAt = Date.now()
  await upsertOrder(order)
  await fulfillPaidOrder(order.id)

  res.json({ ok: true, status: order.status })
})
