import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { promises as fs } from 'fs'
import path from 'path'

// GET /api/tenants/[id] - Obtener tenant específico
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params

    const tenant = await prisma.tenant.findUnique({
      where: { id },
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
      }
    })

    if (!tenant) {
      return NextResponse.json(
        { error: 'Tenant no encontrado' },
        { status: 404 }
      )
    }

    return NextResponse.json({ tenant })
  } catch (error) {
    console.error('Error al obtener tenant:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}

// PUT /api/tenants/[id] - Actualizar tenant
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const {
      name,
      status,
      hasUnlimitedAccess,
      planId,
      isLifetimePlan,
      branding,
      subdomain
    } = await req.json()

    // Verificar que el tenant existe
    const existingTenant = await prisma.tenant.findUnique({
      where: { id }
    })

    if (!existingTenant) {
      return NextResponse.json(
        { error: 'Tenant no encontrado' },
        { status: 404 }
      )
    }

    // Validaciones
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
    if (subdomain !== undefined) {
      if (subdomain) {
        const subdomainRegex = /^[a-z0-9-]+$/
        if (!subdomainRegex.test(subdomain)) {
          return NextResponse.json(
            { error: 'El subdominio solo puede contener letras minúsculas, números y guiones' },
            { status: 400 }
          )
        }

        // Verificar que el subdominio no esté en uso por otro tenant
        const existingCatalog = await prisma.onlineCatalog.findFirst({
          where: {
            subdomain,
            tenantId: { not: id }
          }
        })

        if (existingCatalog) {
          return NextResponse.json(
            { error: 'El subdominio ya está en uso por otro tenant' },
            { status: 400 }
          )
        }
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

    // Usar transacción para asegurar consistencia
    await prisma.$transaction(async (tx) => {
      // Actualizar el tenant
      await tx.tenant.update({
        where: { id },
        data: {
          ...(name && { name }),
          ...(status && { status }),
          ...(hasUnlimitedAccess !== undefined && { hasUnlimitedAccess })
        }
      })

      // Manejar suscripción/plan
      if (planId !== undefined) {
        // Obtener suscripción activa actual
        const currentSubscription = await tx.subscription.findFirst({
          where: {
            tenantId: id,
            status: 'ACTIVE'
          }
        })

        if (planId) {
          // Si se proporciona un planId, crear o actualizar suscripción
          if (currentSubscription) {
            // Actualizar suscripción existente
            await tx.subscription.update({
              where: { id: currentSubscription.id },
              data: {
                planId,
                isLifetime: isLifetimePlan || false,
                // Si es vitalicio, actualizar endDate a 100 años
                ...(isLifetimePlan && {
                  endDate: new Date(new Date().setFullYear(new Date().getFullYear() + 100))
                })
              }
            })
          } else {
            // Crear nueva suscripción
            const startDate = new Date()
            const endDate = new Date()
            if (isLifetimePlan) {
              endDate.setFullYear(endDate.getFullYear() + 100)
            } else {
              endDate.setFullYear(endDate.getFullYear() + 1)
            }

            await tx.subscription.create({
              data: {
                tenantId: id,
                planId,
                status: 'ACTIVE',
                startDate,
                endDate,
                isLifetime: isLifetimePlan || false
              }
            })
          }
        } else if (currentSubscription) {
          // Si planId es null/undefined, cancelar suscripción actual
          await tx.subscription.update({
            where: { id: currentSubscription.id },
            data: {
              status: 'CANCELED'
            }
          })
        }
      }

      // Actualizar o crear branding
      if (branding !== undefined) {
        await tx.tenantBranding.upsert({
          where: { tenantId: id },
          create: {
            tenantId: id,
            pageTitle: branding.pageTitle || null,
            faviconUrl: branding.faviconUrl || null,
            logoUrl: branding.logoUrl || null,
            primaryColor: branding.primaryColor || '#0ea5e9',
            secondaryColor: branding.secondaryColor || '#64748b'
          },
          update: {
            ...(branding.pageTitle !== undefined && { pageTitle: branding.pageTitle || null }),
            ...(branding.faviconUrl !== undefined && { faviconUrl: branding.faviconUrl || null }),
            ...(branding.logoUrl !== undefined && { logoUrl: branding.logoUrl || null }),
            ...(branding.primaryColor !== undefined && { primaryColor: branding.primaryColor || '#0ea5e9' }),
            ...(branding.secondaryColor !== undefined && { secondaryColor: branding.secondaryColor || '#64748b' })
          }
        })
      }

      // Actualizar o crear catálogo online
      if (subdomain !== undefined) {
        if (subdomain) {
          await tx.onlineCatalog.upsert({
            where: { tenantId: id },
            create: {
              tenantId: id,
              subdomain,
              isActive: status === 'ACTIVE' || existingTenant.status === 'ACTIVE'
            },
            update: {
              subdomain,
              isActive: status === 'ACTIVE' || existingTenant.status === 'ACTIVE'
            }
          })
        } else {
          // Si subdomain es null/empty, eliminar catálogo
          await tx.onlineCatalog.deleteMany({
            where: { tenantId: id }
          })
        }
      }
    })

    // Obtener el tenant actualizado con relaciones
    const tenantWithRelations = await prisma.tenant.findUnique({
      where: { id },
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
      }
    })

    return NextResponse.json({
      tenant: tenantWithRelations,
      message: 'Tenant actualizado exitosamente'
    })

  } catch (error) {
    console.error('Error al actualizar tenant:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}

// DELETE /api/tenants/[id] - Eliminar tenant
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params

    // Verificar que el tenant existe y obtener el ownerUserId
    const existingTenant = await prisma.tenant.findUnique({
      where: { id },
      select: {
        id: true,
        ownerUserId: true,
        branding: {
          select: {
            logoUrl: true,
            faviconUrl: true
          }
        }
      }
    })

    if (!existingTenant) {
      return NextResponse.json(
        { error: 'Tenant no encontrado' },
        { status: 404 }
      )
    }

    const ownerUserId = existingTenant.ownerUserId

    // Usar transacción para eliminar todas las relaciones en orden
    await prisma.$transaction(async (tx) => {
      // Eliminar relaciones en orden (de más específicas a más generales)
      // Primero las relaciones que tienen foreign keys a otras tablas

      // Eliminar purchase items
      await tx.purchaseItem.deleteMany({ where: { tenantId: id } })

      // Eliminar purchases
      await tx.purchase.deleteMany({ where: { tenantId: id } })

      // Eliminar sale items
      await tx.saleItem.deleteMany({ where: { tenantId: id } })

      // Eliminar payments
      await tx.payment.deleteMany({ where: { tenantId: id } })

      // Eliminar sales
      await tx.sale.deleteMany({ where: { tenantId: id } })

      // Eliminar order items
      await tx.orderItem.deleteMany({ where: { tenantId: id } })

      // Eliminar orders
      await tx.order.deleteMany({ where: { tenantId: id } })

      // Eliminar cash movements
      await tx.cashMovement.deleteMany({ where: { tenantId: id } })

      // Eliminar cashbox sessions
      await tx.cashboxSession.deleteMany({ where: { tenantId: id } })

      // Eliminar cashbox users
      await tx.cashboxUser.deleteMany({ where: { tenantId: id } })

      // Eliminar cashboxes
      await tx.cashbox.deleteMany({ where: { tenantId: id } })

      // Eliminar product stocks
      await tx.productStock.deleteMany({ where: { tenantId: id } })

      // Eliminar product prices
      await tx.productPrice.deleteMany({ where: { tenantId: id } })

      // Eliminar relaciones de productos
      await tx.productYear.deleteMany({ where: { tenantId: id } })
      await tx.productBrand.deleteMany({ where: { tenantId: id } })
      await tx.productColor.deleteMany({ where: { tenantId: id } })
      await tx.productModel.deleteMany({ where: { tenantId: id } })
      await tx.productSize.deleteMany({ where: { tenantId: id } })

      // Eliminar products
      await tx.product.deleteMany({ where: { tenantId: id } })

      // Eliminar price lists
      await tx.priceList.deleteMany({ where: { tenantId: id } })

      // Eliminar year relations
      await tx.yearModel.deleteMany({ where: { tenantId: id } })
      await tx.yearBrand.deleteMany({ where: { tenantId: id } })

      // Eliminar characteristics
      await tx.year.deleteMany({ where: { tenantId: id } })
      await tx.size.deleteMany({ where: { tenantId: id } })
      await tx.color.deleteMany({ where: { tenantId: id } })
      await tx.model.deleteMany({ where: { tenantId: id } })
      await tx.brand.deleteMany({ where: { tenantId: id } })

      // Eliminar categories
      await tx.category.deleteMany({ where: { tenantId: id } })

      // Eliminar customers
      await tx.customer.deleteMany({ where: { tenantId: id } })

      // Eliminar suppliers
      await tx.supplier.deleteMany({ where: { tenantId: id } })

      // Eliminar branches
      await tx.branch.deleteMany({ where: { tenantId: id } })

      // Eliminar tenant user branches
      await tx.tenantUserBranch.deleteMany({ where: { tenantId: id } })

      // Eliminar tenant user roles
      await tx.tenantUserRole.deleteMany({ where: { tenantId: id } })

      // Eliminar tenant role permissions
      await tx.tenantRolePermission.deleteMany({ where: { tenantId: id } })

      // Eliminar tenant roles
      await tx.tenantRole.deleteMany({ where: { tenantId: id } })

      // Eliminar tenant users (esto también eliminará sus sesiones y códigos de login)
      await tx.tenantUser.deleteMany({ where: { tenantId: id } })

      // Eliminar subscriptions
      await tx.subscription.deleteMany({ where: { tenantId: id } })

      // Eliminar audit logs
      await tx.auditLog.deleteMany({ where: { tenantId: id } })

      // Eliminar ops logs
      await tx.opsLog.deleteMany({ where: { tenantId: id } })

      // Eliminar online catalog
      await tx.onlineCatalog.deleteMany({ where: { tenantId: id } })

      // Eliminar branding
      await tx.tenantBranding.deleteMany({ where: { tenantId: id } })

      // Eliminar ticket configuration
      await tx.ticketConfiguration.deleteMany({ where: { tenantId: id } })

      // Finalmente, eliminar el tenant
      await tx.tenant.delete({
        where: { id }
      })

      // Eliminar el usuario owner si existe (después de eliminar el tenant para evitar problemas de FK)
      if (ownerUserId) {
        // Verificar si el usuario es owner de otros tenants antes de eliminarlo
        const otherTenants = await tx.tenant.findFirst({
          where: {
            ownerUserId: ownerUserId,
            id: { not: id }
          }
        })

        // Solo eliminar el usuario si no es owner de otros tenants
        if (!otherTenants) {
          // Eliminar sesiones del usuario
          await tx.session.deleteMany({ where: { userId: ownerUserId } })

          // Eliminar códigos de login del usuario
          await tx.loginCode.deleteMany({ where: { userId: ownerUserId } })

          // Eliminar el usuario
          await tx.user.delete({
            where: { id: ownerUserId }
          })
        }
      }
    })

    // Eliminar archivos físicos (fuera de la transacción)
    try {
      // Eliminar archivos de branding
      const brandingDir = path.join(process.cwd(), 'public', 'uploads', 'branding', id)
      try {
        await fs.access(brandingDir)
        await fs.rm(brandingDir, { recursive: true, force: true })
        console.log(`✅ Archivos de branding eliminados para tenant ${id}`)
      } catch (dirError) {
        // El directorio no existe, no hay problema
        console.log(`ℹ️ No se encontró directorio de branding para tenant ${id}`)
      }

      // Eliminar archivos de productos (si existen)
      const productsDir = path.join(process.cwd(), 'public', 'uploads', 'products', id)
      try {
        await fs.access(productsDir)
        await fs.rm(productsDir, { recursive: true, force: true })
        console.log(`✅ Archivos de productos eliminados para tenant ${id}`)
      } catch (dirError) {
        // El directorio no existe, no hay problema
        console.log(`ℹ️ No se encontró directorio de productos para tenant ${id}`)
      }

      // Eliminar cualquier otro archivo relacionado al tenant
      const tenantUploadsDir = path.join(process.cwd(), 'public', 'uploads', id)
      try {
        await fs.access(tenantUploadsDir)
        await fs.rm(tenantUploadsDir, { recursive: true, force: true })
        console.log(`✅ Archivos adicionales eliminados para tenant ${id}`)
      } catch (dirError) {
        // El directorio no existe, no hay problema
      }
    } catch (fileError) {
      console.error(`⚠️ Error eliminando archivos físicos para tenant ${id}:`, fileError)
      // No fallar la eliminación del tenant si falla la eliminación de archivos
    }

    return NextResponse.json({
      message: 'Tenant eliminado exitosamente'
    })

  } catch (error) {
    console.error('Error al eliminar tenant:', error)
    return NextResponse.json(
      {
        error: 'Error interno del servidor',
        details: error instanceof Error ? error.message : 'Error desconocido'
      },
      { status: 500 }
    )
  }
}
