import { NextRequest, NextResponse } from 'next/server'
import { getCustomerFromRequest } from '@/lib/auth/catalog-session'
import { prisma } from '@/lib/prisma'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ productId: string }> }
) {
  try {
    const customer = await getCustomerFromRequest(request)

    if (!customer) {
      return NextResponse.json(
        { ok: false, error: 'No autenticado' },
        { status: 401 }
      )
    }

    const { productId } = await params

    // Verificar que el producto existe y pertenece al tenant
    const product = await prisma.product.findFirst({
      where: {
        id: productId,
        tenantId: customer.tenantId
      }
    })

    if (!product) {
      return NextResponse.json(
        { ok: false, error: 'Producto no encontrado' },
        { status: 404 }
      )
    }

    // Verificar si ya existe el favorito
    const existingFavorite = await prisma.customerProductFavorite.findUnique({
      where: {
        customerId_productId: {
          customerId: customer.id,
          productId
        }
      }
    })

    if (existingFavorite) {
      return NextResponse.json({
        ok: true,
        favorite: existingFavorite,
        message: 'Producto ya está en favoritos'
      })
    }

    // Crear favorito
    const favorite = await prisma.customerProductFavorite.create({
      data: {
        customerId: customer.id,
        productId
      }
    })

    return NextResponse.json({
      ok: true,
      favorite
    })
  } catch (error) {
    console.error('Error en POST /api/catalog/customer/favorites/[productId]:', error)
    return NextResponse.json(
      { ok: false, error: 'Error al agregar favorito' },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ productId: string }> }
) {
  try {
    const customer = await getCustomerFromRequest(request)

    if (!customer) {
      return NextResponse.json(
        { ok: false, error: 'No autenticado' },
        { status: 401 }
      )
    }

    const { productId } = await params

    // Buscar el favorito
    const favorite = await prisma.customerProductFavorite.findUnique({
      where: {
        customerId_productId: {
          customerId: customer.id,
          productId
        }
      }
    })

    if (!favorite) {
      return NextResponse.json(
        { ok: false, error: 'Favorito no encontrado' },
        { status: 404 }
      )
    }

    // Eliminar favorito
    await prisma.customerProductFavorite.delete({
      where: {
        id: favorite.id
      }
    })

    return NextResponse.json({
      ok: true,
      message: 'Favorito eliminado exitosamente'
    })
  } catch (error) {
    console.error('Error en DELETE /api/catalog/customer/favorites/[productId]:', error)
    return NextResponse.json(
      { ok: false, error: 'Error al eliminar favorito' },
      { status: 500 }
    )
  }
}
