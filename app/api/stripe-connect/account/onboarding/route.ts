import { NextRequest, NextResponse } from 'next/server'
import { getTenantFromRequest } from '@/lib/auth/session'
import { prisma } from '@/lib/prisma'
import { generateOnboardingLink } from '@/lib/stripe/connect'

/**
 * GET /api/stripe-connect/account/onboarding
 * Genera un nuevo link de onboarding para la cuenta Connect existente
 */
export async function GET(req: NextRequest) {
  try {
    const tenant = await getTenantFromRequest(req)
    
    if (!tenant) {
      return NextResponse.json(
        { error: 'No autenticado' },
        { status: 401 }
      )
    }
    
    const connectAccount = await prisma.stripeConnectAccount.findUnique({
      where: { tenantId: tenant.id },
    })
    
    if (!connectAccount) {
      return NextResponse.json(
        { error: 'No hay cuenta Connect configurada. Primero debe crear una.' },
        { status: 404 }
      )
    }
    
    const onboardingUrl = await generateOnboardingLink(connectAccount.stripeAccountId)
    
    return NextResponse.json({
      onboardingUrl,
      accountId: connectAccount.stripeAccountId,
    })
  } catch (error) {
    console.error('Error generando link de onboarding:', error)
    return NextResponse.json(
      { error: 'Error al generar el link de onboarding' },
      { status: 500 }
    )
  }
}

