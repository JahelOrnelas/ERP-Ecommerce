import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSessionFromRequest } from '@/lib/auth/session'
import { createLoginLink } from '@/lib/auth/otp'
import { sendLoginLinkEmail } from '@/lib/email/sendLoginCode'

// GET /api/admin/users/[id] - Obtener superadmin específico
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionFromRequest(request)
    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    if (session.scope !== 'PLATFORM' || !session.user?.isSuperAdmin) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
    }

    const { id } = await params

    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        displayName: true,
        status: true,
        isSuperAdmin: true,
        createdAt: true,
        updatedAt: true,
        ownedTenants: {
          select: {
            id: true,
            name: true,
            status: true,
            createdAt: true
          }
        }
      }
    })

    if (!user || !user.isSuperAdmin) {
      return NextResponse.json(
        { error: 'Superadmin no encontrado' },
        { status: 404 }
      )
    }

    return NextResponse.json({ user })
  } catch (error) {
    console.error('Error al obtener superadmin:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}

// PUT /api/admin/users/[id] - Actualizar superadmin
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionFromRequest(request)
    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    if (session.scope !== 'PLATFORM' || !session.user?.isSuperAdmin) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
    }

    const { id } = await params
    const { email, displayName, status } = await request.json()

    // Verificar que el usuario existe y es superadmin
    const existingUser = await prisma.user.findUnique({
      where: { id }
    })

    if (!existingUser || !existingUser.isSuperAdmin) {
      return NextResponse.json(
        { error: 'Superadmin no encontrado' },
        { status: 404 }
      )
    }

    // Validar email si se proporciona
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: 'El correo no tiene un formato válido' },
        { status: 400 }
      )
    }

    // Verificar que el email no esté en uso por otro usuario
    if (email && email !== existingUser.email) {
      // Normalizar email para búsqueda - CRÍTICO para seguridad
      const normalizedEmail = email.trim().toLowerCase()
      const emailInUse = await prisma.user.findUnique({
        where: { email: normalizedEmail }
      })

      if (emailInUse) {
        return NextResponse.json(
          { error: 'El correo ya está en uso por otro usuario' },
          { status: 400 }
        )
      }
    }

    // Validar estado si se proporciona
    if (status && !['ACTIVE', 'INVITED', 'SUSPENDED'].includes(status)) {
      return NextResponse.json(
        { error: 'El estado debe ser ACTIVE, INVITED o SUSPENDED' },
        { status: 400 }
      )
    }

    // Preparar datos de actualización
    const updateData: any = {}
    if (email) {
      // Normalizar email antes de guardar - CRÍTICO para consistencia
      updateData.email = email.trim().toLowerCase()
    }
    if (displayName) updateData.displayName = displayName
    if (status) updateData.status = status

    // Actualizar el usuario
    const user = await prisma.user.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        email: true,
        displayName: true,
        status: true,
        isSuperAdmin: true,
        createdAt: true,
        updatedAt: true
      }
    })

    // Si se cambió el estado a INVITED o ACTIVE, enviar código de login
    if (status === 'INVITED' || (status === 'ACTIVE' && existingUser.status !== 'ACTIVE')) {
      try {
        const { token } = await createLoginLink({
          email: user.email,
          scope: 'PLATFORM',
          ttlMinutes: 1440 // 24 horas
        })

        await sendLoginLinkEmail(user.email, token)
      } catch (emailError) {
        console.error('Error enviando email de invitación:', emailError)
        // No fallar la actualización si el email falla
      }
    }

    return NextResponse.json({ user })
  } catch (error) {
    console.error('Error al actualizar superadmin:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}

// DELETE /api/admin/users/[id] - Eliminar superadmin
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionFromRequest(request)
    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    if (session.scope !== 'PLATFORM' || !session.user?.isSuperAdmin) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
    }

    const { id } = await params

    // No permitir eliminar el propio usuario
    if (session.user.id === id) {
      return NextResponse.json(
        { error: 'No puedes eliminar tu propia cuenta' },
        { status: 400 }
      )
    }

    // Verificar que el usuario existe y es superadmin
    const existingUser = await prisma.user.findUnique({
      where: { id },
      include: {
        ownedTenants: {
          select: {
            id: true
          }
        }
      }
    })

    if (!existingUser || !existingUser.isSuperAdmin) {
      return NextResponse.json(
        { error: 'Superadmin no encontrado' },
        { status: 404 }
      )
    }

    // Verificar si tiene tenants asociados
    if (existingUser.ownedTenants.length > 0) {
      return NextResponse.json(
        { error: 'No se puede eliminar un superadmin que tiene tenants asociados' },
        { status: 400 }
      )
    }

    // Eliminar el usuario (esto también eliminará las sesiones y códigos de login asociados)
    await prisma.user.delete({
      where: { id }
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error al eliminar superadmin:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}

