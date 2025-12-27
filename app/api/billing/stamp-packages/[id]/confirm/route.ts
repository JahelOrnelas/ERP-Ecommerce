import { NextRequest, NextResponse } from 'next/server'
import { getTenantFromRequest } from '@/lib/auth/session'
import { prisma } from '@/lib/prisma'
import { stripe } from '@/lib/stripe/client'
import { attachPaymentMethod } from '@/lib/stripe/payment-methods'
import { z } from 'zod'

const confirmSchema = z.object({
  paymentIntentId: z.string()
})

/**
 * POST /api/billing/stamp-packages/[id]/confirm
 * Confirmar pago y crear crédito de timbres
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

    const { id: packageId } = await params
    const body = await request.json()
    const { paymentIntentId } = confirmSchema.parse(body)

    // Verificar que el paquete existe y pertenece al tenant
    const packageData = await prisma.stampPackage.findUnique({
      where: { id: packageId }
    })

    if (!packageData) {
      return NextResponse.json(
        { error: 'Paquete no encontrado' },
        { status: 404 }
      )
    }

    // Obtener el PaymentIntent de Stripe
    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId)

    // Verificar que el PaymentIntent pertenece al tenant
    if (paymentIntent.metadata?.tenantId !== tenant.id) {
      return NextResponse.json(
        { error: 'El pago no pertenece a este tenant' },
        { status: 403 }
      )
    }

    // Verificar que el PaymentIntent es para este paquete
    if (paymentIntent.metadata?.packageId !== packageId) {
      return NextResponse.json(
        { error: 'El pago no corresponde a este paquete' },
        { status: 400 }
      )
    }

    // Verificar que el pago fue exitoso
    if (paymentIntent.status !== 'succeeded') {
      return NextResponse.json(
        {
          error: 'El pago no ha sido completado',
          status: paymentIntent.status
        },
        { status: 400 }
      )
    }

    // Verificar si ya existe un crédito con este paymentIntent (idempotencia)
    const existingCredit = await prisma.stampCredit.findUnique({
      where: { stripePaymentId: paymentIntentId }
    })

    if (existingCredit) {
      return NextResponse.json({
        success: true,
        creditId: existingCredit.id,
        message: 'El crédito ya fue creado anteriormente',
        duplicate: true
      })
    }

    // Adjuntar el PaymentMethod al customer si existe y no está adjunto
    const paymentMethodId = paymentIntent.payment_method
    if (paymentMethodId && typeof paymentMethodId === 'string' && paymentIntent.customer) {
      try {
        const paymentMethod = await stripe.paymentMethods.retrieve(paymentMethodId)

        // Si el método no está adjunto a ningún customer, adjuntarlo
        if (!paymentMethod.customer) {
          await attachPaymentMethod(paymentMethodId, paymentIntent.customer as string)
        } else if (paymentMethod.customer !== paymentIntent.customer) {
          // Si está adjunto a otro customer, no hacer nada (evitar errores)
        }
      } catch (error: any) {
        // Si hay error al adjuntar, solo loguearlo pero no fallar el proceso
        console.error('Error al adjuntar PaymentMethod al customer:', error)
      }
    }

    // Crear el crédito de timbres
    const credit = await prisma.stampCredit.create({
      data: {
        tenantId: tenant.id,
        packageId: packageData.id,
        quantity: packageData.quantity,
        used: 0,
        stripePaymentId: paymentIntentId,
        status: 'ACTIVE'
      }
    })

    return NextResponse.json({
      success: true,
      creditId: credit.id,
      quantity: credit.quantity,
      message: 'Crédito de timbres creado exitosamente'
    })
  } catch (error: any) {
    console.error('Error confirming payment:', error)

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Datos inválidos', details: error.errors },
        { status: 400 }
      )
    }

    return NextResponse.json(
      {
        error: 'Error al confirmar el pago',
        details: error.message
      },
      { status: 500 }
    )
  }
}
