import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getTenantFromRequest, requirePermission } from '@/lib/auth/session'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ customerId: string }> }
) {
  try {
    const { customerId } = await params
    const tenant = await getTenantFromRequest(request)

    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    // Validar permiso
    const permissionError = await requirePermission(request, 'CUSTOMERS_EDIT')
    if (permissionError) {
      return NextResponse.json(
        { error: permissionError.error },
        { status: permissionError.status }
      )
    }

    // Verificar que el cliente existe y pertenece al tenant
    const customer = await prisma.customer.findFirst({
      where: {
        id: customerId,
        tenantId: tenant.id,
      },
      include: {
        auth: true
      }
    })

    if (!customer) {
      return NextResponse.json({ error: 'Cliente no encontrado' }, { status: 404 })
    }

    if (!customer.auth) {
      return NextResponse.json(
        { error: 'Este cliente no tiene cuenta en el catálogo' },
        { status: 400 }
      )
    }

    // Bloquear acceso
    await prisma.customerAuth.update({
      where: { id: customer.auth.id },
      data: { status: 'SUSPENDED' }
    })

    // Revocar todas las sesiones activas del cliente
    await prisma.session.updateMany({
      where: {
        customerAuthId: customer.auth.id,
        revokedAt: null
      },
      data: {
        revokedAt: new Date()
      }
    })

    return NextResponse.json({
      ok: true,
      message: 'Acceso bloqueado correctamente'
    })
  } catch (error) {
    console.error('Error al bloquear acceso:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}
