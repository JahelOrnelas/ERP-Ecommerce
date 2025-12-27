import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSessionFromRequest } from '@/lib/auth/session'

/**
 * GET /api/admin/stamp-packages
 * Listar todos los paquetes de timbres
 */
export async function GET(request: NextRequest) {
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

    const packages = await prisma.stampPackage.findMany({
      orderBy: [
        { isActive: 'desc' },
        { displayOrder: 'asc' },
        { createdAt: 'desc' }
      ],
      include: {
        _count: {
          select: {
            credits: true
          }
        }
      }
    })

    return NextResponse.json({ packages })
  } catch (error) {
    console.error('Error fetching stamp packages:', error)
    return NextResponse.json(
      { error: 'Error al obtener los paquetes' },
      { status: 500 }
    )
  }
}

/**
 * POST /api/admin/stamp-packages
 * Crear nuevo paquete de timbres
 */
export async function POST(request: NextRequest) {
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

    const body = await request.json()
    const { name, quantity, price, displayOrder, isActive } = body

    // Validaciones
    if (!name || typeof name !== 'string') {
      return NextResponse.json(
        { error: 'El nombre es requerido' },
        { status: 400 }
      )
    }

    if (!quantity || typeof quantity !== 'number' || quantity <= 0) {
      return NextResponse.json(
        { error: 'La cantidad debe ser un número positivo' },
        { status: 400 }
      )
    }

    if (!price || typeof price !== 'number' || price <= 0) {
      return NextResponse.json(
        { error: 'El precio debe ser un número positivo' },
        { status: 400 }
      )
    }

    const newPackage = await prisma.stampPackage.create({
      data: {
        name,
        quantity,
        price,
        displayOrder: displayOrder || 0,
        isActive: isActive !== undefined ? isActive : true
      }
    })

    return NextResponse.json(
      {
        package: newPackage,
        message: 'Paquete creado exitosamente'
      },
      { status: 201 }
    )
  } catch (error) {
    console.error('Error creating stamp package:', error)
    return NextResponse.json(
      { error: 'Error al crear el paquete' },
      { status: 500 }
    )
  }
}
