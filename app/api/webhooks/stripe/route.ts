import { NextRequest, NextResponse } from 'next/server'
import { handleStripeWebhook } from '@/lib/stripe/webhooks'

// POST /api/webhooks/stripe - Webhook de Stripe
export async function POST(request: NextRequest) {
  try {
    const body = await request.text()
    const signature = request.headers.get('stripe-signature')

    if (!signature) {
      return NextResponse.json(
        { error: 'No se proporcionó la firma de Stripe' },
        { status: 400 }
      )
    }

    await handleStripeWebhook(body, signature)

    return NextResponse.json({ received: true })
  } catch (error: any) {
    console.error('Error en webhook de Stripe:', error)
    return NextResponse.json(
      { error: error.message || 'Error al procesar webhook' },
      { status: 400 }
    )
  }
}

