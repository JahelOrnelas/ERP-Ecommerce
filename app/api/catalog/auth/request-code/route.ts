import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { createLoginCode } from '@/lib/auth/otp'
import { sendLoginCodeEmail } from '@/lib/email/sendLoginCode'
import { AuthScope } from '@prisma/client'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { email, subdomain } = body

    if (!email || !subdomain) {
      return NextResponse.json(
        { ok: false, error: 'Email y subdomain son requeridos' },
        { status: 400 }
      )
    }

    // Validar formato de email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(email)) {
      return NextResponse.json(
        { ok: false, error: 'Formato de email inválido' },
        { status: 400 }
      )
    }

    // Buscar el catálogo por subdomain
    const catalog = await prisma.onlineCatalog.findUnique({
      where: { subdomain: subdomain.toLowerCase() },
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
          }
        }
      }
    })

    if (!catalog || !catalog.isActive) {
      return NextResponse.json(
        { ok: false, error: 'Catálogo no encontrado o inactivo' },
        { status: 404 }
      )
    }

    // Normalizar email
    const normalizedEmail = email.trim().toLowerCase()

    // Crear código de login usando la función correcta
    const { created, code } = await createLoginCode({
      email: normalizedEmail,
      scope: 'CATALOG' as AuthScope,
      tenantId: catalog.tenantId,
      ttlMinutes: 10,
    })

    // Enviar email con código
    const emailResult = await sendLoginCodeEmail(email, code)

    if (!emailResult.success) {
      console.error('Error al enviar email:', emailResult.error)
      return NextResponse.json(
        { ok: false, error: 'Error al enviar código de verificación por email' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      ok: true,
      message: 'Código enviado exitosamente',
    })
  } catch (error) {
    console.error('Error en request-code:', error)
    return NextResponse.json(
      { ok: false, error: 'Error al enviar código de verificación' },
      { status: 500 }
    )
  }
}
