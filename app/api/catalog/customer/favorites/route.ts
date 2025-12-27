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

    const favorites = await prisma.customerProductFavorite.findMany({
      where: { customerId: customer.id },
      include: {
        product: {
          include: {
            category: true,
            productImages: {
              take: 1,
              orderBy: { position: 'asc' }
            },
            productPrices: {
              where: {
                priceList: { isDefault: true }
              },
              take: 1
            }
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    })

    return NextResponse.json({
      ok: true,
      favorites: favorites.map(fav => ({
        id: fav.id,
        createdAt: fav.createdAt,
        product: {
          ...fav.product,
          price: fav.product.productPrices[0]?.price || null
        }
      }))
    })
  } catch (error) {
    console.error('Error en GET /api/catalog/customer/favorites:', error)
    return NextResponse.json(
      { ok: false, error: 'Error al obtener favoritos' },
      { status: 500 }
    )
  }
}
