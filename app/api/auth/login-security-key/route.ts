import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { createSession } from '@/lib/auth/session'
import { generateSessionLabel, getClientIP } from '@/lib/auth/request-helpers'
import {
  checkSecurityKeyBlock,
  recordSecurityKeyFailure,
  clearSecurityKeyAttempts
} from '@/lib/auth/security-key-rate-limit'

/**
 * POST /api/auth/login-security-key
 * Login alternativo usando clave de seguridad del tenant
 * Solo funciona para el OWNER del tenant
 * Rate limiting: máximo 5 intentos fallidos, bloqueo de 10 minutos
 */
export async function POST(req: NextRequest) {
  try {
    const { securityKey, rememberMe } = await req.json()

    if (!securityKey || typeof securityKey !== 'string') {
      return NextResponse.json(
        { error: 'La clave de seguridad es requerida' },
        { status: 400 }
      )
    }

    // Obtener IP del cliente
    const ip = getClientIP(req)

    // Verificar si la IP está bloqueada
    const blockStatus = await checkSecurityKeyBlock(ip)
    if (!blockStatus) {
      return NextResponse.json(
        { error: 'Error al verificar bloqueo de seguridad' },
        { status: 500 }
      )
    }

    if (blockStatus.isBlocked && blockStatus.blockedUntil) {
      const minutesRemaining = Math.ceil(
        (blockStatus.blockedUntil.getTime() - Date.now()) / (1000 * 60)
      )
      return NextResponse.json(
        {
          error: 'Demasiados intentos fallidos. Tu acceso está bloqueado temporalmente.',
          blockedUntil: blockStatus.blockedUntil.toISOString(),
          minutesRemaining,
          message: `Debes esperar ${minutesRemaining} minuto(s) antes de intentar nuevamente.`
        },
        { status: 429 } // Too Many Requests
      )
    }

    // Normalizar la clave (quitar espacios, convertir a mayúsculas)
    const normalizedKey = securityKey.trim().toUpperCase()

    // Validar formato básico de la clave (opcional, para evitar consultas innecesarias)
    if (!/^[A-Z0-9]{4}(-[A-Z0-9]{4}){7}$/.test(normalizedKey)) {
      // Formato inválido, registrar intento fallido
      const failureResult = await recordSecurityKeyFailure(ip)
      return NextResponse.json(
        {
          error: 'Clave de seguridad inválida',
          attemptsRemaining: failureResult.attemptsRemaining,
          ...(failureResult.isBlocked && {
            blockedUntil: failureResult.blockedUntil?.toISOString(),
            message: 'Demasiados intentos fallidos. Tu acceso ha sido bloqueado por 10 minutos.'
          })
        },
        { status: 401 }
      )
    }

    // Buscar tenant por clave de seguridad
    const tenant = await prisma.tenant.findUnique({
      where: { securityKey: normalizedKey },
      include: {
        owner: true
      }
    })

    if (!tenant) {
      // Clave inválida, registrar intento fallido
      const failureResult = await recordSecurityKeyFailure(ip)
      return NextResponse.json(
        {
          error: 'Clave de seguridad inválida',
          attemptsRemaining: failureResult.attemptsRemaining,
          ...(failureResult.isBlocked && {
            blockedUntil: failureResult.blockedUntil?.toISOString(),
            message: 'Demasiados intentos fallidos. Tu acceso ha sido bloqueado por 10 minutos.'
          })
        },
        { status: 401 }
      )
    }

    // Verificar que el tenant esté activo
    if (tenant.status !== 'ACTIVE') {
      // No registrar como intento fallido si el tenant está inactivo (es un error de estado, no de clave)
      return NextResponse.json(
        { error: 'El tenant está inactivo. Contacta al soporte.' },
        { status: 403 }
      )
    }

    // Verificar que tenga un owner
    if (!tenant.owner || !tenant.ownerUserId) {
      return NextResponse.json(
        { error: 'El tenant no tiene un propietario asignado' },
        { status: 404 }
      )
    }

    // Verificar que el owner esté activo
    if (tenant.owner.status !== 'ACTIVE') {
      return NextResponse.json(
        { error: 'La cuenta del propietario está inactiva' },
        { status: 403 }
      )
    }

    // Buscar el TenantUser correspondiente al owner
    const tenantUser = await prisma.tenantUser.findFirst({
      where: {
        tenantId: tenant.id,
        email: tenant.owner.email
      }
    })

    if (!tenantUser) {
      return NextResponse.json(
        { error: 'No se encontró el usuario del tenant. Contacta al soporte.' },
        { status: 404 }
      )
    }

    // Login exitoso: limpiar intentos fallidos
    await clearSecurityKeyAttempts(ip)

    // Crear sesión para el tenant user
    const userAgent = req.headers.get('user-agent')
    const sessionLabel = generateSessionLabel(userAgent)

    const session = await createSession({
      scope: 'TENANT',
      subjectId: tenantUser.id,
      userAgent,
      ip,
      label: sessionLabel,
      isPersistent: rememberMe ?? false,
    })

    // Log de acceso por clave de seguridad (para auditoría)
    console.log('[SecurityKeyLogin]', {
      tenantId: tenant.id,
      tenantName: tenant.name,
      ownerEmail: tenant.owner.email,
      ip,
      userAgent: userAgent?.substring(0, 100)
    })

    return NextResponse.json({
      ok: true,
      scope: 'TENANT',
      sessionId: session.id,
      tenantId: tenant.id,
      tenantName: tenant.name,
      user: {
        email: tenantUser.email,
        displayName: tenantUser.displayName,
      }
    })

  } catch (error) {
    console.error('[SecurityKeyLogin] Error:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}
