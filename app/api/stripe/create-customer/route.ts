import { NextRequest, NextResponse } from 'next/server'
import { getSessionFromRequest } from '@/lib/auth/session'
import { stripe } from '@/lib/stripe/client'
import { prisma } from '@/lib/prisma'

// POST /api/stripe/create-customer - Crear customer en Stripe para el usuario owner
export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request)
    
    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    // Obtener el userId según el scope
    let userId: string | null = null

    if (session.scope === 'PLATFORM') {
      userId = session.user?.id || null
    } else if (session.scope === 'TENANT') {
      // Para usuarios TENANT, obtener el owner del tenant
      if (!session.tenantUser) {
        return NextResponse.json(
          { error: 'No se encontró el usuario tenant' },
          { status: 400 }
        )
      }

      const tenant = await prisma.tenant.findUnique({
        where: { id: session.tenantUser.tenantId },
        select: { ownerUserId: true },
      })

      if (!tenant || !tenant.ownerUserId) {
        return NextResponse.json(
          { error: 'No se encontró el propietario del tenant' },
          { status: 400 }
        )
      }

      userId = tenant.ownerUserId
    } else {
      return NextResponse.json(
        { error: 'Tipo de sesión no válido' },
        { status: 403 }
      )
    }

    if (!userId) {
      return NextResponse.json(
        { error: 'No se encontró el usuario' },
        { status: 400 }
      )
    }

    // Verificar si el usuario ya tiene un stripeCustomerId
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        displayName: true,
        stripeCustomerId: true,
      },
    })

    if (!user) {
      return NextResponse.json(
        { error: 'Usuario no encontrado' },
        { status: 404 }
      )
    }

    // Si ya tiene customerId, retornarlo
    if (user.stripeCustomerId) {
      return NextResponse.json({
        customerId: user.stripeCustomerId,
        alreadyExists: true,
      })
    }

    // Crear customer en Stripe
    const customer = await stripe.customers.create({
      email: user.email,
      name: user.displayName,
      metadata: {
        userId: user.id,
      },
    })

    // Actualizar el usuario con el stripeCustomerId
    await prisma.user.update({
      where: { id: user.id },
      data: {
        stripeCustomerId: customer.id,
      },
    })

    return NextResponse.json({
      customerId: customer.id,
      alreadyExists: false,
    })
  } catch (error: any) {
    console.error('Error al crear customer en Stripe:', error)
    return NextResponse.json(
      { error: error.message || 'Error interno del servidor' },
      { status: 500 }
    )
  }
}

