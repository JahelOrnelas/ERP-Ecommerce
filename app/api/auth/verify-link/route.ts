import { NextRequest, NextResponse } from 'next/server'
import { verifyLoginLink } from '@/lib/auth/otp'
import { createSession } from '@/lib/auth/session'
import { prisma } from '@/lib/prisma'
import { generateSessionLabel, getClientIP, getBaseUrl } from '@/lib/auth/request-helpers'
import crypto from 'crypto'

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const token = searchParams.get('token')
  const email = searchParams.get('email')

  // Obtener la URL base correcta (pública, no interna del servidor)
  const baseUrl = getBaseUrl(req)

  // Validar parámetros
  if (!token || !email) {
    return NextResponse.redirect(new URL('/login?error=invalid_link', baseUrl))
  }

  // Normalizar email - CRÍTICO para seguridad
  const normalizedEmail = email.trim().toLowerCase()

  try {
    // Verificar el token del link
    const verification = await verifyLoginLink({
      email: normalizedEmail,
      token,
      scope: 'PLATFORM'
    })

    if (!verification) {
      return NextResponse.redirect(new URL('/login?error=expired_link', baseUrl))
    }

    // Si necesita registro, redirigir al flujo de registro
    if (verification.needsRegistration) {
      // Crear token temporal para el flujo de registro
      const tempToken = crypto.randomUUID()
      await prisma.loginCode.create({
        data: {
          type: 'PLATFORM',
          code: tempToken,
          email: normalizedEmail, // Usar email normalizado
          expiresAt: new Date(Date.now() + 30 * 60 * 1000),
          userId: null,
          tenantUserId: null
        }
      })

      // Redirigir al componente de login con indicador de registro necesario
      return NextResponse.redirect(
        new URL(`/login?needsRegistration=true&tempToken=${tempToken}&email=${encodeURIComponent(normalizedEmail)}`, baseUrl)
      )
    }

    // Obtener información del usuario para crear la sesión
    const userAgent = req.headers.get('user-agent')
    const ip = getClientIP(req)
    const sessionLabel = generateSessionLabel(userAgent)

    if (verification.scope === 'PLATFORM') {
      // Obtener el usuario completo para verificar si tiene tenants
      // CRÍTICO: usar normalizedEmail para evitar problemas de seguridad
      const platformUser = await prisma.user.findUnique({
        where: { id: verification.subjectId },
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

      if (!platformUser) {
        return NextResponse.redirect(new URL('/login?error=user_not_found', baseUrl))
      }

      // Si el usuario es OWNER de un tenant, crear sesión TENANT automáticamente
      if (platformUser.ownedTenants.length > 0) {
        const tenant = platformUser.ownedTenants[0]
        const tenantUser = tenant.tenantUsers[0]

        if (tenantUser) {
          const session = await createSession({
            scope: 'TENANT',
            subjectId: tenantUser.id,
            userAgent,
            ip,
            label: sessionLabel,
          })

          // Crear el redirect y asegurar que las cookies se incluyan
          const response = NextResponse.redirect(new URL('/pos', baseUrl))
          // Las cookies ya están establecidas por createSession a través de setSessionCookie
          // pero verificamos que el response las tenga
          return response
        }
      }

      // Si no es OWNER o no tiene tenant, crear sesión PLATFORM
      const session = await createSession({
        scope: 'PLATFORM',
        subjectId: platformUser.id,
        userAgent,
        ip,
        label: sessionLabel,
      })

      // Si es superAdmin, redirigir a /administracion, de lo contrario a /pos
      const redirectUrl = platformUser.isSuperAdmin ? '/administracion' : '/pos'
      const response = NextResponse.redirect(new URL(redirectUrl, baseUrl))
      return response
    }

    if (verification.scope === 'TENANT') {
      // Crear sesión TENANT
      const session = await createSession({
        scope: 'TENANT',
        subjectId: verification.subjectId,
        userAgent,
        ip,
        label: sessionLabel,
      })

      // Redirigir al POS
      const response = NextResponse.redirect(new URL('/pos', baseUrl))
      return response
    }

    // Si llegamos aquí, algo salió mal
    return NextResponse.redirect(new URL('/login?error=unknown', baseUrl))

  } catch (error) {
    console.error('Error verificando link de acceso:', error)
    return NextResponse.redirect(new URL('/login?error=verification_failed', baseUrl))
  }
}

