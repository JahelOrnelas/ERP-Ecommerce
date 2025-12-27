import { stripe } from './client'
import { prisma } from '../prisma'

export interface CreateCustomerParams {
  email: string
  name: string
  userId: string
  metadata?: Record<string, string>
}

export async function createStripeCustomer(params: CreateCustomerParams): Promise<string> {
  const { email, name, userId, metadata } = params

  // Crear cliente en Stripe
  const customer = await stripe.customers.create({
    email,
    name,
    metadata: {
      userId,
      ...metadata,
    },
  })

  // Actualizar usuario en BD con stripeCustomerId
  await prisma.user.update({
    where: { id: userId },
    data: { stripeCustomerId: customer.id },
  })

  return customer.id
}

export async function getStripeCustomer(customerId: string) {
  return await stripe.customers.retrieve(customerId)
}

export async function updateStripeCustomer(
  customerId: string,
  params: {
    email?: string
    name?: string
    metadata?: Record<string, string>
  }
) {
  return await stripe.customers.update(customerId, params)
}

export async function getOrCreateStripeCustomer(
  userId: string,
  email: string,
  displayName: string
): Promise<string> {
  // Verificar si el usuario ya tiene un customerId
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { stripeCustomerId: true },
  })

  if (user?.stripeCustomerId) {
    return user.stripeCustomerId
  }

  // Crear nuevo cliente
  return await createStripeCustomer({
    email,
    name: displayName,
    userId,
  })
}

