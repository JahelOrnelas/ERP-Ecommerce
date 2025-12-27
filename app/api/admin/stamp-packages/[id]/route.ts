import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSessionFromRequest } from '@/lib/auth/session'

/**
 * GET /api/admin/stamp-packages/[id]
 * Obtener un paquete específico
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionFromRequest(request)

    if (!session) {
      return NextResponse.json(
        { error: 'No autorizado' },
        { status: 401 }
      )
    }

    if (session.scope !== 'PLATFORM' || !session.user?.isSuperAdmin) {
      return NextResponse.json(
        { error: 'No autorizado' },
        { status: 403 }
      )
    }

    const { id } = await params

    const packageData = await prisma.stampPackage.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            credits: true
          }
        }
      }
    })

    if (!packageData) {
      return NextResponse.json(
        { error: 'Paquete no encontrado' },
        { status: 404 }
      )
    }

    return NextResponse.json({ package: packageData })
  } catch (error) {
    console.error('Error fetching stamp package:', error)
    return NextResponse.json(
      { error: 'Error al obtener el paquete' },
      { status: 500 }
    )
  }
}

/**
 * PUT /api/admin/stamp-packages/[id]
 * Actualizar un paquete
 */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionFromRequest(request)

    if (!session) {
      return NextResponse.json(
        { error: 'No autorizado' },
        { status: 401 }
      )
    }

    if (session.scope !== 'PLATFORM' || !session.user?.isSuperAdmin) {
      return NextResponse.json(
        { error: 'No autorizado' },
        { status: 403 }
      )
    }

    const { id } = await params
    const body = await request.json()
    const { name, quantity, price, displayOrder, isActive } = body

    // Verificar que el paquete existe
    const existingPackage = await prisma.stampPackage.findUnique({
      where: { id }
    })

    if (!existingPackage) {
      return NextResponse.json(
        { error: 'Paquete no encontrado' },
        { status: 404 }
      )
    }

    // Preparar datos a actualizar (solo los campos proporcionados)
    const updateData: any = {}

    if (name !== undefined) {
      if (typeof name !== 'string' || !name) {
        return NextResponse.json(
          { error: 'El nombre es requerido' },
          { status: 400 }
        )
      }
      updateData.name = name
    }

    if (quantity !== undefined) {
      if (typeof quantity !== 'number' || quantity <= 0) {
        return NextResponse.json(
          { error: 'La cantidad debe ser un número positivo' },
          { status: 400 }
        )
      }
      updateData.quantity = quantity
    }

    if (price !== undefined) {
      if (typeof price !== 'number' || price <= 0) {
        return NextResponse.json(
          { error: 'El precio debe ser un número positivo' },
          { status: 400 }
        )
      }
      updateData.price = price
    }

    if (displayOrder !== undefined) {
      updateData.displayOrder = displayOrder
    }

    if (isActive !== undefined) {
      updateData.isActive = isActive
    }

    const updatedPackage = await prisma.stampPackage.update({
      where: { id },
      data: updateData
    })

    return NextResponse.json({
      package: updatedPackage,
      message: 'Paquete actualizado exitosamente'
    })
  } catch (error) {
    console.error('Error updating stamp package:', error)
    return NextResponse.json(
      { error: 'Error al actualizar el paquete' },
      { status: 500 }
    )
  }
}

/**
 * DELETE /api/admin/stamp-packages/[id]
 * Eliminar (soft delete) un paquete
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionFromRequest(request)

    if (!session) {
      return NextResponse.json(
        { error: 'No autorizado' },
        { status: 401 }
      )
    }

    if (session.scope !== 'PLATFORM' || !session.user?.isSuperAdmin) {
      return NextResponse.json(
        { error: 'No autorizado' },
        { status: 403 }
      )
    }

    const { id } = await params

    // Verificar que el paquete existe
    const existingPackage = await prisma.stampPackage.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            credits: true
          }
        }
      }
    })

    if (!existingPackage) {
      return NextResponse.json(
        { error: 'Paquete no encontrado' },
        { status: 404 }
      )
    }

    // Soft delete: marcar como inactivo
    const updatedPackage = await prisma.stampPackage.update({
      where: { id },
      data: { isActive: false }
    })

    return NextResponse.json({
      package: updatedPackage,
      message: 'Paquete desactivado exitosamente'
    })
  } catch (error) {
    console.error('Error deleting stamp package:', error)
    return NextResponse.json(
      { error: 'Error al eliminar el paquete' },
      { status: 500 }
    )
  }
}
