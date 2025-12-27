import { NextRequest, NextResponse } from 'next/server'
import { getTenantFromRequest } from '@/lib/auth/session'
import { prisma } from '@/lib/prisma'
import Stripe from 'stripe'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2024-11-20.acacia'
})

/**
 * POST /api/billing/stamp-packages/[id]/purchase
 * Crear sesión de checkout de Stripe para comprar un paquete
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

    // Obtener o crear stripeCustomerId
    let stripeCustomerId = tenantWithOwner?.subscriptions[0]?.stripeCustomerId

    if (!stripeCustomerId && tenantWithOwner?.owner) {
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
    }

    const origin = request.headers.get('origin') || 'http://localhost:3000'

    // Crear sesión de checkout
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      customer: stripeCustomerId || undefined,
      customer_email: stripeCustomerId ? undefined : tenantWithOwner?.owner?.email,
      line_items: [
        {
          price: packageData.stripePriceId,
          quantity: 1
        }
      ],
      success_url: `${origin}/pos?stamp_purchase=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/pos?stamp_purchase=cancelled`,
      metadata: {
        tenantId: tenant.id,
        packageId: packageData.id,
        type: 'stamp_package'
      }
    })

    return NextResponse.json({
      sessionId: session.id,
      url: session.url
    })
  } catch (error: any) {
    console.error('Error creating checkout session:', error)
    return NextResponse.json(
      {
        error: 'Error al crear la sesión de pago',
        details: error.message
      },
      { status: 500 }
    )
  }
}
