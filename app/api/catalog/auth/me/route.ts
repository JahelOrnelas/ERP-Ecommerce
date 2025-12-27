import { NextRequest, NextResponse } from 'next/server'
import { getCustomerFromRequest } from '@/lib/auth/catalog-session'

export async function GET(request: NextRequest) {
  try {
    const customer = await getCustomerFromRequest(request)

    if (!customer) {
      return NextResponse.json(
        { ok: false, error: 'No autenticado' },
        { status: 401 }
      )
    }

    return NextResponse.json({
      ok: true,
      customer: {
        id: customer.id,
        name: customer.name,
        email: customer.email,
        phone: customer.phone,
        tenantId: customer.tenantId,
      }
    })
  } catch (error) {
    console.error('Error en /api/catalog/auth/me:', error)
    return NextResponse.json(
      { ok: false, error: 'Error al obtener información del usuario' },
      { status: 500 }
    )
  }
}
