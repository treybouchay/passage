import type { Request, Response } from 'express'
import type Stripe from 'stripe'
import { isShopifyConfigured, isStripeConfigured } from '../config.js'
import {
  constructWebhookEvent,
  extractShippingFromStripeSession,
} from '../services/stripe.js'
import {
  extractPassageOrderIdFromShopifyOrder,
  extractShippingFromShopifyOrder,
  verifyShopifyWebhookHmac,
  type ShopifyOrderPayload,
} from '../services/shopify.js'
import {
  getOrder,
  getOrderByShopifyDraftId,
  getOrderByStripeSession,
  upsertOrder,
} from '../store.js'
import { fulfillPaidOrder } from '../services/fulfillment.js'

export async function stripeWebhookHandler(req: Request, res: Response): Promise<void> {
  if (!isStripeConfigured()) {
    res.status(503).json({ error: 'Stripe not configured' })
    return
  }

  const signature = req.headers['stripe-signature']
  if (!signature || typeof signature !== 'string') {
    res.status(400).json({ error: 'Missing stripe-signature header' })
    return
  }

  let event: Stripe.Event
  try {
    event = constructWebhookEvent(req.body as Buffer, signature)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Invalid signature'
    res.status(400).json({ error: message })
    return
  }

  try {
    if (event.type === 'checkout.session.completed') {
      const session = event.data.object as Stripe.Checkout.Session
      const orderId = session.metadata?.orderId
      const order =
        (orderId ? await getOrder(orderId) : undefined) ??
        (await getOrderByStripeSession(session.id))

      if (order && order.status === 'pending_payment') {
        order.status = 'paid'
        order.email =
          session.customer_details?.email ??
          session.customer_email ??
          order.email
        const shipping = extractShippingFromStripeSession(session)
        if (shipping) {
          order.shipping = shipping
        }
        order.stripePaymentIntentId =
          typeof session.payment_intent === 'string' ? session.payment_intent : undefined
        order.updatedAt = Date.now()
        await upsertOrder(order)
        try {
          await fulfillPaidOrder(order.id)
        } catch (error) {
          console.error('[stripe webhook] fulfillment failed', order.id, error)
        }
      }
    }

    res.json({ received: true })
  } catch (error) {
    console.error('[stripe webhook]', error)
    res.status(500).json({ error: 'Webhook handler failed' })
  }
}

export async function shopifyWebhookHandler(req: Request, res: Response): Promise<void> {
  if (!isShopifyConfigured()) {
    res.status(503).json({ error: 'Shopify not configured' })
    return
  }

  const hmac = req.headers['x-shopify-hmac-sha256']
  if (!hmac || typeof hmac !== 'string') {
    res.status(401).json({ error: 'Missing Shopify HMAC header' })
    return
  }

  const rawBody = req.body as Buffer
  if (!verifyShopifyWebhookHmac(rawBody, hmac)) {
    res.status(401).json({ error: 'Invalid Shopify HMAC' })
    return
  }

  try {
    const topic = req.headers['x-shopify-topic']
    if (topic === 'orders/paid' || topic === 'orders/create') {
      const shopifyOrder = JSON.parse(rawBody.toString('utf8')) as ShopifyOrderPayload

      const paid =
        topic === 'orders/paid' ||
        shopifyOrder.financial_status === 'paid' ||
        shopifyOrder.financial_status === 'partially_paid'

      if (paid) {
        const orderId = extractPassageOrderIdFromShopifyOrder(shopifyOrder)
        const order =
          (orderId ? await getOrder(orderId) : undefined) ??
          (shopifyOrder.draft_order_id
            ? await getOrderByShopifyDraftId(String(shopifyOrder.draft_order_id))
            : undefined)

        if (order && order.status === 'pending_payment') {
          order.status = 'paid'
          if (shopifyOrder.email) {
            order.email = shopifyOrder.email
          }
          const shipping = extractShippingFromShopifyOrder(shopifyOrder)
          if (shipping) {
            order.shipping = shipping
          }
          if (shopifyOrder.id) {
            order.shopifyOrderId = String(shopifyOrder.id)
          }
          order.updatedAt = Date.now()
          await upsertOrder(order)
          try {
            await fulfillPaidOrder(order.id)
          } catch (error) {
            console.error('[shopify webhook] fulfillment failed', order.id, error)
          }
        }
      }
    }

    res.status(200).send('ok')
  } catch (error) {
    console.error('[shopify webhook]', error)
    res.status(500).json({ error: 'Webhook handler failed' })
  }
}
