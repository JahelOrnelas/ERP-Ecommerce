import { NextRequest, NextResponse } from 'next/server'
import { getTenantFromRequest } from '@/lib/auth/session'
import { prisma } from '@/lib/prisma'
import {
  createConnectAccount,
  getConnectAccountStatus,
  generateOnboardingLink,
} from '@/lib/stripe/connect'

/**
 * GET /api/stripe-connect/account
 * Obtiene el estado de la cuenta Connect del tenant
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
    
    const status = await getConnectAccountStatus(tenant.id)
    
    if (!status) {
      return NextResponse.json({
        hasAccount: false,
        message: 'No hay cuenta Connect configurada',
      })
    }
    
    return NextResponse.json({
      hasAccount: true,
      ...status,
    })
  } catch (error) {
    console.error('Error obteniendo estado de cuenta Connect:', error)
    return NextResponse.json(
      { error: 'Error al obtener el estado de la cuenta' },
      { status: 500 }
    )
  }
}

/**
 * POST /api/stripe-connect/account
 * Crea una nueva cuenta Connect para el tenant
 */
export async function POST(req: NextRequest) {
  try {
    const tenant = await getTenantFromRequest(req)
    
    if (!tenant) {
      return NextResponse.json(
        { error: 'No autenticado' },
        { status: 401 }
      )
    }
    
    // Verificar si ya existe
    const existing = await prisma.stripeConnectAccount.findUnique({
      where: { tenantId: tenant.id },
    })
    
    if (existing) {
      // Si ya existe, regenerar link de onboarding
      const onboardingUrl = await generateOnboardingLink(existing.stripeAccountId)
      
      return NextResponse.json({
        accountId: existing.stripeAccountId,
        onboardingUrl,
        isExisting: true,
      })
    }
    
    // Obtener información del tenant para el email
    const tenantInfo = await prisma.tenant.findUnique({
      where: { id: tenant.id },
      include: {
        owner: true,
        onlineCatalog: true,
      },
    })
    
    const email = tenantInfo?.owner?.email || tenantInfo?.onlineCatalog?.contactEmail
    
    if (!email) {
      return NextResponse.json(
        { error: 'Se requiere un email para crear la cuenta Connect' },
        { status: 400 }
      )
    }
    
    const result = await createConnectAccount(
      tenant.id,
      email,
      tenantInfo?.name
    )
    
    return NextResponse.json({
      accountId: result.accountId,
      onboardingUrl: result.onboardingUrl,
      isExisting: false,
    })
  } catch (error) {
    console.error('Error creando cuenta Connect:', error)
    const message = error instanceof Error ? error.message : 'Error al crear la cuenta'
    return NextResponse.json(
      { error: message },
      { status: 500 }
    )
  }
}

