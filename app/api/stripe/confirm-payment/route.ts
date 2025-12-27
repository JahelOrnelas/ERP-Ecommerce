import { NextRequest, NextResponse } from 'next/server'
import { getSessionFromRequest } from '@/lib/auth/session'
import { stripe } from '@/lib/stripe/client'
import { syncSubscriptionFromStripe } from '@/lib/stripe/subscriptions'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'

const confirmPaymentSchema = z.object({
  subscriptionId: z.string(),
})

// POST /api/stripe/confirm-payment - Confirmar pago y sincronizar suscripción
export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request)
    
    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    // Obtener el tenantId según el scope
    let tenantId: string | null = null

    if (session.scope === 'PLATFORM') {
      // Para usuarios PLATFORM, obtener el tenant del owner
      if (!session.userId) {
        return NextResponse.json(
          { error: 'No se encontró el usuario' },
          { status: 400 }
        )
      }

      const tenant = await prisma.tenant.findFirst({
        where: { ownerUserId: session.userId },
        select: { id: true },
      })

      tenantId = tenant?.id || null
    } else if (session.scope === 'TENANT') {
      // Para usuarios TENANT, obtener el tenant del tenantUser
      if (!session.tenantUser) {
        return NextResponse.json(
          { error: 'No se encontró el usuario tenant' },
          { status: 400 }
        )
      }

      tenantId = session.tenantUser.tenantId
    } else {
      return NextResponse.json(
        { error: 'Tipo de sesión no válido' },
        { status: 403 }
      )
    }

    if (!tenantId) {
      return NextResponse.json(
        { error: 'No se encontró el tenant' },
        { status: 400 }
      )
    }

    // Validar datos
    const body = await request.json()
    const { subscriptionId } = confirmPaymentSchema.parse(body)

    // Obtener la suscripción de Stripe
    const subscription = await stripe.subscriptions.retrieve(subscriptionId, {
      expand: ['latest_invoice.payment_intent'],
    })

    // Verificar que la suscripción pertenece al tenant
    if (subscription.metadata?.tenantId !== tenantId) {
      return NextResponse.json(
        { error: 'La suscripción no pertenece a este tenant' },
        { status: 403 }
      )
    }

    const invoice = subscription.latest_invoice as any
    const paymentIntent = invoice?.payment_intent
    const paymentMethod = paymentIntent?.payment_method

    // Determinar si estamos en modo desarrollo
    const isDevelopment = process.env.NODE_ENV === 'development'
    
    // Verificar si es un método de pago de prueba
    let isTestPaymentMethod = false
    if (paymentMethod) {
      try {
        const pm = await stripe.paymentMethods.retrieve(paymentMethod)
        // Los métodos de prueba de Stripe tienen IDs que comienzan con pm_
        isTestPaymentMethod = pm.id.startsWith('pm_') && !pm.livemode
      } catch (error) {
        console.error('Error al verificar método de pago:', error)
      }
    }

    // MODO DESARROLLO con tarjeta de prueba: emular webhook
    if (isDevelopment && isTestPaymentMethod) {
      console.log('🧪 Modo desarrollo detectado - Emulando webhook para suscripción:', subscriptionId)
      
      // Sincronizar suscripción directamente
      await syncSubscriptionFromStripe(subscription, tenantId)
      
      // Actualizar el estado del trial del tenant
      await prisma.tenant.update({
        where: { id: tenantId },
        data: {
          isInTrial: false,
        },
      })

      return NextResponse.json({
        success: true,
        mode: 'development',
        status: subscription.status,
        message: 'Suscripción confirmada y sincronizada (modo desarrollo)',
      })
    }

    // MODO PRODUCCIÓN: verificar estado y esperar webhook
    const isActive = subscription.status === 'active' || subscription.status === 'trialing'
    
    if (isActive) {
      // Ya está activa, sincronizar inmediatamente
      await syncSubscriptionFromStripe(subscription, tenantId)
      
      await prisma.tenant.update({
        where: { id: tenantId },
        data: {
          isInTrial: false,
        },
      })

      return NextResponse.json({
        success: true,
        mode: 'production',
        status: subscription.status,
        message: 'Suscripción confirmada',
      })
    }

    // Si no está activa, retornar estado pendiente
    return NextResponse.json({
      success: false,
      mode: 'production',
      status: subscription.status,
      message: 'Esperando confirmación del pago',
      pending: true,
    })
  } catch (error: any) {
    console.error('Error al confirmar pago:', error)
    
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Datos inválidos', details: error.errors },
        { status: 400 }
      )
    }
    
    return NextResponse.json(
      { error: error.message || 'Error interno del servidor' },
      { status: 500 }
    )
  }
}

