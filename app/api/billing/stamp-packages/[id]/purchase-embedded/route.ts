import { NextRequest, NextResponse } from 'next/server'
import { getTenantFromRequest } from '@/lib/auth/session'
import { prisma } from '@/lib/prisma'
import { stripe } from '@/lib/stripe/client'

/**
 * POST /api/billing/stamp-packages/[id]/purchase-embedded
 * Crear PaymentIntent para compra embebida de paquete de timbres
 */
export async function POST(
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

    // Obtener el paquete
    const packageData = await prisma.stampPackage.findUnique({
      where: { id }
    })

    if (!packageData) {
      return NextResponse.json(
        { error: 'Paquete no encontrado' },
        { status: 404 }
      )
    }

    if (!packageData.isActive) {
      return NextResponse.json(
        { error: 'Este paquete no está disponible' },
        { status: 400 }
      )
    }

    if (!packageData.stripePriceId) {
      return NextResponse.json(
        { error: 'Este paquete no está configurado para pagos. Contacte al soporte.' },
        { status: 400 }
      )
    }

    // Obtener el tenant completo para el stripeCustomerId
    const tenantWithOwner = await prisma.tenant.findUnique({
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

    if (!tenantWithOwner?.owner) {
      return NextResponse.json(
        { error: 'No se encontró el propietario del tenant' },
        { status: 400 }
      )
    }

    // Obtener o crear stripeCustomerId
    let stripeCustomerId = tenantWithOwner.subscriptions[0]?.stripeCustomerId

    // Si no hay en suscripción, intentar del owner
    if (!stripeCustomerId && tenantWithOwner.owner.stripeCustomerId) {
      stripeCustomerId = tenantWithOwner.owner.stripeCustomerId
    }

    if (!stripeCustomerId) {
      // Crear customer en Stripe
      const customer = await stripe.customers.create({
        email: tenantWithOwner.owner.email,
        name: tenantWithOwner.owner.displayName,
        metadata: {
          tenantId: tenant.id,
          userId: tenantWithOwner.owner.id
        }
      })
      stripeCustomerId = customer.id

      // Guardar el stripeCustomerId en el owner para futuras referencias
      await prisma.user.update({
        where: { id: tenantWithOwner.owner.id },
        data: { stripeCustomerId: customer.id }
      })
    }

    // Obtener el precio desde Stripe para asegurar el monto correcto
    let amount: number
    try {
      const price = await stripe.prices.retrieve(packageData.stripePriceId)
      amount = price.unit_amount || 0
    } catch (error) {
      // Fallback: usar el precio de la BD (convertir a centavos)
      amount = Math.round(Number(packageData.price) * 100)
    }

    if (amount <= 0) {
      return NextResponse.json(
        { error: 'El precio del paquete no es válido' },
        { status: 400 }
      )
    }

    // Crear PaymentIntent
    const paymentIntent = await stripe.paymentIntents.create({
      amount,
      currency: 'mxn',
      customer: stripeCustomerId,
      metadata: {
        tenantId: tenant.id,
        packageId: packageData.id,
        type: 'stamp_package'
      },
      automatic_payment_methods: {
        enabled: true
      },
      setup_future_usage: 'off_session' // Guardar el método de pago para uso futuro
    })

    return NextResponse.json({
      clientSecret: paymentIntent.client_secret,
      paymentIntentId: paymentIntent.id,
      amount: amount / 100, // Convertir a pesos
      currency: 'mxn',
      packageId: packageData.id
    })
  } catch (error: any) {
    console.error('Error creating payment intent:', error)
    return NextResponse.json(
      {
        error: 'Error al crear la sesión de pago',
        details: error.message
      },
      { status: 500 }
    )
  }
}
