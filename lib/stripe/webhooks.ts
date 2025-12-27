import { stripe, verifyWebhookSignature, getWebhookSecret } from './client'
import { syncSubscriptionFromStripe } from './subscriptions'
import { prisma } from '../prisma'

/**
 * Cancela un pago online que fue rechazado posteriormente
 * - Cancela el OnlinePayment
 * - Cancela la venta relacionada
 * - Cancela el pedido
 * - Revierte los apartados de productos
 */
async function cancelOnlinePaymentAndRevert(onlinePayment: any) {
  try {
    await prisma.$transaction(async (tx) => {
      // 1. Actualizar el estado del pago a FAILED
      await tx.onlinePayment.update({
        where: { id: onlinePayment.id },
        data: {
          paymentStatus: 'FAILED',
        },
      })

      // 2. Cancelar el OrderPayment si existe
      if (onlinePayment.orderPaymentId) {
        await tx.orderPayment.update({
          where: { id: onlinePayment.orderPaymentId },
          data: {
            status: 'FAILED',
          },
        })
      }

      // 3. Cancelar la venta si existe
      if (onlinePayment.order.saleId) {
        await tx.sale.update({
          where: { id: onlinePayment.order.saleId },
          data: {
            status: 'CANCELED',
          },
        })
      }

      // 4. Cancelar el pedido
      await tx.order.update({
        where: { id: onlinePayment.orderId },
        data: {
          status: 'CANCELLED',
        },
      })

      // 5. Revertir apartados de productos (solo para pedidos ONLINE)
      if (onlinePayment.order.source === 'ONLINE' && onlinePayment.order.branchId) {
        // Obtener la sucursal de stock (puede ser diferente a la sucursal del pedido)
        const catalog = await tx.onlineCatalog.findFirst({
          where: { tenantId: onlinePayment.tenantId },
          select: { stockBranchId: true },
        })

        const stockBranchId = catalog?.stockBranchId || onlinePayment.order.branchId

        // Revertir apartados para cada item del pedido
        for (const item of onlinePayment.order.orderItems) {
          const productStock = await tx.productStock.findUnique({
            where: {
              tenantId_productId_branchId: {
                tenantId: onlinePayment.tenantId,
                productId: item.productId,
                branchId: stockBranchId,
              },
            },
          })

          if (productStock) {
            // Decrementar el apartado (revertir el incremento)
            await tx.productStock.update({
              where: { id: productStock.id },
              data: {
                apartado: {
                  decrement: item.qty,
                },
              },
            })
          }
        }
      }

      console.log(
        `[WEBHOOK] Pago ${onlinePayment.id} cancelado exitosamente. Pedido ${onlinePayment.order.orderNumber} cancelado y apartados revertidos.`
      )
    })
  } catch (error) {
    console.error('[WEBHOOK] Error cancelando pago y revirtiendo cambios:', error)
    throw error
  }
}

export async function handleStripeWebhook(
  payload: string | Buffer,
  signature: string
) {
  const secret = getWebhookSecret()
  const event = verifyWebhookSignature(payload, signature, secret)

  try {
    switch (event.type) {
      case 'customer.subscription.created':
      case 'customer.subscription.updated': {
        const subscription = event.data.object as any
        const tenantId = subscription.metadata?.tenantId

        if (!tenantId) {
          console.error('No tenantId in subscription metadata', subscription.id)
          break
        }

        await syncSubscriptionFromStripe(subscription, tenantId)
        break
      }

      case 'customer.subscription.deleted': {
        const subscription = event.data.object as any
        const dbSubscription = await prisma.subscription.findFirst({
          where: { stripeSubscriptionId: subscription.id },
        })

        if (dbSubscription) {
          await prisma.subscription.update({
            where: { id: dbSubscription.id },
            data: {
              status: 'CANCELED',
              endDate: new Date(subscription.canceled_at * 1000),
              cancelAtPeriodEnd: false,
            },
          })
        }
        break
      }

      case 'invoice.payment_succeeded': {
        const invoice = event.data.object as any
        const subscriptionId = invoice.subscription

        if (subscriptionId) {
          const subscription = await stripe.subscriptions.retrieve(subscriptionId as string)
          const tenantId = subscription.metadata?.tenantId

          if (tenantId) {
            // Sincronizar la suscripción primero
            await syncSubscriptionFromStripe(subscription, tenantId)

            // Buscar la suscripción en BD
            const dbSubscription = await prisma.subscription.findFirst({
              where: { stripeSubscriptionId: subscriptionId as string },
            })

            if (dbSubscription) {
              // Verificar si ya existe un pago para esta factura (evitar duplicados)
              const existingPayment = invoice.id
                ? await prisma.subscriptionPayment.findUnique({
                    where: { stripeInvoiceId: invoice.id },
                  })
                : null

              if (!existingPayment) {
                // Obtener los últimos 4 dígitos del método de pago
                let paymentMethodLast4: string | null = null
                try {
                  if (invoice.payment_intent) {
                    const paymentIntent = await stripe.paymentIntents.retrieve(
                      invoice.payment_intent as string
                    )
                    paymentMethodLast4 = paymentIntent.payment_method
                      ? (await stripe.paymentMethods.retrieve(
                          paymentIntent.payment_method as string
                        ))?.card?.last4 || null
                      : null
                  }
                } catch (error) {
                  console.error('Error obteniendo método de pago del invoice:', error)
                }

                // Si no se pudo obtener del payment intent, intentar del customer
                if (!paymentMethodLast4 && subscription.default_payment_method) {
                  try {
                    const paymentMethod = await stripe.paymentMethods.retrieve(
                      subscription.default_payment_method as string
                    )
                    paymentMethodLast4 = paymentMethod.card?.last4 || null
                  } catch (error) {
                    console.error('Error obteniendo método de pago de la suscripción:', error)
                  }
                }

                // Crear registro de pago recurrente
                await prisma.subscriptionPayment.create({
                  data: {
                    tenantId,
                    subscriptionId: dbSubscription.id,
                    stripeInvoiceId: invoice.id,
                    stripePaymentIntentId: invoice.payment_intent || null,
                    amount: (invoice.amount_paid || invoice.amount_due || 0) / 100, // Stripe usa centavos
                    currency: invoice.currency || 'mxn',
                    status: 'SUCCEEDED',
                    paymentMethodLast4,
                    periodStart: invoice.period_start
                      ? new Date(invoice.period_start * 1000)
                      : subscription.current_period_start
                      ? new Date(subscription.current_period_start * 1000)
                      : new Date(),
                    periodEnd: invoice.period_end
                      ? new Date(invoice.period_end * 1000)
                      : subscription.current_period_end
                      ? new Date(subscription.current_period_end * 1000)
                      : new Date(),
                    paidAt: invoice.status_transitions?.paid_at
                      ? new Date(invoice.status_transitions.paid_at * 1000)
                      : new Date(),
                  },
                })

                console.log(
                  `[WEBHOOK] Registrado pago recurrente para tenant ${tenantId}, invoice ${invoice.id}, monto: ${(invoice.amount_paid || invoice.amount_due || 0) / 100}`
                )
              }
            }
          }
        }
        break
      }

      case 'invoice.payment_failed': {
        const invoice = event.data.object as any
        const subscriptionId = invoice.subscription

        if (subscriptionId) {
          const subscription = await stripe.subscriptions.retrieve(subscriptionId as string)
          const tenantId = subscription.metadata?.tenantId

          if (tenantId) {
            await syncSubscriptionFromStripe(subscription, tenantId)
            // Aquí se podría agregar lógica para notificar al usuario
          }
        }
        break
      }

      case 'payment_method.attached': {
        // El método de pago fue adjuntado a un cliente
        // No necesitamos hacer nada en BD ya que Stripe maneja esto
        break
      }

      case 'payment_method.detached': {
        // El método de pago fue desvinculado
        // No necesitamos hacer nada en BD ya que Stripe maneja esto
        break
      }

      case 'payment_intent.payment_failed': {
        // Manejar rechazo posterior al pago (caso raro pero posible)
        const paymentIntent = event.data.object as any
        const paymentIntentId = paymentIntent.id

        // Buscar el pago en la BD
        const onlinePayment = await prisma.onlinePayment.findUnique({
          where: { stripePaymentIntentId: paymentIntentId },
          include: {
            order: {
              include: {
                orderItems: true,
              },
            },
          },
        })

        // Solo procesar si el pago estaba en estado SUCCEEDED (fue confirmado previamente)
        if (onlinePayment && onlinePayment.paymentStatus === 'SUCCEEDED') {
          console.log(
            `[WEBHOOK] Pago rechazado posteriormente: ${paymentIntentId}, cancelando pedido, venta y revirtiendo apartados`
          )

          // Cancelar el pago, venta y pedido, y revertir apartados
          await cancelOnlinePaymentAndRevert(onlinePayment)
        }
        break
      }

      default:
        console.log(`Unhandled event type: ${event.type}`)
    }

    return { received: true }
  } catch (error) {
    console.error('Error handling webhook:', error)
    throw error
  }
}

