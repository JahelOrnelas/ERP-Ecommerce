import { stripe } from './client'
import { prisma } from '../prisma'
import { SubscriptionStatus } from '@prisma/client'

export interface CreateSubscriptionParams {
  customerId: string
  priceId: string
  tenantId: string
  planId: string
  metadata?: Record<string, string>
}

export async function createStripeSubscription(params: CreateSubscriptionParams) {
  const { customerId, priceId, tenantId, planId, metadata } = params

  // Crear suscripción en Stripe
  const subscription = await stripe.subscriptions.create({
    customer: customerId,
    items: [{ price: priceId }],
    metadata: {
      tenantId,
      planId,
      ...metadata,
    },
    expand: ['latest_invoice.payment_intent'],
  })

  return subscription
}

export async function getStripeSubscription(subscriptionId: string) {
  return await stripe.subscriptions.retrieve(subscriptionId, {
    expand: ['latest_invoice', 'customer', 'items.data.price.product'],
  })
}

export async function cancelStripeSubscription(
  subscriptionId: string,
  cancelAtPeriodEnd: boolean = false
) {
  if (cancelAtPeriodEnd) {
    return await stripe.subscriptions.update(subscriptionId, {
      cancel_at_period_end: true,
    })
  } else {
    return await stripe.subscriptions.cancel(subscriptionId)
  }
}

export async function resumeStripeSubscription(subscriptionId: string) {
  return await stripe.subscriptions.update(subscriptionId, {
    cancel_at_period_end: false,
  })
}

export async function updateSubscriptionPaymentMethod(
  subscriptionId: string,
  paymentMethodId: string
) {
  const subscription = await stripe.subscriptions.retrieve(subscriptionId)
  const customerId = subscription.customer as string

  // Verificar si el método de pago ya está adjunto al customer
  try {
    const paymentMethod = await stripe.paymentMethods.retrieve(paymentMethodId)
    
    // Si el método no está adjunto a ningún customer, adjuntarlo
    if (!paymentMethod.customer) {
      await stripe.paymentMethods.attach(paymentMethodId, {
        customer: customerId,
      })
    } else if (paymentMethod.customer !== customerId) {
      // Si está adjunto a otro customer, lanzar error
      throw new Error('El método de pago pertenece a otro cliente')
    }
  } catch (error: any) {
    // Si el método no existe, lanzar error
    if (error.code === 'resource_missing') {
      throw new Error('Método de pago no encontrado')
    }
    
    // Si el error es que ya está adjunto, continuar
    if (error.code !== 'resource_already_exists' && error.message !== 'El método de pago pertenece a otro cliente') {
      throw error
    }
  }

  // Actualizar la suscripción con el nuevo método de pago
  return await stripe.subscriptions.update(subscriptionId, {
    default_payment_method: paymentMethodId,
  })
}

/**
 * Cambia el plan de una suscripción existente en Stripe.
 * IMPORTANTE: Esta función ACTUALIZA la suscripción existente, NO crea una nueva.
 * Usa subscriptions.update() que modifica los items de la suscripción actual,
 * por lo que el usuario mantiene UNA SOLA suscripción activa.
 * 
 * @param subscriptionId - ID de la suscripción en Stripe (sub_xxx)
 * @param newPriceId - ID del nuevo precio en Stripe (price_xxx)
 * @returns La suscripción actualizada de Stripe
 */
export async function changeSubscriptionPlan(
  subscriptionId: string,
  newPriceId: string
) {
  // Recuperar la suscripción existente
  const subscription = await stripe.subscriptions.retrieve(subscriptionId)

  // Verificar que la suscripción tiene items
  if (!subscription.items.data || subscription.items.data.length === 0) {
    throw new Error('La suscripción no tiene items asociados')
  }

  // Obtener el ID del primer item (normalmente solo hay uno)
  const existingItemId = subscription.items.data[0].id

  // ACTUALIZAR la suscripción existente (NO crear una nueva)
  // Esto modifica el precio del item existente, manteniendo la misma suscripción
  return await stripe.subscriptions.update(subscriptionId, {
    items: [
      {
        id: existingItemId, // Usar el ID del item existente para actualizarlo
        price: newPriceId,  // Cambiar solo el precio
      },
    ],
    proration_behavior: 'create_prorations', // Crear proraciones automáticas
  })
}

export async function syncSubscriptionFromStripe(
  stripeSubscription: any,
  tenantId: string
) {
  const statusMap: Record<string, SubscriptionStatus> = {
    active: 'ACTIVE',
    past_due: 'PAST_DUE',
    canceled: 'CANCELED',
    unpaid: 'CANCELED',
    incomplete: 'CANCELED',
    incomplete_expired: 'CANCELED',
    trialing: 'ACTIVE',
    paused: 'CANCELED',
  }

  const status = statusMap[stripeSubscription.status] || 'CANCELED'

  // Obtener los últimos 4 dígitos del método de pago
  let paymentMethodLast4: string | null = null
  try {
    if (stripeSubscription.default_payment_method) {
      const paymentMethod = await stripe.paymentMethods.retrieve(
        stripeSubscription.default_payment_method
      )
      paymentMethodLast4 = paymentMethod.card?.last4 || null
    } else if (stripeSubscription.default_source) {
      const source = await stripe.sources.retrieve(stripeSubscription.default_source)
      paymentMethodLast4 = source.card?.last4 || null
    }
  } catch (error) {
    console.error('Error obteniendo método de pago:', error)
    // No fallar si no podemos obtener los últimos 4 dígitos
  }

  // Buscar la suscripción en BD por stripeSubscriptionId
  const existingSubscription = await prisma.subscription.findFirst({
    where: { stripeSubscriptionId: stripeSubscription.id },
  })

  // Si la suscripción se activa exitosamente, desactivar el trial
  const isActivating = status === 'ACTIVE' &&
    (!existingSubscription || existingSubscription.status !== 'ACTIVE')

  if (isActivating) {
    await prisma.tenant.update({
      where: { id: tenantId },
      data: {
        isInTrial: false,
      },
    })
  }

  if (existingSubscription) {
    // Actualizar suscripción existente
    return await prisma.subscription.update({
      where: { id: existingSubscription.id },
      data: {
        status,
        currentPeriodStart: new Date(stripeSubscription.current_period_start * 1000),
        currentPeriodEnd: new Date(stripeSubscription.current_period_end * 1000),
        cancelAtPeriodEnd: stripeSubscription.cancel_at_period_end || false,
        endDate: stripeSubscription.canceled_at
          ? new Date(stripeSubscription.canceled_at * 1000)
          : new Date(stripeSubscription.current_period_end * 1000),
        ...(paymentMethodLast4 && { paymentMethodLast4 }),
      },
    })
  } else {
    // Crear nueva suscripción si no existe
    // Necesitamos obtener el planId desde los metadatos o desde el price
    const priceId = stripeSubscription.items.data[0]?.price?.id
    const plan = await prisma.plan.findFirst({
      where: { stripePriceId: priceId },
    })

    if (!plan) {
      throw new Error(`Plan not found for priceId: ${priceId}`)
    }

    return await prisma.subscription.create({
      data: {
        tenantId,
        planId: plan.id,
        status,
        stripeSubscriptionId: stripeSubscription.id,
        stripeCustomerId: stripeSubscription.customer as string,
        paymentMethodLast4,
        startDate: new Date(stripeSubscription.created * 1000),
        endDate: stripeSubscription.canceled_at
          ? new Date(stripeSubscription.canceled_at * 1000)
          : new Date(stripeSubscription.current_period_end * 1000),
        currentPeriodStart: new Date(stripeSubscription.current_period_start * 1000),
        currentPeriodEnd: new Date(stripeSubscription.current_period_end * 1000),
        cancelAtPeriodEnd: stripeSubscription.cancel_at_period_end || false,
      },
    })
  }
}

