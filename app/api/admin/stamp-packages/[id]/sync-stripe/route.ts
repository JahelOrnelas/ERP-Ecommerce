import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSessionFromRequest } from '@/lib/auth/session'
import Stripe from 'stripe'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2024-11-20.acacia'
})

/**
 * POST /api/admin/stamp-packages/[id]/sync-stripe
 * Sincronizar paquete con Stripe (crear producto y precio)
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionFromRequest(request)

    if (!session) {
      return NextResponse.json(
        { error: 'No autorizado' },
        { status: 401 }
      )
    }

    if (session.scope !== 'PLATFORM' || !session.user?.isSuperAdmin) {
      return NextResponse.json(
        { error: 'No autorizado' },
        { status: 403 }
      )
    }

    const { id } = await params

    // Verificar que el paquete existe
    const packageData = await prisma.stampPackage.findUnique({
      where: { id }
    })

    if (!packageData) {
      return NextResponse.json(
        { error: 'Paquete no encontrado' },
        { status: 404 }
      )
    }

    // Si ya tiene stripePriceId, verificar si aún existe en Stripe
    if (packageData.stripePriceId) {
      try {
        const existingPrice = await stripe.prices.retrieve(packageData.stripePriceId)
        if (existingPrice) {
          return NextResponse.json({
            package: packageData,
            message: 'El paquete ya está sincronizado con Stripe',
            stripePriceId: packageData.stripePriceId
          })
        }
      } catch (error: any) {
        // Si el precio no existe en Stripe, continuar para crear uno nuevo
        console.log('Price not found in Stripe, creating new one...')
      }
    }

    // Crear producto en Stripe
    const product = await stripe.products.create({
      name: packageData.name,
      description: `Paquete de ${packageData.quantity} timbres de facturación electrónica`,
      metadata: {
        packageId: packageData.id,
        type: 'stamp_package'
      }
    })

    // Crear precio one-time en Stripe
    const price = await stripe.prices.create({
      product: product.id,
      currency: 'mxn',
      unit_amount: Math.round(Number(packageData.price) * 100), // Convertir a centavos
      metadata: {
        packageId: packageData.id
      }
    })

    // Actualizar el paquete con el stripePriceId
    const updatedPackage = await prisma.stampPackage.update({
      where: { id },
      data: {
        stripePriceId: price.id
      }
    })

    return NextResponse.json({
      package: updatedPackage,
      message: 'Paquete sincronizado con Stripe exitosamente',
      stripeProductId: product.id,
      stripePriceId: price.id
    })
  } catch (error: any) {
    console.error('Error syncing package with Stripe:', error)
    return NextResponse.json(
      {
        error: 'Error al sincronizar con Stripe',
        details: error.message
      },
      { status: 500 }
    )
  }
}
