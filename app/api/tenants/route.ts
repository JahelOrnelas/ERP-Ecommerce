import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { seedNewTenant } from '@/lib/tenant/tenant-seeds'
import { generateSecurityKey } from '@/lib/auth/otp'

// GET /api/tenants - Listar todos los tenants
export async function GET() {
  try {
    const tenants = await prisma.tenant.findMany({
      select: {
        id: true,
        name: true,
        status: true,
        ownerUserId: true,
        hasUnlimitedAccess: true,
        createdAt: true,
        updatedAt: true,
        owner: {
          select: {
            id: true,
            email: true,
            displayName: true
          }
        },
        onlineCatalog: {
          select: {
            subdomain: true,
            isActive: true
          }
        },
        subscriptions: {
          where: {
            status: 'ACTIVE'
          },
          select: {
            id: true,
            isLifetime: true,
            plan: {
              select: {
                id: true,
                name: true,
                code: true
              }
            }
          },
          take: 1,
          orderBy: {
            createdAt: 'desc'
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    })

    // Obtener conteo de tickets pendientes por tenant
    const tenantIds = tenants.map(t => t.id)
    const pendingTicketsCounts = await prisma.supportTicket.groupBy({
      by: ['tenantId'],
      where: {
        tenantId: {
          in: tenantIds
        },
        status: {
          in: ['OPEN', 'IN_PROGRESS']
        }
      },
      _count: {
        id: true
      }
    })

    // Crear un mapa de tenantId -> count
    const ticketsCountMap = new Map(
      pendingTicketsCounts.map(item => [item.tenantId, item._count.id])
    )

    // Mapear los tenants para incluir el conteo de tickets pendientes
    const tenantsWithTickets = tenants.map(tenant => ({
      ...tenant,
      pendingTicketsCount: ticketsCountMap.get(tenant.id) || 0
    }))

    return NextResponse.json({ tenants: tenantsWithTickets })
  } catch (error) {
    console.error('Error al obtener tenants:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}

// POST /api/tenants - Crear nuevo tenant
export async function POST(req: NextRequest) {
  try {
    const {
      name,
      companyName,
      subdomain,
      status,
      ownerEmail,
      ownerPhone,
      ownerDisplayName,
      hasUnlimitedAccess,
      planId,
      isLifetimePlan,
      branding
    } = await req.json()

    // Validaciones
    if (!name || !companyName) {
      return NextResponse.json(
        { error: 'El nombre del tenant y el nombre de la empresa son requeridos' },
        { status: 400 }
      )
    }

    if (!ownerEmail || !ownerDisplayName) {
      return NextResponse.json(
        { error: 'El correo y nombre del propietario son requeridos' },
        { status: 400 }
      )
    }

    // Validar formato de email
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ownerEmail)) {
      return NextResponse.json(
        { error: 'El correo del propietario no tiene un formato válido' },
        { status: 400 }
      )
    }

    if (status && !['ACTIVE', 'INACTIVE'].includes(status)) {
      return NextResponse.json(
        { error: 'El estado debe ser ACTIVE o INACTIVE' },
        { status: 400 }
      )
    }

    // Validar plan si se proporciona
    if (planId) {
      const plan = await prisma.plan.findUnique({
        where: { id: planId }
      })

      if (!plan) {
        return NextResponse.json(
          { error: 'El plan especificado no existe' },
          { status: 400 }
        )
      }
    }

    // Validar subdominio si se proporciona
    if (subdomain) {
      const subdomainRegex = /^[a-z0-9-]+$/
      if (!subdomainRegex.test(subdomain)) {
        return NextResponse.json(
          { error: 'El subdominio solo puede contener letras minúsculas, números y guiones' },
          { status: 400 }
        )
      }

      // Verificar que el subdominio no esté en uso
      const existingCatalog = await prisma.onlineCatalog.findUnique({
        where: { subdomain }
      })

      if (existingCatalog) {
        return NextResponse.json(
          { error: 'El subdominio ya está en uso' },
          { status: 400 }
        )
      }
    }

    // Validar colores hex si se proporcionan
    if (branding) {
      if (branding.primaryColor && !/^#[0-9A-Fa-f]{6}$/.test(branding.primaryColor)) {
        return NextResponse.json(
          { error: 'El color primario debe estar en formato hexadecimal (#RRGGBB)' },
          { status: 400 }
        )
      }
      if (branding.secondaryColor && !/^#[0-9A-Fa-f]{6}$/.test(branding.secondaryColor)) {
        return NextResponse.json(
          { error: 'El color secundario debe estar en formato hexadecimal (#RRGGBB)' },
          { status: 400 }
        )
      }
    }

    // Normalizar email del owner - CRÍTICO para seguridad y consistencia
    const normalizedOwnerEmail = ownerEmail.trim().toLowerCase()

    // Verificar que el email del owner no esté ya en uso
    const existingUser = await prisma.user.findUnique({
      where: { email: normalizedOwnerEmail }
    })

    if (existingUser) {
      return NextResponse.json(
        { error: 'El correo del propietario ya está en uso' },
        { status: 400 }
      )
    }

    // Usar transacción para asegurar consistencia
    const result = await prisma.$transaction(async (tx) => {
      // Crear el usuario owner primero - guardar email normalizado
      const owner = await tx.user.create({
        data: {
          email: normalizedOwnerEmail,
          displayName: ownerDisplayName,
          isSuperAdmin: false,
          status: 'ACTIVE'
        }
      })

      // Generar clave de seguridad única
      let securityKey = generateSecurityKey()

      // Asegurar que la clave sea única (muy raro que se repita, pero por seguridad)
      let existingTenant = await tx.tenant.findUnique({ where: { securityKey } })
      while (existingTenant) {
        securityKey = generateSecurityKey()
        existingTenant = await tx.tenant.findUnique({ where: { securityKey } })
      }

      // Crear el tenant con el owner y clave de seguridad
      const tenant = await tx.tenant.create({
        data: {
          name,
          status: status || 'ACTIVE',
          ownerUserId: owner.id,
          hasUnlimitedAccess: hasUnlimitedAccess || false,
          securityKey
        }
      })

      // Crear suscripción si se proporciona planId
      if (planId) {
        const plan = await tx.plan.findUnique({
          where: { id: planId }
        })

        if (plan) {
          // Calcular fechas para plan vitalicio (100 años en el futuro) o normal (1 año)
          const startDate = new Date()
          const endDate = new Date()
          if (isLifetimePlan) {
            endDate.setFullYear(endDate.getFullYear() + 100)
          } else {
            endDate.setFullYear(endDate.getFullYear() + 1)
          }

          await tx.subscription.create({
            data: {
              tenantId: tenant.id,
              planId: plan.id,
              status: 'ACTIVE',
              startDate,
              endDate,
              isLifetime: isLifetimePlan || false,
              // No incluir stripeSubscriptionId ni stripeCustomerId para planes vitalicios
            }
          })
          console.log(`✅ Suscripción ${isLifetimePlan ? 'vitalicia' : ''} creada para tenant ${tenant.id}`)
        }
      } else if (!hasUnlimitedAccess) {
        // Inicializar periodo de prueba solo si no tiene plan ni unlimited
        try {
          const { initializeTrial } = await import('@/lib/subscription/trial')
          await initializeTrial(tenant.id)
          console.log(`✅ Trial inicializado para tenant ${tenant.id}`)
        } catch (error) {
          console.error('Error inicializando trial:', error)
        }
      }

      // Crear branding si se proporciona
      if (branding) {
        await tx.tenantBranding.upsert({
          where: { tenantId: tenant.id },
          create: {
            tenantId: tenant.id,
            pageTitle: branding.pageTitle || null,
            faviconUrl: branding.faviconUrl || null,
            logoUrl: branding.logoUrl || null,
            primaryColor: branding.primaryColor || '#0ea5e9',
            secondaryColor: branding.secondaryColor || '#64748b'
          },
          update: {
            pageTitle: branding.pageTitle || null,
            faviconUrl: branding.faviconUrl || null,
            logoUrl: branding.logoUrl || null,
            primaryColor: branding.primaryColor || '#0ea5e9',
            secondaryColor: branding.secondaryColor || '#64748b'
          }
        })
        console.log(`✅ Branding creado para tenant ${tenant.id}`)
      }

      // Crear catálogo online si se proporciona subdominio
      if (subdomain) {
        await tx.onlineCatalog.create({
          data: {
            tenantId: tenant.id,
            subdomain,
            isActive: status === 'ACTIVE'
          }
        })
        console.log(`✅ Catálogo online creado para tenant ${tenant.id} con subdominio ${subdomain}`)
      }

      return tenant
    })

    // Ejecutar seed automáticamente DESPUÉS de la transacción
    // Esto es necesario porque seedNewTenant usa prisma directamente, no la transacción
    try {
      await seedNewTenant(result.id, companyName)
      console.log(`✅ Seed completado para tenant ${result.id} (${companyName})`)
    } catch (seedError) {
      console.error(`❌ Error en seed para tenant ${result.id}:`, seedError)
      // No fallar la creación del tenant si el seed falla, pero loguear el error
    }

    // Obtener el tenant completo con relaciones
    const tenantWithRelations = await prisma.tenant.findUnique({
      where: { id: result.id },
      select: {
        id: true,
        name: true,
        status: true,
        ownerUserId: true,
        hasUnlimitedAccess: true,
        createdAt: true,
        updatedAt: true,
        owner: {
          select: {
            id: true,
            email: true,
            displayName: true
          }
        },
        onlineCatalog: {
          select: {
            subdomain: true,
            isActive: true
          }
        },
        branding: {
          select: {
            pageTitle: true,
            faviconUrl: true,
            logoUrl: true,
            primaryColor: true,
            secondaryColor: true
          }
        }
      }
    })

    return NextResponse.json({
      tenant: tenantWithRelations,
      message: 'Tenant creado exitosamente'
    }, { status: 201 })

  } catch (error) {
    console.error('Error al crear tenant:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}
