import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import Stripe from 'stripe'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2024-11-20.acacia'
})

const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET_STAMPS!

/**
 * POST /api/billing/stamp-packages/webhook
 * Webhook de Stripe para procesar pagos de paquetes de timbres
 */
export async function POST(request: NextRequest) {
  const body = await request.text()
  const sig = request.headers.get('stripe-signature')

  if (!sig) {
    return NextResponse.json(
      { error: 'No signature' },
      { status: 400 }
    )
  }

  let event: Stripe.Event

  try {
    event = stripe.webhooks.constructEvent(body, sig, webhookSecret)
  } catch (err: any) {
    console.error('Webhook signature verification failed:', err.message)
    return NextResponse.json(
      { error: `Webhook Error: ${err.message}` },
      { status: 400 }
    )
  }

  // Manejar el evento
  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session

        // Verificar que es un pago de paquete de timbres
        if (session.metadata?.type !== 'stamp_package') {
          console.log('Not a stamp package payment, ignoring')
          return NextResponse.json({ received: true })
        }

        const { tenantId, packageId } = session.metadata

        if (!tenantId || !packageId) {
          console.error('Missing tenantId or packageId in session metadata')
          return NextResponse.json({ received: true, error: 'Missing metadata' })
        }

        // Verificar que el paquete existe
        const packageData = await prisma.stampPackage.findUnique({
          where: { id: packageId }
        })

        if (!packageData) {
          console.error('Package not found:', packageId)
          return NextResponse.json({ received: true, error: 'Package not found' })
        }

        // Verificar si ya existe un crédito con este paymentIntent (idempotencia)
        const paymentIntentId = session.payment_intent as string
        const existingCredit = await prisma.stampCredit.findUnique({
          where: { stripePaymentId: paymentIntentId }
        })

        if (existingCredit) {
          console.log('Credit already exists for this payment, skipping')
          return NextResponse.json({ received: true, duplicate: true })
        }

        // Crear el crédito de timbres
        const credit = await prisma.stampCredit.create({
          data: {
            tenantId,
            packageId,
            quantity: packageData.quantity,
            used: 0,
            stripePaymentId: paymentIntentId,
            status: 'ACTIVE'
          }
        })

        console.log('Stamp credit created:', credit.id)

        break
      }

      case 'payment_intent.succeeded': {
        const paymentIntent = event.data.object as Stripe.PaymentIntent

        // Verificar que es un pago de paquete de timbres
        if (paymentIntent.metadata?.type !== 'stamp_package') {
          console.log('Not a stamp package payment, ignoring')
          return NextResponse.json({ received: true })
        }

        const { tenantId, packageId } = paymentIntent.metadata

        if (!tenantId || !packageId) {
          console.error('Missing tenantId or packageId in payment intent metadata')
          return NextResponse.json({ received: true, error: 'Missing metadata' })
        }

        // Verificar que el paquete existe
        const packageData = await prisma.stampPackage.findUnique({
          where: { id: packageId }
        })

        if (!packageData) {
          console.error('Package not found:', packageId)
          return NextResponse.json({ received: true, error: 'Package not found' })
        }

        // Verificar si ya existe un crédito con este paymentIntent (idempotencia)
        const paymentIntentId = paymentIntent.id
        const existingCredit = await prisma.stampCredit.findUnique({
          where: { stripePaymentId: paymentIntentId }
        })

        if (existingCredit) {
          console.log('Credit already exists for this payment, skipping')
          return NextResponse.json({ received: true, duplicate: true })
        }

        // Crear el crédito de timbres
        const credit = await prisma.stampCredit.create({
          data: {
            tenantId,
            packageId,
            quantity: packageData.quantity,
            used: 0,
            stripePaymentId: paymentIntentId,
            status: 'ACTIVE'
          }
        })

        console.log('Stamp credit created from payment_intent.succeeded:', credit.id)

        break
      }

      case 'checkout.session.expired': {
        const session = event.data.object as Stripe.Checkout.Session
        console.log('Checkout session expired:', session.id)
        break
      }

      default:
        console.log(`Unhandled event type: ${event.type}`)
    }

    return NextResponse.json({ received: true })
  } catch (error) {
    console.error('Error processing webhook:', error)
    return NextResponse.json(
      { error: 'Webhook processing failed' },
      { status: 500 }
    )
  }
}
