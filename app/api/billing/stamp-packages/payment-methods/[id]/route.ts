import { NextRequest, NextResponse } from 'next/server'
import { getTenantFromRequest } from '@/lib/auth/session'
import { prisma } from '@/lib/prisma'
import { stripe } from '@/lib/stripe/client'
import { detachPaymentMethod, getPaymentMethod } from '@/lib/stripe/payment-methods'

/**
 * DELETE /api/billing/stamp-packages/payment-methods/[id]
 * Eliminar método de pago guardado del tenant
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const tenant = await getTenantFromRequest(request)

    if (!tenant) {
      return NextResponse.json(
        { error: 'No autorizado' },
        { status: 401 }
      )
    }

    const { id } = await params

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
      return NextResponse.json(
        { error: 'No se encontró el propietario del tenant' },
        { status: 404 }
      )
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

    if (!stripeCustomerId) {
      return NextResponse.json(
        { error: 'El tenant no tiene un cliente de Stripe asociado' },
        { status: 400 }
      )
    }

    // Verificar que el método de pago pertenece al cliente
    const paymentMethod = await getPaymentMethod(id)
    if (paymentMethod.customer !== stripeCustomerId) {
      return NextResponse.json(
        { error: 'El método de pago no pertenece al tenant' },
        { status: 403 }
      )
    }

    // Desvincular método de pago
    await detachPaymentMethod(id)

    return NextResponse.json({
      message: 'Método de pago eliminado exitosamente',
    })
  } catch (error) {
    console.error('Error al eliminar método de pago:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}
