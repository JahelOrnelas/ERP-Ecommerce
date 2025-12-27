import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSessionFromRequest } from '@/lib/auth/session'
import { createLoginLink } from '@/lib/auth/otp'
import { sendLoginLinkEmail } from '@/lib/email/sendLoginCode'

// GET /api/admin/users - Listar todos los superadmins
export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request)
    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    if (session.scope !== 'PLATFORM' || !session.user?.isSuperAdmin) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
    }

    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status')
    const search = searchParams.get('search')

    const where: any = {
      isSuperAdmin: true
    }

    if (status && ['ACTIVE', 'INVITED', 'SUSPENDED'].includes(status)) {
      where.status = status
    }

    if (search) {
      where.OR = [
        { email: { contains: search, mode: 'insensitive' } },
        { displayName: { contains: search, mode: 'insensitive' } }
      ]
    }

    const users = await prisma.user.findMany({
      where,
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
            name: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    })

    return NextResponse.json({ users, total: users.length })
  } catch (error) {
    console.error('Error al obtener superadmins:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}

// POST /api/admin/users - Crear nuevo superadmin
export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request)
    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    if (session.scope !== 'PLATFORM' || !session.user?.isSuperAdmin) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
    }

    const { email, displayName, status } = await request.json()

    // Validaciones
    if (!email || !displayName) {
      return NextResponse.json(
        { error: 'El correo y nombre completo son requeridos' },
        { status: 400 }
      )
    }

    // Validar formato de email
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: 'El correo no tiene un formato válido' },
        { status: 400 }
      )
    }

    // Validar estado
    if (status && !['ACTIVE', 'INVITED', 'SUSPENDED'].includes(status)) {
      return NextResponse.json(
        { error: 'El estado debe ser ACTIVE, INVITED o SUSPENDED' },
        { status: 400 }
      )
    }

    // Normalizar email - CRÍTICO para seguridad y consistencia
    const normalizedEmail = email.trim().toLowerCase()

    // Verificar que el email no esté ya en uso
    const existingUser = await prisma.user.findUnique({
      where: { email: normalizedEmail }
    })

    if (existingUser) {
      return NextResponse.json(
        { error: 'El correo ya está en uso' },
        { status: 400 }
      )
    }

    // Crear el superadmin
    const user = await prisma.user.create({
      data: {
        email: normalizedEmail, // Guardar email normalizado
        displayName,
        isSuperAdmin: true,
        status: status || 'INVITED'
      }
    })

    // Si el estado es INVITED o ACTIVE, enviar código de login
    if (status === 'INVITED' || status === 'ACTIVE' || !status) {
      try {
        const { token } = await createLoginLink({
          email: normalizedEmail, // Usar email normalizado
          scope: 'PLATFORM',
          ttlMinutes: 1440 // 24 horas para invitaciones
        })

        await sendLoginLinkEmail(normalizedEmail, token)
      } catch (emailError) {
        console.error('Error enviando email de invitación:', emailError)
        // No fallar la creación si el email falla
      }
    }

    return NextResponse.json({ user }, { status: 201 })
  } catch (error) {
    console.error('Error al crear superadmin:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}

