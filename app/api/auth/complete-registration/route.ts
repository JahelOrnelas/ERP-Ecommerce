import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { createSession } from '@/lib/auth/session'
import { generateSessionLabel, getClientIP } from '@/lib/auth/request-helpers'
import { seedNewTenant } from '@/lib/tenant/tenant-seeds'
import { initializeTrial } from '@/lib/subscription/trial'
import { generateSecurityKey } from '@/lib/auth/otp'

export async function POST(req: NextRequest) {
  try {
    const { tempToken, fullName, companyName, phone, rememberMe } = await req.json()

    // Validaciones básicas
    if (!tempToken || !fullName || !companyName) {
      return NextResponse.json(
        { error: 'Faltan datos requeridos: token, nombre completo y nombre de empresa' },
        { status: 400 }
      )
    }

    // Verificar token temporal
    const tempCode = await prisma.loginCode.findFirst({
      where: {
        code: tempToken,
        type: 'PLATFORM',
        consumedAt: null,
        expiresAt: { gt: new Date() }
      }
    })

    if (!tempCode) {
      return NextResponse.json(
        { error: 'Token inválido o expirado' },
        { status: 401 }
      )
    }

    // Marcar token como consumido
    await prisma.loginCode.update({
      where: { id: tempCode.id },
      data: { consumedAt: new Date() }
    })

    // Normalizar email - CRÍTICO para seguridad y consistencia
    const normalizedEmail = (tempCode.email || '').trim().toLowerCase()
    if (!normalizedEmail) {
      return NextResponse.json(
        { error: 'Email no válido en el token' },
        { status: 400 }
      )
    }

    // Crear User (Owner) - guardar email normalizado
    const user = await prisma.user.create({
      data: {
        email: normalizedEmail,
        displayName: fullName,
        isSuperAdmin: false,
        status: 'ACTIVE'
      }
    })

    // Generar clave de seguridad única
    let securityKey = generateSecurityKey()

    // Asegurar que la clave sea única (muy raro que se repita, pero por seguridad)
    let existingTenant = await prisma.tenant.findUnique({ where: { securityKey } })
    while (existingTenant) {
      securityKey = generateSecurityKey()
      existingTenant = await prisma.tenant.findUnique({ where: { securityKey } })
    }

    // Crear Tenant con clave de seguridad
    const tenant = await prisma.tenant.create({
      data: {
        name: companyName.toLowerCase().replace(/\s+/g, '-'),
        status: 'ACTIVE',
        ownerUserId: user.id,
        securityKey
      }
    })

    // Inicializar periodo de prueba (configura trialEndsAt)
    try {
      await initializeTrial(tenant.id)
      console.log(`✅ Trial inicializado para tenant ${tenant.id}`)
    } catch (error) {
      console.error('Error inicializando trial:', error)
      // No fallar el registro si el trial falla, pero logear el error
    }

    // Inicializar datos por defecto del tenant (sucursal principal y cliente público general)
    // El seed crea TenantUser automáticamente si hay un owner
    try {
      await seedNewTenant(tenant.id, companyName)
      console.log(`✅ Seed completado para tenant ${tenant.id}`)
    } catch (error) {
      console.error('Error inicializando datos del tenant:', error)
      // No fallar el registro si el seed falla, pero logear el error
      // Continuar con la creación manual del TenantUser si el seed falló
    }

    // Obtener o crear TenantUser (el seed ya lo crea, pero verificamos por si acaso)
    let tenantUser = await prisma.tenantUser.findFirst({
      where: {
        tenantId: tenant.id,
        email: user.email
      }
    })

    // Si no existe (el seed falló), crearlo manualmente
    if (!tenantUser) {
      console.log(`⚠️ TenantUser no encontrado, creando manualmente para ${user.email}`)
      tenantUser = await prisma.tenantUser.create({
        data: {
          tenantId: tenant.id,
          email: user.email,
          displayName: fullName,
          status: 'ACTIVE',
          allBranches: true // El owner tiene acceso a todas las sucursales
        }
      })
    }

    // El rol OWNER ya fue creado por el seed, obtenerlo
    let ownerRole = await prisma.tenantRole.findFirst({
      where: {
        tenantId: tenant.id,
        name: 'OWNER'
      }
    })

    // Si el rol OWNER no existe, crearlo manualmente (el seed falló)
    if (!ownerRole) {
      console.log(`⚠️ Rol OWNER no encontrado, creando manualmente para tenant ${tenant.id}`)
      ownerRole = await prisma.tenantRole.create({
        data: {
          tenantId: tenant.id,
          name: 'OWNER'
        }
      })
    }

    // Verificar si el rol ya está asignado antes de asignarlo
    const existingRoleAssignment = await prisma.tenantUserRole.findFirst({
      where: {
        tenantId: tenant.id,
        tenantUserId: tenantUser.id,
        tenantRoleId: ownerRole.id
      }
    })

    // Asignar rol OWNER al owner solo si no está asignado
    if (!existingRoleAssignment) {
      await prisma.tenantUserRole.create({
        data: {
          tenantId: tenant.id,
          tenantUserId: tenantUser.id,
          tenantRoleId: ownerRole.id
        }
      })
      console.log(`✅ Rol OWNER asignado a TenantUser ${tenantUser.email}`)
    } else {
      console.log(`ℹ️ Rol OWNER ya estaba asignado a TenantUser ${tenantUser.email}`)
    }

    // Crear sesión como TENANT user (OWNER debe tener acceso directo al tenant)
    const userAgent = req.headers.get('user-agent')
    const ip = getClientIP(req)
    const sessionLabel = generateSessionLabel(userAgent)

    let session
    try {
      session = await createSession({
        scope: 'TENANT',
        subjectId: tenantUser.id, // Usar tenantUser.id en lugar de user.id
        userAgent,
        ip,
        label: `${sessionLabel} - ${companyName} (Owner)`,
        isPersistent: rememberMe ?? false
      })
      console.log(`✅ Sesión creada: ${session.id}`)
    } catch (sessionError) {
      console.error('Error creando sesión:', sessionError)
      // Aunque falle la sesión, el tenant fue creado exitosamente
      // Retornar éxito pero sin sesión (el usuario tendrá que iniciar sesión manualmente)
      return NextResponse.json({
        ok: true,
        scope: 'TENANT',
        sessionId: null,
        warning: 'Tu cuenta fue creada exitosamente, pero hubo un problema al iniciar sesión. Por favor inicia sesión manualmente.',
        user: {
          id: tenantUser.id,
          email: tenantUser.email,
          displayName: tenantUser.displayName
        },
        tenant: {
          id: tenant.id,
          name: tenant.name
        }
      }, { status: 201 })
    }

    return NextResponse.json({
      ok: true,
      scope: 'TENANT',
      sessionId: session.id,
      user: {
        id: tenantUser.id, // Retornar tenantUser.id
        email: tenantUser.email,
        displayName: tenantUser.displayName
      },
      tenant: {
        id: tenant.id,
        name: tenant.name
      }
    }, { status: 201 })

  } catch (error) {
    console.error('Error completo en complete-registration:', error)

    // Retornar error con mensaje informativo
    return NextResponse.json(
      {
        error: 'Error al completar el registro. Si tu cuenta fue creada exitosamente, puedes intentar iniciar sesión manualmente.',
        details: process.env.NODE_ENV === 'development' ? (error instanceof Error ? error.message : String(error)) : undefined
      },
      { status: 500 }
    )
  }
}
