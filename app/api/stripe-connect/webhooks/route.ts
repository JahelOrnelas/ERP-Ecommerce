import { NextRequest, NextResponse } from 'next/server'
import { stripe } from '@/lib/stripe/client'
import { handleConnectWebhook } from '@/lib/stripe/connect'

/**
 * POST /api/stripe-connect/webhooks
 * Maneja webhooks de Stripe Connect
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.text()
    const signature = req.headers.get('stripe-signature')
    
    if (!signature) {
      return NextResponse.json(
        { error: 'No se encontró la firma del webhook' },
        { status: 400 }
      )
    }
    
    const webhookSecret = process.env.STRIPE_CONNECT_WEBHOOK_SECRET
    
    if (!webhookSecret) {
      console.error('STRIPE_CONNECT_WEBHOOK_SECRET no configurado')
      return NextResponse.json(
        { error: 'Webhook secret no configurado' },
        { status: 500 }
      )
    }
    
    let event
    
    try {
      event = stripe.webhooks.constructEvent(body, signature, webhookSecret)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error de firma'
      console.error('Error verificando firma de webhook:', message)
      return NextResponse.json(
        { error: `Firma inválida: ${message}` },
        { status: 400 }
      )
    }
    
    // Procesar el evento
    await handleConnectWebhook(event)
    
    return NextResponse.json({ received: true })
  } catch (error) {
    console.error('Error procesando webhook de Connect:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}

// Deshabilitar el parsing automático del body para poder verificar la firma
export const config = {
  api: {
    bodyParser: false,
  },
}

