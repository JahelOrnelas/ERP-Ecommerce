import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { generateSecurityKey } from '@/lib/auth/otp'

/**
 * GET /api/admin/tenants/[tenantId]/security-key
 * Obtener la clave de seguridad del tenant (solo super admin)
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ tenantId: string }> }
) {
  try {
    const { tenantId } = await params

    if (!tenantId) {
      return NextResponse.json(
        { error: 'ID de tenant requerido' },
        { status: 400 }
      )
    }

    // Buscar tenant
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        id: true,
        name: true,
        securityKey: true,
        owner: {
          select: {
            email: true,
            displayName: true
          }
        }
      }
    })

    if (!tenant) {
      return NextResponse.json(
        { error: 'Tenant no encontrado' },
        { status: 404 }
      )
    }

    return NextResponse.json({
      tenantId: tenant.id,
      tenantName: tenant.name,
      securityKey: tenant.securityKey,
      ownerEmail: tenant.owner?.email,
      ownerName: tenant.owner?.displayName,
      hasSecurityKey: !!tenant.securityKey
    })

  } catch (error) {
    console.error('[AdminSecurityKey] GET Error:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}

/**
 * POST /api/admin/tenants/[tenantId]/security-key
 * Generar o regenerar la clave de seguridad del tenant (solo super admin)
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ tenantId: string }> }
) {
  try {
    const { tenantId } = await params

    if (!tenantId) {
      return NextResponse.json(
        { error: 'ID de tenant requerido' },
        { status: 400 }
      )
    }

    // Buscar tenant
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        id: true,
        name: true,
        securityKey: true,
        owner: {
          select: {
            email: true,
            displayName: true
          }
        }
      }
    })

    if (!tenant) {
      return NextResponse.json(
        { error: 'Tenant no encontrado' },
        { status: 404 }
      )
    }

    // Generar nueva clave de seguridad
    let securityKey = generateSecurityKey()

    // Asegurar que la clave sea única
    let existingTenant = await prisma.tenant.findUnique({
      where: { securityKey },
      select: { id: true }
    })
    while (existingTenant && existingTenant.id !== tenantId) {
      securityKey = generateSecurityKey()
      existingTenant = await prisma.tenant.findUnique({
        where: { securityKey },
        select: { id: true }
      })
    }

    // Actualizar tenant con la nueva clave
    const updatedTenant = await prisma.tenant.update({
      where: { id: tenantId },
      data: { securityKey },
      select: {
        id: true,
        name: true,
        securityKey: true,
        owner: {
          select: {
            email: true,
            displayName: true
          }
        }
      }
    })

    console.log('[AdminSecurityKey] Clave generada para tenant:', {
      tenantId: updatedTenant.id,
      tenantName: updatedTenant.name,
      ownerEmail: updatedTenant.owner?.email
    })

    return NextResponse.json({
      tenantId: updatedTenant.id,
      tenantName: updatedTenant.name,
      securityKey: updatedTenant.securityKey,
      ownerEmail: updatedTenant.owner?.email,
      ownerName: updatedTenant.owner?.displayName,
      message: tenant.securityKey
        ? 'Clave de seguridad regenerada exitosamente'
        : 'Clave de seguridad generada exitosamente'
    })

  } catch (error) {
    console.error('[AdminSecurityKey] POST Error:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}
