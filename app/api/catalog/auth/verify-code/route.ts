import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { createCatalogSession } from '@/lib/auth/catalog-session'
import { setCatalogSessionCookie } from '@/lib/auth/cookies'
import { AuthScope } from '@prisma/client'
import {
  checkCodeVerificationBlock,
  recordCodeVerificationFailure,
  clearCodeVerificationAttempts
} from '@/lib/auth/code-verification-rate-limit'
import { getClientIP } from '@/lib/auth/request-helpers'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { email, code, subdomain, rememberMe = false } = body

    if (!email || !code || !subdomain) {
      return NextResponse.json(
        { ok: false, error: 'Email, c?digo y subdomain son requeridos' },
        { status: 400 }
      )
    }

    // Normalizar email
    const normalizedEmail = email.trim().toLowerCase()
    const ip = getClientIP(request)

    // Buscar el cat?logo por subdomain
    const catalog = await prisma.onlineCatalog.findUnique({
      where: { subdomain: subdomain.toLowerCase() },
      select: {
        tenantId: true,
        isActive: true,
        contactEmail: true,
        contactPhone: true,
      }
    })

    if (!catalog || !catalog.isActive) {
      return NextResponse.json(
        { ok: false, error: 'Cat?logo no encontrado o inactivo' },
        { status: 404 }
      )
    }

    // Verificar si hay bloqueo activo
    const blockStatus = await checkCodeVerificationBlock(ip, normalizedEmail)
    if (!blockStatus) {
      return NextResponse.json(
        { ok: false, error: 'Error al verificar bloqueo de seguridad' },
        { status: 500 }
      )
    }

    if (blockStatus.isBlocked && blockStatus.blockedUntil) {
      const minutesRemaining = Math.ceil(
        (blockStatus.blockedUntil.getTime() - Date.now()) / (1000 * 60)
      )
      return NextResponse.json(
        {
          ok: false,
          error: 'Demasiados intentos fallidos. Tu acceso est? bloqueado temporalmente.',
          blockedUntil: blockStatus.blockedUntil.toISOString(),
          minutesRemaining,
          message: `Debes esperar ${minutesRemaining} minuto(s) antes de intentar nuevamente.`
        },
        { status: 429 } // Too Many Requests
      )
    }

    // Verificar c?digo - IMPORTANTE: validar que el c?digo pertenezca al email espec?fico
    const loginCode = await prisma.loginCode.findFirst({
      where: {
        type: 'CATALOG' as AuthScope,
        code: code,
        email: normalizedEmail, // Validar que el c?digo pertenezca al email
        consumedAt: null,
        expiresAt: { gt: new Date() }
      },
      orderBy: { expiresAt: 'desc' }
    })

    if (!loginCode) {
      // C?digo inv?lido, registrar intento fallido
      const failureResult = await recordCodeVerificationFailure(ip, normalizedEmail)
      return NextResponse.json(
        {
          ok: false,
          error: 'C?digo inv?lido o expirado',
          attemptsRemaining: failureResult.attemptsRemaining,
          ...(failureResult.isBlocked && {
            blockedUntil: failureResult.blockedUntil?.toISOString(),
            message: 'Demasiados intentos fallidos. Tu acceso ha sido bloqueado por 10 minutos.'
          })
        },
        { status: 401 }
      )
    }

    // VALIDACI?N ADICIONAL DE SEGURIDAD: Verificar que el email del c?digo coincida exactamente
    const codeEmailNormalized = (loginCode.email || '').trim().toLowerCase()
    if (codeEmailNormalized !== normalizedEmail) {
      console.error(`[SECURITY] Email mismatch en c?digo: esperado "${normalizedEmail}", encontrado "${loginCode.email}"`)
      const failureResult = await recordCodeVerificationFailure(ip, normalizedEmail)
      return NextResponse.json(
        {
          ok: false,
          error: 'C?digo inv?lido o expirado',
          attemptsRemaining: failureResult.attemptsRemaining,
        },
        { status: 401 }
      )
    }

    // Buscar Customer (incluyendo eliminados para validación)
    let customer = await prisma.customer.findFirst({
      where: {
        tenantId: catalog.tenantId,
        email: email.toLowerCase(),
      },
      include: {
        auth: true,
      }
    })

    // Si existe pero está eliminado, retornar error con datos de contacto
    if (customer && customer.deletedAt) {
      return NextResponse.json(
        {
          ok: false,
          error: 'Cuenta eliminada',
          message: 'Lo sentimos, pero esta cuenta ha sido eliminada. Para recuperarla, es necesario contactar con un administrador.',
          contactEmail: catalog.contactEmail,
          contactPhone: catalog.contactPhone,
        },
        { status: 403 }
      )
    }

    // Si no existe el customer, crearlo
    if (!customer) {
      customer = await prisma.customer.create({
        data: {
          tenantId: catalog.tenantId,
          name: email.split('@')[0], // Nombre temporal del email
          email: email.toLowerCase(),
        },
        include: {
          auth: true,
        }
      })
    }

    // Si el customer no tiene auth, crearlo
    let customerAuth = customer.auth
    if (!customerAuth) {
      customerAuth = await prisma.customerAuth.create({
        data: {
          customerId: customer.id,
          lastLoginAt: new Date(),
        }
      })
    } else {
      // Actualizar lastLoginAt
      await prisma.customerAuth.update({
        where: { id: customerAuth.id },
        data: { lastLoginAt: new Date() }
      })
    }

    // C?digo v?lido: limpiar intentos fallidos y marcar como consumido
    await clearCodeVerificationAttempts(ip, normalizedEmail)
    await prisma.loginCode.update({
      where: { id: loginCode.id },
      data: {
        consumedAt: new Date(),
        customerAuthId: customerAuth.id,
      }
    })

    // Crear sesión
    const userAgent = request.headers.get('user-agent') || undefined

    const { token } = await createCatalogSession({
      customerAuthId: customerAuth.id,
      userAgent,
      ip,
      isPersistent: rememberMe,
    })

    // Establecer cookie
    await setCatalogSessionCookie(token, rememberMe)

    // Retornar customer
    const customerWithTenant = await prisma.customer.findUnique({
      where: { id: customer.id },
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
          }
        }
      }
    })

    // Nota: La sincronización de actividades desde localStorage se hace en el cliente
    // después de recibir esta respuesta, ya que el cliente tiene acceso al localStorage

    return NextResponse.json({
      ok: true,
      customer: {
        id: customerWithTenant!.id,
        name: customerWithTenant!.name,
        email: customerWithTenant!.email,
        phone: customerWithTenant!.phone,
        tenantId: customerWithTenant!.tenantId,
        tenantName: customerWithTenant!.tenant.name,
      }
    })
  } catch (error) {
    console.error('Error en verify-code:', error)
    return NextResponse.json(
      { ok: false, error: 'Error al verificar c?digo' },
      { status: 500 }
    )
  }
}
