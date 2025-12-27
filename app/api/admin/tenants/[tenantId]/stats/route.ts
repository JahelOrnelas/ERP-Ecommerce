import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSessionFromRequest } from '@/lib/auth/session'
import { promises as fs } from 'fs'
import path from 'path'

// GET /api/admin/tenants/[tenantId]/stats - Obtener estadísticas completas del tenant
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ tenantId: string }> }
) {
  try {
    const session = await getSessionFromRequest(req)
    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    if (session.scope !== 'PLATFORM' || !session.user?.isSuperAdmin) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
    }

    const { tenantId } = await params

    // Verificar que el tenant existe
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        id: true,
        name: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      }
    })

    if (!tenant) {
      return NextResponse.json(
        { error: 'Tenant no encontrado' },
        { status: 404 }
      )
    }

    // Obtener estadísticas en paralelo
    const [
      userCount,
      productCount,
      saleCount,
      recentProducts,
      recentSales,
      allSubscriptions,
      subscriptionPayments,
      branchesCount,
      customersCount
    ] = await Promise.all([
      // Contar usuarios
      prisma.tenantUser.count({
        where: { tenantId }
      }),
      // Contar productos
      prisma.product.count({
        where: { tenantId, deletedAt: null }
      }),
      // Contar ventas
      prisma.sale.count({
        where: { tenantId }
      }),
      // Productos recientes
      prisma.product.findMany({
        where: { tenantId, deletedAt: null },
        select: {
          id: true,
          sku: true,
          name: true,
          createdAt: true,
          imageUrl: true,
          isActive: true
        },
        orderBy: { createdAt: 'desc' },
        take: 10
      }),
      // Ventas recientes
      prisma.sale.findMany({
        where: { tenantId },
        select: {
          id: true,
          total: true,
          status: true,
          createdAt: true,
          customer: {
            select: {
              id: true,
              name: true
            }
          },
          branch: {
            select: {
              id: true,
              name: true
            }
          }
        },
        orderBy: { createdAt: 'desc' },
        take: 10
      }),
      // Todas las suscripciones (historial completo)
      prisma.subscription.findMany({
        where: { tenantId },
        include: {
          plan: {
            select: {
              id: true,
              name: true,
              code: true,
              price: true,
              billingCycle: true
            }
          }
        },
        orderBy: { createdAt: 'desc' }
      }),
      // Historial de pagos recurrentes
      prisma.subscriptionPayment.findMany({
        where: { tenantId },
        include: {
          subscription: {
            include: {
              plan: {
                select: {
                  id: true,
                  name: true,
                  code: true
                }
              }
            }
          }
        },
        orderBy: { paidAt: 'desc' },
        take: 50 // Últimos 50 pagos
      }),
      // Contar sucursales
      prisma.branch.count({
        where: { tenantId }
      }),
      // Contar clientes
      prisma.customer.count({
        where: { tenantId, deletedAt: null }
      })
    ])

    // Calcular espacio consumido en todas las ubicaciones donde se guardan archivos
    let storageUsed = 0
    try {
      // Función auxiliar para formatear bytes (solo para logging)
      const formatBytes = (bytes: number): string => {
        if (!bytes || bytes === 0) return '0 B'
        const k = 1024
        const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
        const i = Math.floor(Math.log(bytes) / Math.log(k))
        return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`
      }

      // Función recursiva para calcular el tamaño de un directorio
      async function calculateDirectorySize(dirPath: string): Promise<number> {
        try {
          // Verificar si el directorio existe
          try {
            await fs.access(dirPath)
          } catch {
            // Si no existe, retornar 0
            return 0
          }

          const entries = await fs.readdir(dirPath, { withFileTypes: true })
          let totalSize = 0

          for (const entry of entries) {
            const fullPath = path.join(dirPath, entry.name)
            
            try {
              if (entry.isDirectory()) {
                totalSize += await calculateDirectorySize(fullPath)
              } else {
                const stats = await fs.stat(fullPath)
                totalSize += stats.size
              }
            } catch (entryError) {
              // Si hay error con un archivo específico, continuar con los demás
              console.warn(`Error procesando ${fullPath}:`, entryError)
            }
          }

          return totalSize
        } catch (error) {
          // Si el directorio no existe o hay error, retornar 0
          return 0
        }
      }

      // Calcular espacio en todas las ubicaciones donde se guardan archivos del tenant
      const baseUploadsDir = path.join(process.cwd(), 'public', 'uploads')
      
      // 1. Imágenes de productos: public/uploads/products/{tenantId}/
      const productsDir = path.join(baseUploadsDir, 'products', tenantId)
      const productsSize = await calculateDirectorySize(productsDir)
      
      // 2. Branding (logo, favicon): public/uploads/branding/{tenantId}/
      const brandingDir = path.join(baseUploadsDir, 'branding', tenantId)
      const brandingSize = await calculateDirectorySize(brandingDir)
      
      // 3. Catálogo online (banners): public/uploads/catalog-banners/{tenantId}/
      const catalogBannersDir = path.join(baseUploadsDir, 'catalog-banners', tenantId)
      const catalogBannersSize = await calculateDirectorySize(catalogBannersDir)
      
      // Sumar todos los tamaños
      storageUsed = productsSize + brandingSize + catalogBannersSize
      
      console.log(`[STORAGE] Tenant ${tenantId} - Products: ${formatBytes(productsSize)}, Branding: ${formatBytes(brandingSize)}, Catalog: ${formatBytes(catalogBannersSize)}, Total: ${formatBytes(storageUsed)}`)
    } catch (error) {
      // Si hay error calculando el espacio, simplemente retornar 0
      console.warn(`Error calculando espacio para tenant ${tenantId}:`, error)
      storageUsed = 0
    }

    // Calcular total de ventas (suma de todos los totales)
    const salesTotal = await prisma.sale.aggregate({
      where: { tenantId },
      _sum: {
        total: true
      }
    })

    // Obtener suscripción activa
    const activeSubscription = allSubscriptions.find(sub => sub.status === 'ACTIVE')

    // Calcular total de pagos recurrentes
    const paymentsTotal = await prisma.subscriptionPayment.aggregate({
      where: { tenantId, status: 'SUCCEEDED' },
      _sum: {
        amount: true
      }
    })

    return NextResponse.json({
      stats: {
        userCount,
        productCount,
        saleCount,
        branchesCount,
        customersCount,
        storageUsed, // en bytes
        salesTotal: salesTotal._sum.total || 0,
        recentProducts,
        recentSales,
        subscriptions: allSubscriptions,
        subscriptionPayments,
        paymentsTotal: paymentsTotal._sum.amount || 0,
        activeSubscription
      }
    })
  } catch (error) {
    console.error('Error al obtener estadísticas del tenant:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}

