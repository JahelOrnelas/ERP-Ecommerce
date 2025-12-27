import { NextRequest, NextResponse } from 'next/server'
import { getTenantFromRequest } from '@/lib/auth/session'
import { prisma } from '@/lib/prisma'
import { stripe } from '@/lib/stripe/client'
import { listPaymentMethods } from '@/lib/stripe/payment-methods'

/**
 * GET /api/billing/stamp-packages/payment-methods
 * Obtener métodos de pago guardados del tenant para compra de timbres
 */
export async function GET(request: NextRequest) {
  try {
    const tenant = await getTenantFromRequest(request)

    if (!tenant) {
      return NextResponse.json(
        { error: 'No autorizado' },
        { status: 401 }
      )
    }

    // Obtener el tenant completo con suscripciones y owner para el stripeCustomerId
    const tenantWithSubscriptions = await prisma.tenant.findUnique({
      where: { id: tenant.id },
      include: {
        owner: true,
        subscriptions: {
          where: { status: 'ACTIVE' },
          orderBy: { createdAt: 'desc' },
          take: 1
        }
      }
    })

    if (!tenantWithSubscriptions?.owner) {
      return NextResponse.json({ paymentMethods: [] })
    }

    // Obtener stripeCustomerId de la suscripción activa
    let stripeCustomerId = tenantWithSubscriptions.subscriptions[0]?.stripeCustomerId

    // Si no hay suscripción activa, intentar obtenerlo del owner
    if (!stripeCustomerId) {
      stripeCustomerId = tenantWithSubscriptions.owner.stripeCustomerId || null
    }

    // Si aún no hay customerId, buscar en Stripe si existe un customer con el tenantId en metadata
    if (!stripeCustomerId) {
      try {
        const customers = await stripe.customers.list({
          limit: 100,
          email: tenantWithSubscriptions.owner.email
        })

        // Buscar customer que tenga el tenantId en metadata
        const customerWithTenant = customers.data.find(
          c => c.metadata?.tenantId === tenant.id
        )

        if (customerWithTenant) {
          stripeCustomerId = customerWithTenant.id
        }
      } catch (error) {
        console.error('Error buscando customer en Stripe:', error)
      }
    }

    // Si no hay customerId, retornar lista vacía
    if (!stripeCustomerId) {
      return NextResponse.json({ paymentMethods: [] })
    }

    // Obtener métodos de pago guardados
    const paymentMethods = await listPaymentMethods(stripeCustomerId)

    return NextResponse.json({
      paymentMethods: paymentMethods.data.map((pm) => ({
        id: pm.id,
        type: pm.type,
        card: pm.card
          ? {
            brand: pm.card.brand,
            last4: pm.card.last4,
            expMonth: pm.card.exp_month,
            expYear: pm.card.exp_year,
          }
          : null,
        created: pm.created,
      })),
    })
  } catch (error) {
    console.error('Error al listar métodos de pago guardados:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}
