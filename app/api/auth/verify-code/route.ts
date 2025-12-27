import { NextRequest, NextResponse } from 'next/server'
import { AuthScope } from '@prisma/client'
import { verifyLoginCode } from '@/lib/auth/otp'
import { createSession } from '@/lib/auth/session'
import { prisma } from '@/lib/prisma'
import { generateSessionLabel, getClientIP } from '@/lib/auth/request-helpers'
import {
  checkCodeVerificationBlock,
  recordCodeVerificationFailure,
  clearCodeVerificationAttempts
} from '@/lib/auth/code-verification-rate-limit'
import crypto from 'crypto'

/**
 * POST /api/auth/verify-code
 * Verifica código de login con rate limiting
 * Rate limiting: máximo 5 intentos fallidos por IP+email, bloqueo de 10 minutos
 */
export async function POST(req: NextRequest) {
  const { email, code, label, rememberMe } = await req.json()

  // Validar que se proporcionen email y código
  if (!email || !code) {
    return NextResponse.json(
      { error: 'Email y código son requeridos' },
      { status: 400 }
    )
  }

  // Normalizar email
  const normalizedEmail = email.trim().toLowerCase()
  const ip = getClientIP(req)

  // Verificar si hay bloqueo activo
  const blockStatus = await checkCodeVerificationBlock(ip, normalizedEmail)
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

  // Verificar código temporal - IMPORTANTE: validar que el código pertenezca al email específico
  const tempCode = await prisma.loginCode.findFirst({
    where: {
      code,
      email: normalizedEmail, // ← VULNERABILIDAD CRÍTICA CORREGIDA: validar que el código pertenezca al email
      type: 'PLATFORM',
      consumedAt: null,
      expiresAt: { gt: new Date() }
    },
    orderBy: { expiresAt: 'desc' }
  })

  if (!tempCode) {
    // Código inválido, registrar intento fallido
    const failureResult = await recordCodeVerificationFailure(ip, normalizedEmail)
    return NextResponse.json(
      {
        error: 'Código inválido o expirado',
        attemptsRemaining: failureResult.attemptsRemaining,
        ...(failureResult.isBlocked && {
          blockedUntil: failureResult.blockedUntil?.toISOString(),
          message: 'Demasiados intentos fallidos. Tu acceso ha sido bloqueado por 10 minutos.'
        })
      },
      { status: 401 }
    )
  }

  // VALIDACIÓN ADICIONAL DE SEGURIDAD: Verificar que el email del código coincida exactamente
  // (normalizar el email del código por si acaso hay inconsistencias en la BD)
  const codeEmailNormalized = (tempCode.email || '').trim().toLowerCase()
  if (codeEmailNormalized !== normalizedEmail) {
    console.error(`[SECURITY] Email mismatch en código: esperado "${normalizedEmail}", encontrado "${tempCode.email}"`)
    const failureResult = await recordCodeVerificationFailure(ip, normalizedEmail)
    return NextResponse.json(
      {
        error: 'Código inválido o expirado',
        attemptsRemaining: failureResult.attemptsRemaining,
      },
      { status: 401 }
    )
  }

  // Código válido: limpiar intentos fallidos y marcar como consumido
  await clearCodeVerificationAttempts(ip, normalizedEmail)
  await prisma.loginCode.update({
    where: { id: tempCode.id },
    data: { consumedAt: new Date() }
  })

  // Buscar usuario en PLATFORM - CRÍTICO: usar normalizedEmail para evitar problemas de seguridad
  const platformUser = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    include: {
      ownedTenants: {
        include: {
          tenantUsers: {
            where: { email: normalizedEmail }
          }
        }
      }
    }
  })

  if (platformUser) {
    const userAgent = req.headers.get('user-agent')
    const ip = getClientIP(req)
    const sessionLabel = label || generateSessionLabel(userAgent)

    // Si el usuario es OWNER de un tenant, crear sesión TENANT automáticamente
    if (platformUser.ownedTenants.length > 0) {
      const tenant = platformUser.ownedTenants[0] // Usar el primer tenant
      const tenantUser = tenant.tenantUsers[0]

      if (tenantUser) {
        const session = await createSession({
          scope: 'TENANT',
          subjectId: tenantUser.id,
          userAgent,
          ip,
          label: sessionLabel,
          isPersistent: rememberMe ?? false,
        })

        return NextResponse.json({
          ok: true,
          scope: 'TENANT',
          sessionId: session.id,
          tenantId: tenant.id,
          tenantName: tenant.name,
          user: {
            email: platformUser.email,
            displayName: platformUser.displayName,
          }
        })
      }
    }

    // Si no es OWNER o no tiene tenant, crear sesión PLATFORM
    const session = await createSession({
      scope: 'PLATFORM',
      subjectId: platformUser.id,
      userAgent,
      ip,
      label: sessionLabel,
      isPersistent: rememberMe ?? false,
    })

    return NextResponse.json({
      ok: true,
      scope: 'PLATFORM',
      sessionId: session.id,
      user: {
        email: platformUser.email,
        displayName: platformUser.displayName,
      }
    })
  }

  // Buscar en TENANT - CRÍTICO: usar normalizedEmail para evitar problemas de seguridad
  const tenantUsers = await prisma.tenantUser.findMany({
    where: { email: normalizedEmail },
    include: { tenant: true }
  })

  if (tenantUsers.length > 0) {
    // Si hay múltiples tenants, usar el primero o permitir selección
    const tenantUser = tenantUsers[0]
    const userAgent = req.headers.get('user-agent')
    const ip = getClientIP(req)
    const sessionLabel = label || generateSessionLabel(userAgent)

    const session = await createSession({
      scope: 'TENANT',
      subjectId: tenantUser.id,
      userAgent,
      ip,
      label: sessionLabel,
      isPersistent: rememberMe ?? false,
    })

    return NextResponse.json({
      ok: true,
      scope: 'TENANT',
      sessionId: session.id,
      tenantId: tenantUser.tenantId,
      tenantName: tenantUser.tenant.name,
      user: {
        email: tenantUser.email,
        displayName: tenantUser.displayName,
      }
    })
  }

  // Email no existe - necesita registro
  // CRÍTICO: Solo llegar aquí si NO se encontró el usuario en PLATFORM ni en TENANT
  // Esto previene acceso no autorizado a tenants
  const tempToken = crypto.randomUUID()
  // Guardar token temporal por 30 minutos
  await prisma.loginCode.create({
    data: {
      type: 'PLATFORM',
      code: tempToken,
      email: normalizedEmail, // Guardar el email normalizado en el token temporal
      expiresAt: new Date(Date.now() + 30 * 60 * 1000),
      userId: null,
      tenantUserId: null
    }
  })

  return NextResponse.json({
    needsRegistration: true,
    tempToken,
    email: normalizedEmail
  })
}


