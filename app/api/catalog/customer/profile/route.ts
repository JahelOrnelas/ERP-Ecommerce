import { NextRequest, NextResponse } from 'next/server'
import { getCustomerFromRequest } from '@/lib/auth/catalog-session'
import { prisma } from '@/lib/prisma'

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
    console.error('Error en GET /api/catalog/customer/profile:', error)
    return NextResponse.json(
      { ok: false, error: 'Error al obtener perfil' },
      { status: 500 }
    )
  }
}

export async function PUT(request: NextRequest) {
  try {
    const customer = await getCustomerFromRequest(request)

    if (!customer) {
      return NextResponse.json(
        { ok: false, error: 'No autenticado' },
        { status: 401 }
      )
    }

    const body = await request.json()
    const { name, phone } = body

    if (!name || name.trim() === '') {
      return NextResponse.json(
        { ok: false, error: 'El nombre es requerido' },
        { status: 400 }
      )
    }

    const updatedCustomer = await prisma.customer.update({
      where: { id: customer.id },
      data: {
        name: name.trim(),
        phone: phone?.trim() || null,
      }
    })

    return NextResponse.json({
      ok: true,
      customer: {
        id: updatedCustomer.id,
        name: updatedCustomer.name,
        email: updatedCustomer.email,
        phone: updatedCustomer.phone,
        tenantId: updatedCustomer.tenantId,
      }
    })
  } catch (error) {
    console.error('Error en PUT /api/catalog/customer/profile:', error)
    return NextResponse.json(
      { ok: false, error: 'Error al actualizar perfil' },
      { status: 500 }
    )
  }
}
