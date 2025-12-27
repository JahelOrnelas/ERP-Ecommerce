import { stripe } from './client'
import { prisma } from '@/lib/prisma'
import type { ConnectAccountStatus } from '@prisma/client'
import Stripe from 'stripe'

// =============================================================================
// CONSTANTS
// =============================================================================

export const STRIPE_FEE_PERCENT = 0.036 // 3.6%
export const STRIPE_FEE_FIXED = 3.00 // $3 MXN

export const DEFAULT_PLATFORM_FEE_PERCENT = 1.5 // 1.5%
export const DEFAULT_RETENTION_DAYS = 7 // Días antes de dispersar

// Claves de configuración de plataforma
export const PLATFORM_CONFIG_KEYS = {
  PLATFORM_FEE_PERCENT: 'PLATFORM_FEE_PERCENT',
  RETENTION_DAYS: 'RETENTION_DAYS',
} as const

// =============================================================================
// PLATFORM CONFIG HELPERS
// =============================================================================

export async function getPlatformConfig(key: string): Promise<string | null> {
  const config = await prisma.platformConfig.findUnique({
    where: { key },
  })
  return config?.value ?? null
}

export async function setPlatformConfig(
  key: string,
  value: string,
  description?: string
): Promise<void> {
  await prisma.platformConfig.upsert({
    where: { key },
    create: { key, value, description },
    update: { value, description },
  })
}

export async function getPlatformFeePercent(): Promise<number> {
  const value = await getPlatformConfig(PLATFORM_CONFIG_KEYS.PLATFORM_FEE_PERCENT)
  return value ? parseFloat(value) : DEFAULT_PLATFORM_FEE_PERCENT
}

export async function getRetentionDays(): Promise<number> {
  const value = await getPlatformConfig(PLATFORM_CONFIG_KEYS.RETENTION_DAYS)
  return value ? parseInt(value, 10) : DEFAULT_RETENTION_DAYS
}

// =============================================================================
// FEE CALCULATION
// =============================================================================

export interface FeeCalculation {
  productTotal: number // Total de productos (subtotal + IVA)
  stripeFee: number // Fee de Stripe
  platformFee: number // Comisión de plataforma
  totalFees: number // Total de comisiones
  amountToCharge: number // Lo que paga el cliente
  amountToTransfer: number // Lo que recibe el tenant
}

export async function calculateFees(productTotal: number): Promise<FeeCalculation> {
  const platformFeePercent = await getPlatformFeePercent()
  
  const stripeFee = (productTotal * STRIPE_FEE_PERCENT) + STRIPE_FEE_FIXED
  const platformFee = productTotal * (platformFeePercent / 100)
  const totalFees = stripeFee + platformFee
  
  return {
    productTotal,
    stripeFee: Math.round(stripeFee * 100) / 100,
    platformFee: Math.round(platformFee * 100) / 100,
    totalFees: Math.round(totalFees * 100) / 100,
    amountToCharge: Math.round((productTotal + totalFees) * 100) / 100,
    amountToTransfer: productTotal,
  }
}

// =============================================================================
// CONNECT ACCOUNT MANAGEMENT
// =============================================================================

export interface CreateConnectAccountResult {
  accountId: string
  onboardingUrl: string
}

/**
 * Crea una cuenta Express de Stripe Connect para un tenant
 */
export async function createConnectAccount(
  tenantId: string,
  email: string,
  businessName?: string
): Promise<CreateConnectAccountResult> {
  // Verificar si ya existe una cuenta
  const existing = await prisma.stripeConnectAccount.findUnique({
    where: { tenantId },
  })
  
  if (existing) {
    throw new Error('Este tenant ya tiene una cuenta Connect configurada')
  }
  
  // Crear cuenta Express en Stripe
  const account = await stripe.accounts.create({
    type: 'express',
    country: 'MX',
    email,
    capabilities: {
      card_payments: { requested: true },
      transfers: { requested: true },
    },
    business_type: 'company',
    business_profile: {
      name: businessName,
      mcc: '5999', // Miscellaneous Retail
    },
    settings: {
      payouts: {
        schedule: {
          interval: 'manual', // Nosotros controlamos las dispersiones
        },
      },
    },
  })
  
  // Guardar en base de datos
  await prisma.stripeConnectAccount.create({
    data: {
      tenantId,
      stripeAccountId: account.id,
      accountStatus: 'ONBOARDING',
    },
  })
  
  // Generar link de onboarding
  const onboardingUrl = await generateOnboardingLink(account.id)
  
  return {
    accountId: account.id,
    onboardingUrl,
  }
}

/**
 * Genera un link de onboarding para completar la configuración
 */
export async function generateOnboardingLink(
  stripeAccountId: string,
  refreshUrl?: string,
  returnUrl?: string
): Promise<string> {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
  
  const accountLink = await stripe.accountLinks.create({
    account: stripeAccountId,
    refresh_url: refreshUrl || `${baseUrl}/pos?connect_refresh=true`,
    return_url: returnUrl || `${baseUrl}/pos?connect_success=true`,
    type: 'account_onboarding',
  })
  
  return accountLink.url
}

/**
 * Obtiene el estado actual de una cuenta Connect
 */
export async function getConnectAccountStatus(tenantId: string) {
  const connectAccount = await prisma.stripeConnectAccount.findUnique({
    where: { tenantId },
  })
  
  if (!connectAccount) {
    return null
  }
  
  // Obtener información actualizada de Stripe
  const stripeAccount = await stripe.accounts.retrieve(connectAccount.stripeAccountId)
  
  // Determinar el estado
  let accountStatus: ConnectAccountStatus = 'PENDING'
  
  if (stripeAccount.details_submitted && stripeAccount.charges_enabled && stripeAccount.payouts_enabled) {
    accountStatus = 'ACTIVE'
  } else if (stripeAccount.details_submitted) {
    accountStatus = 'RESTRICTED'
  } else if (stripeAccount.requirements?.currently_due?.length === 0) {
    accountStatus = 'ONBOARDING'
  }
  
  // Actualizar en base de datos si cambió
  if (
    connectAccount.accountStatus !== accountStatus ||
    connectAccount.chargesEnabled !== stripeAccount.charges_enabled ||
    connectAccount.payoutsEnabled !== stripeAccount.payouts_enabled ||
    connectAccount.detailsSubmitted !== stripeAccount.details_submitted
  ) {
    await prisma.stripeConnectAccount.update({
      where: { id: connectAccount.id },
      data: {
        accountStatus,
        chargesEnabled: stripeAccount.charges_enabled ?? false,
        payoutsEnabled: stripeAccount.payouts_enabled ?? false,
        detailsSubmitted: stripeAccount.details_submitted ?? false,
        onboardingCompleted: stripeAccount.details_submitted && stripeAccount.charges_enabled,
      },
    })
  }
  
  return {
    id: connectAccount.id,
    stripeAccountId: connectAccount.stripeAccountId,
    accountStatus,
    chargesEnabled: stripeAccount.charges_enabled ?? false,
    payoutsEnabled: stripeAccount.payouts_enabled ?? false,
    detailsSubmitted: stripeAccount.details_submitted ?? false,
    onboardingCompleted: stripeAccount.details_submitted && stripeAccount.charges_enabled,
    requirements: stripeAccount.requirements,
  }
}

/**
 * Verifica si un tenant tiene pagos online habilitados
 */
export async function hasOnlinePaymentsEnabled(tenantId: string): Promise<boolean> {
  const status = await getConnectAccountStatus(tenantId)
  return status?.chargesEnabled === true && status?.accountStatus === 'ACTIVE'
}

// =============================================================================
// PAYMENT INTENTS
// =============================================================================

export interface CreatePaymentIntentParams {
  tenantId: string
  orderId: string
  subtotal: number
  tax: number
  shippingCost?: number
  customerEmail?: string
  customerName?: string
  metadata?: Record<string, string>
}

export interface CreatePaymentIntentResult {
  clientSecret: string
  paymentIntentId: string
  fees: FeeCalculation
  totalAmount: number
}

/**
 * Crea un PaymentIntent para un pedido del catálogo online
 */
export async function createPaymentIntent(
  params: CreatePaymentIntentParams
): Promise<CreatePaymentIntentResult> {
  const { tenantId, orderId, subtotal, tax, shippingCost = 0, customerEmail, customerName, metadata = {} } = params
  
  // Verificar que el tenant tenga cuenta Connect activa
  const hasPayments = await hasOnlinePaymentsEnabled(tenantId)
  if (!hasPayments) {
    throw new Error('Los pagos online no están habilitados para este comercio')
  }
  
  // Calcular total de productos y fees
  const productTotal = subtotal + tax
  const fees = await calculateFees(productTotal)
  
  // El monto total incluye productos + comisiones + envío
  const totalAmount = fees.amountToCharge + shippingCost
  
  // Crear PaymentIntent (sin on_behalf_of para que los fondos lleguen a nuestra cuenta)
  const paymentIntent = await stripe.paymentIntents.create({
    amount: Math.round(totalAmount * 100), // Stripe usa centavos
    currency: 'mxn',
    automatic_payment_methods: {
      enabled: true,
    },
    metadata: {
      tenantId,
      orderId,
      subtotal: subtotal.toString(),
      tax: tax.toString(),
      shippingCost: shippingCost.toString(),
      productTotal: productTotal.toString(),
      stripeFee: fees.stripeFee.toString(),
      platformFee: fees.platformFee.toString(),
      amountToTransfer: fees.amountToTransfer.toString(),
      ...metadata,
    },
    receipt_email: customerEmail,
    description: `Pedido ${orderId} - ${customerName || 'Cliente'}`,
  })
  
  return {
    clientSecret: paymentIntent.client_secret!,
    paymentIntentId: paymentIntent.id,
    fees,
    totalAmount,
  }
}

/**
 * Confirma un pago y crea el registro en base de datos
 */
export async function confirmPayment(
  paymentIntentId: string,
  orderPaymentId?: string,
  orderDataJson?: any // Datos del pedido para recuperación si falla
): Promise<{ success: boolean; onlinePaymentId?: string; error?: string }> {
  try {
    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId)
    
    if (paymentIntent.status !== 'succeeded') {
      return { success: false, error: 'El pago no fue completado' }
    }
    
    const metadata = paymentIntent.metadata
    const tenantId = metadata.tenantId
    const orderId = metadata.orderId || metadata.orderId === 'pending' ? null : metadata.orderId
    
    if (!tenantId) {
      return { success: false, error: 'Metadata inválida en el PaymentIntent: falta tenantId' }
    }
    
    // Verificar si ya existe un registro (idempotencia)
    const existing = await prisma.onlinePayment.findUnique({
      where: { stripePaymentIntentId: paymentIntentId },
    })
    
    if (existing) {
      return { success: true, onlinePaymentId: existing.id }
    }
    
    // Crear registro de OnlinePayment (orderId puede ser null si el pedido falla)
    const onlinePayment = await prisma.onlinePayment.create({
      data: {
        tenantId,
        orderId: orderId || null, // Puede ser null temporalmente
        orderPaymentId,
        stripePaymentIntentId: paymentIntentId,
        stripeChargeId: paymentIntent.latest_charge as string | undefined,
        subtotal: parseFloat(metadata.subtotal || '0'),
        tax: parseFloat(metadata.tax || '0'),
        shippingCost: parseFloat(metadata.shippingCost || '0'),
        productTotal: parseFloat(metadata.productTotal || '0'),
        stripeFee: parseFloat(metadata.stripeFee || '0'),
        platformFee: parseFloat(metadata.platformFee || '0'),
        totalFees: parseFloat(metadata.stripeFee || '0') + parseFloat(metadata.platformFee || '0'),
        amountCharged: paymentIntent.amount / 100,
        amountToTransfer: parseFloat(metadata.amountToTransfer || '0'),
        paymentStatus: 'SUCCEEDED',
        transferStatus: 'PENDING',
        currency: paymentIntent.currency.toUpperCase(),
        paidAt: new Date(),
        orderDataJson: orderDataJson ? orderDataJson : undefined, // Guardar datos para recuperación
      },
    })
    
    return { success: true, onlinePaymentId: onlinePayment.id }
  } catch (error) {
    console.error('Error confirmando pago:', error)
    return { success: false, error: 'Error al confirmar el pago' }
  }
}

// =============================================================================
// TRANSFERS (DISPERSIONS)
// =============================================================================

/**
 * Transfiere fondos de un pago específico a la cuenta Connect del tenant
 * Se usa cuando un pedido se marca como DELIVERED
 */
export async function transferOrderPayment(orderId: string): Promise<{
  success: boolean
  transferId?: string
  error?: string
}> {
  try {
    // Obtener el pago online asociado al pedido
    const onlinePayment = await prisma.onlinePayment.findUnique({
      where: { orderId },
      include: {
        tenant: {
          include: {
            stripeConnectAccount: true,
          },
        },
      },
    })

    if (!onlinePayment) {
      return {
        success: false,
        error: 'No se encontró pago online para este pedido',
      }
    }

    // Verificar que el pago esté completado
    if (onlinePayment.paymentStatus !== 'SUCCEEDED') {
      return {
        success: false,
        error: `El pago no está completado (estado: ${onlinePayment.paymentStatus})`,
      }
    }

    // Verificar que la transferencia no haya sido procesada ya
    if (onlinePayment.transferStatus === 'COMPLETED') {
      return {
        success: true,
        transferId: onlinePayment.stripeTransferId || undefined,
      }
    }

    if (onlinePayment.transferStatus === 'FAILED') {
      return {
        success: false,
        error: 'La transferencia falló previamente',
      }
    }

    // Verificar que existe cuenta Connect activa
    const connectAccount = onlinePayment.tenant.stripeConnectAccount

    if (!connectAccount || !connectAccount.chargesEnabled) {
      return {
        success: false,
        error: 'La cuenta Connect no está habilitada para recibir transferencias',
      }
    }

    // Crear transferencia a la cuenta Connect
    const transfer = await stripe.transfers.create({
      amount: Math.round(Number(onlinePayment.amountToTransfer) * 100),
      currency: 'mxn',
      destination: connectAccount.stripeAccountId,
      metadata: {
        onlinePaymentId: onlinePayment.id,
        orderId: onlinePayment.orderId,
        tenantId: onlinePayment.tenantId,
      },
    })

    // Actualizar registro
    await prisma.onlinePayment.update({
      where: { id: onlinePayment.id },
      data: {
        transferStatus: 'COMPLETED',
        stripeTransferId: transfer.id,
        transferredAt: new Date(),
      },
    })

    return {
      success: true,
      transferId: transfer.id,
    }
  } catch (error: any) {
    const errorMessage = error instanceof Error ? error.message : 'Error desconocido'
    const isStripeError = error?.type === 'StripeInvalidRequestError'
    const isBalanceInsufficient = error?.code === 'balance_insufficient'
    
    console.error(`Error al transferir pago del pedido ${orderId}:`, error)

    // En sandbox, el error de balance insuficiente es común
    // No marcamos como FAILED en este caso, sino como PENDING para reintentar después
    if (isStripeError && isBalanceInsufficient) {
      console.warn(
        `Balance insuficiente en Stripe (modo sandbox). ` +
        `En producción, los fondos estarán disponibles automáticamente. ` +
        `En sandbox, usa la tarjeta 4000000000000077 para agregar fondos al balance.`
      )
      
      // No marcamos como FAILED, dejamos PENDING para que se pueda reintentar
      // cuando haya fondos disponibles
      return {
        success: false,
        error: 'Balance insuficiente en Stripe. En sandbox, los fondos deben agregarse manualmente al balance disponible.',
      }
    }

    // Para otros errores, marcar como fallido
    try {
      await prisma.onlinePayment.update({
        where: { orderId },
        data: { transferStatus: 'FAILED' },
      })
    } catch (updateError) {
      console.error('Error al actualizar estado de transferencia:', updateError)
    }

    return {
      success: false,
      error: errorMessage,
    }
  }
}

/**
 * Procesa las dispersiones pendientes para pagos que ya pasaron el periodo de retención
 */
export async function processPendingTransfers(): Promise<{
  processed: number
  failed: number
  errors: string[]
}> {
  const retentionDays = await getRetentionDays()
  const cutoffDate = new Date()
  cutoffDate.setDate(cutoffDate.getDate() - retentionDays)
  
  // Obtener pagos pendientes de dispersión
  const pendingPayments = await prisma.onlinePayment.findMany({
    where: {
      paymentStatus: 'SUCCEEDED',
      transferStatus: 'PENDING',
      paidAt: { lte: cutoffDate },
    },
    include: {
      tenant: {
        include: {
          stripeConnectAccount: true,
        },
      },
    },
  })
  
  let processed = 0
  let failed = 0
  const errors: string[] = []
  
  for (const payment of pendingPayments) {
    try {
      const connectAccount = payment.tenant.stripeConnectAccount
      
      if (!connectAccount || !connectAccount.chargesEnabled) {
        errors.push(`Pago ${payment.id}: Cuenta Connect no válida para tenant ${payment.tenantId}`)
        failed++
        continue
      }
      
      // Crear transferencia a la cuenta Connect
      const transfer = await stripe.transfers.create({
        amount: Math.round(Number(payment.amountToTransfer) * 100),
        currency: 'mxn',
        destination: connectAccount.stripeAccountId,
        metadata: {
          onlinePaymentId: payment.id,
          orderId: payment.orderId,
          tenantId: payment.tenantId,
        },
      })
      
      // Actualizar registro
      await prisma.onlinePayment.update({
        where: { id: payment.id },
        data: {
          transferStatus: 'COMPLETED',
          stripeTransferId: transfer.id,
          transferredAt: new Date(),
        },
      })
      
      processed++
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Error desconocido'
      errors.push(`Pago ${payment.id}: ${errorMessage}`)
      
      // Marcar como fallido
      await prisma.onlinePayment.update({
        where: { id: payment.id },
        data: { transferStatus: 'FAILED' },
      })
      
      failed++
    }
  }
  
  return { processed, failed, errors }
}

// =============================================================================
// REFUNDS
// =============================================================================

export interface ProcessRefundParams {
  onlinePaymentId: string
  reason?: string
}

/**
 * Procesa un reembolso para un pago online
 * - Si los fondos no han sido dispersados: reembolso directo
 * - Si los fondos ya fueron dispersados: reversa de transferencia + reembolso
 */
export async function processRefund(
  params: ProcessRefundParams
): Promise<{ success: boolean; refundId?: string; error?: string }> {
  const { onlinePaymentId, reason } = params
  
  const payment = await prisma.onlinePayment.findUnique({
    where: { id: onlinePaymentId },
    include: {
      tenant: {
        include: {
          stripeConnectAccount: true,
        },
      },
    },
  })
  
  if (!payment) {
    return { success: false, error: 'Pago no encontrado' }
  }
  
  if (payment.refundStatus === 'COMPLETED') {
    return { success: false, error: 'Este pago ya fue reembolsado' }
  }
  
  try {
    // Marcar como procesando
    await prisma.onlinePayment.update({
      where: { id: onlinePaymentId },
      data: { refundStatus: 'PROCESSING' },
    })
    
    // Si los fondos ya fueron dispersados, primero revertir la transferencia
    if (payment.transferStatus === 'COMPLETED' && payment.stripeTransferId) {
      await stripe.transfers.createReversal(payment.stripeTransferId, {
        amount: Math.round(Number(payment.amountToTransfer) * 100),
      })
    }
    
    // Reembolsar solo el total de productos (sin comisiones)
    const refundAmount = Number(payment.productTotal)
    
    const refund = await stripe.refunds.create({
      payment_intent: payment.stripePaymentIntentId,
      amount: Math.round(refundAmount * 100),
      reason: 'requested_by_customer',
      metadata: {
        onlinePaymentId,
        originalReason: reason || 'Solicitud de cliente',
      },
    })
    
    // Actualizar registro
    await prisma.onlinePayment.update({
      where: { id: onlinePaymentId },
      data: {
        refundStatus: 'COMPLETED',
        refundAmount,
        stripeRefundId: refund.id,
        refundedAt: new Date(),
        refundReason: reason || 'Solicitud de cliente',
      },
    })
    
    return { success: true, refundId: refund.id }
  } catch (error) {
    console.error('Error procesando reembolso:', error)
    
    await prisma.onlinePayment.update({
      where: { id: onlinePaymentId },
      data: { refundStatus: 'FAILED' },
    })
    
    const errorMessage = error instanceof Error ? error.message : 'Error desconocido'
    return { success: false, error: errorMessage }
  }
}

// =============================================================================
// WEBHOOK HANDLERS
// =============================================================================

/**
 * Maneja eventos de webhook de Stripe Connect
 */
export async function handleConnectWebhook(event: Stripe.Event): Promise<void> {
  switch (event.type) {
    case 'account.updated': {
      const account = event.data.object as Stripe.Account
      await handleAccountUpdated(account)
      break
    }
    
    case 'payment_intent.succeeded': {
      const paymentIntent = event.data.object as Stripe.PaymentIntent
      // Los pagos de catálogo online se confirman vía API, no webhook
      // Este handler es para logging/monitoreo
      console.log(`PaymentIntent succeeded: ${paymentIntent.id}`)
      break
    }
    
    case 'transfer.created': {
      const transfer = event.data.object as Stripe.Transfer
      console.log(`Transfer created: ${transfer.id}`)
      break
    }
    
    case 'charge.refunded': {
      const charge = event.data.object as Stripe.Charge
      console.log(`Charge refunded: ${charge.id}`)
      break
    }
    
    default:
      console.log(`Unhandled Connect event type: ${event.type}`)
  }
}

async function handleAccountUpdated(account: Stripe.Account): Promise<void> {
  const connectAccount = await prisma.stripeConnectAccount.findUnique({
    where: { stripeAccountId: account.id },
  })
  
  if (!connectAccount) {
    console.log(`Connect account not found in DB: ${account.id}`)
    return
  }
  
  let accountStatus: ConnectAccountStatus = 'PENDING'
  
  if (account.details_submitted && account.charges_enabled && account.payouts_enabled) {
    accountStatus = 'ACTIVE'
  } else if (account.details_submitted) {
    accountStatus = 'RESTRICTED'
  } else {
    accountStatus = 'ONBOARDING'
  }
  
  await prisma.stripeConnectAccount.update({
    where: { id: connectAccount.id },
    data: {
      accountStatus,
      chargesEnabled: account.charges_enabled ?? false,
      payoutsEnabled: account.payouts_enabled ?? false,
      detailsSubmitted: account.details_submitted ?? false,
      onboardingCompleted: account.details_submitted && account.charges_enabled,
    },
  })
}

