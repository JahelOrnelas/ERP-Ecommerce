import { NextRequest, NextResponse } from 'next/server'
import { getTenantFromRequest } from '@/lib/auth/session'
import { prisma } from '@/lib/prisma'

/**
 * GET /api/billing/stamp-packages
 * Listar paquetes disponibles para compra
 */
export async function GET(request: NextRequest) {
  try {
    const tenant = await getTenantFromRequest(request)

    if (!tenant) {
      return NextResponse.json(
        { error: 'No autorizado' },
        { status: 401 }
      )
    }

    const packages = await prisma.stampPackage.findMany({
      where: {
        isActive: true
      },
      orderBy: [
        { displayOrder: 'asc' },
        { price: 'asc' }
      ],
      select: {
        id: true,
        name: true,
        quantity: true,
        price: true
      }
    })

    // Calcular precio por timbre para cada paquete
    const packagesWithPricePerStamp = packages.map(pkg => ({
      ...pkg,
      pricePerStamp: Number(pkg.price) / pkg.quantity
    }))

    return NextResponse.json({ packages: packagesWithPricePerStamp })
  } catch (error) {
    console.error('Error fetching stamp packages:', error)
    return NextResponse.json(
      { error: 'Error al obtener los paquetes' },
      { status: 500 }
    )
  }
}
