import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getDefaultBranch } from '@/lib/auth/branch-context';
import { getStockInfo } from '@/lib/catalog/stock-utils';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ subdomain: string }> }
) {
  try {
    const { subdomain } = await params;
    const { searchParams } = new URL(req.url);
    const categoryId = searchParams.get('categoryId');

    // Buscar el catálogo por subdominio
    const catalog = await prisma.onlineCatalog.findUnique({
      where: { subdomain: subdomain.toLowerCase() },
      include: {
        tenant: true,
        stockBranch: {
          select: {
            id: true,
            name: true,
            code: true,
          }
        }
      }
    });

    if (!catalog) {
      return NextResponse.json(
        { error: 'Catálogo no encontrado' },
        { status: 404 }
      );
    }

    if (!catalog.isActive) {
      return NextResponse.json(
        { error: 'Catálogo no activo' },
        { status: 403 }
      );
    }

    // Determinar la sucursal efectiva para el stock (configurada o por defecto)
    let stockBranchId = catalog.stockBranchId;
    if (!stockBranchId) {
      const defaultBranch = await getDefaultBranch(catalog.tenantId);
      stockBranchId = defaultBranch?.id || null;
    }

    // Obtener umbral de stock bajo
    const lowStockThreshold = catalog.lowStockThreshold || 5;

    // Construir filtros para productos
    const where: any = {
      tenantId: catalog.tenantId,
      isActive: true,
      includeOnline: true,
      deletedAt: null
    };

    if (categoryId) {
      where.categoryId = categoryId;
    }

    // Obtener productos
    const products = await prisma.product.findMany({
      where,
      include: {
        category: true,
        productImages: {
          orderBy: { position: 'asc' },
          select: {
            id: true,
            imageUrl: true,
            position: true,
          },
        },
        productPrices: {
          include: {
            priceList: true
          },
          where: {
            priceList: {
              isDefault: true,
              isActive: true
            }
          }
        }
      },
      orderBy: {
        name: 'asc'
      }
    });

    // Formatear productos para el catálogo público con información de stock
    const formattedProducts = await Promise.all(
      products.map(async (product) => {
        // Calcular información de stock si hay sucursal configurada
        let stockInfo = {
          availableStock: 0,
          isLowStock: false,
          isOutOfStock: true,
        };

        if (stockBranchId) {
          stockInfo = await getStockInfo(
            product.id,
            stockBranchId,
            catalog.tenantId,
            lowStockThreshold
          );
        }

        return {
          id: product.id,
          sku: product.sku,
          name: product.name,
          description: product.description,
          imageUrl: product.imageUrl,
          productImages: product.productImages || [],
          category: product.category ? {
            id: product.category.id,
            name: product.category.name
          } : null,
          price: product.productPrices[0]?.price || null,
          // Información de stock (solo flags y cantidad cuando es stock bajo)
          availableStock: stockInfo.availableStock,
          isLowStock: stockInfo.isLowStock,
          isOutOfStock: stockInfo.isOutOfStock,
        };
      })
    );

    // Obtener categorías destacadas con imagen del primer producto
    const featuredCategoryIds = (catalog as any).featuredCategoryIds;
    const featuredCategories = featuredCategoryIds && featuredCategoryIds.length > 0
      ? await Promise.all(
        featuredCategoryIds.map(async (categoryId: string) => {
          const category = await prisma.category.findUnique({
            where: { id: categoryId },
            select: {
              id: true,
              name: true,
              slug: true,
              imageUrl: true,
              _count: {
                select: {
                  children: true,
                  products: {
                    where: {
                      isActive: true,
                      includeOnline: true,
                      deletedAt: null
                    }
                  }
                }
              },
              products: {
                where: {
                  imageUrl: { not: null },
                  isActive: true,
                  includeOnline: true,
                  deletedAt: null
                },
                select: { imageUrl: true },
                take: 1
              }
            }
          });

          // Calcular si es hoja: no tiene subcategorías
          const isLeaf = category && category._count.children === 0;

          return category && isLeaf ? {
            id: category.id,
            name: category.name,
            slug: category.slug,
            // Usar imageUrl de la categoría si existe, sino usar la imagen del primer producto
            imageUrl: category.imageUrl || category.products[0]?.imageUrl || null
          } : null;
        })
      ).then(cats => cats.filter(Boolean))
      : [];

    // Obtener productos destacados
    const featuredProductIds = (catalog as any).featuredProductIds;
    let featuredProducts = [];

    if (featuredProductIds && featuredProductIds.length > 0) {
      // Si hay productos destacados seleccionados, usarlos
      featuredProducts = await prisma.product.findMany({
        where: {
          id: { in: featuredProductIds },
          tenantId: catalog.tenantId,
          isActive: true,
          includeOnline: true,
          deletedAt: null
        },
        include: {
          category: true,
          productImages: {
            orderBy: { position: 'asc' },
            select: {
              id: true,
              imageUrl: true,
              position: true,
            },
          },
          productPrices: {
            include: {
              priceList: true
            },
            where: {
              priceList: {
                isDefault: true,
                isActive: true
              }
            }
          }
        }
      });
    } else {
      // Si no hay productos destacados seleccionados, mostrar los primeros 4 disponibles
      featuredProducts = await prisma.product.findMany({
        where: {
          tenantId: catalog.tenantId,
          isActive: true,
          includeOnline: true,
          deletedAt: null
        },
        include: {
          category: true,
          productImages: {
            orderBy: { position: 'asc' },
            select: {
              id: true,
              imageUrl: true,
              position: true,
            },
          },
          productPrices: {
            include: {
              priceList: true
            },
            where: {
              priceList: {
                isDefault: true,
                isActive: true
              }
            }
          }
        },
        take: 4,
        orderBy: { createdAt: 'asc' }
      });
    }

    // Formatear productos destacados con información de stock
    const formattedFeaturedProducts = await Promise.all(
      featuredProducts.map(async (product) => {
        // Calcular información de stock si hay sucursal configurada
        let stockInfo = {
          availableStock: 0,
          isLowStock: false,
          isOutOfStock: true,
        };

        if (stockBranchId) {
          stockInfo = await getStockInfo(
            product.id,
            stockBranchId,
            catalog.tenantId,
            lowStockThreshold
          );
        }

        return {
          id: product.id,
          sku: product.sku,
          name: product.name,
          description: product.description,
          imageUrl: product.imageUrl,
          productImages: product.productImages || [],
          category: product.category ? {
            id: product.category.id,
            name: product.category.name
          } : null,
          price: product.productPrices[0]?.price || null,
          // Información de stock (solo flags y cantidad cuando es stock bajo)
          availableStock: stockInfo.availableStock,
          isLowStock: stockInfo.isLowStock,
          isOutOfStock: stockInfo.isOutOfStock,
        };
      })
    );

    return NextResponse.json({
      products: formattedProducts,
      featuredCategories,
      featuredProducts: formattedFeaturedProducts,
      catalog: {
        subdomain: catalog.subdomain,
        primaryColor: catalog.primaryColor,
        secondaryColor: catalog.secondaryColor,
        logoUrl: catalog.logoUrl,
        bannerUrl: catalog.bannerUrl,
        bannerImages: (catalog as any).bannerImages || [],
        welcomeTitle: catalog.welcomeTitle,
        welcomeMessage: catalog.welcomeMessage,
        contactPhone: catalog.contactPhone,
        contactEmail: catalog.contactEmail,
        contactAddress: catalog.contactAddress,
        socialFacebook: catalog.socialFacebook,
        socialInstagram: catalog.socialInstagram,
        socialWhatsapp: catalog.socialWhatsapp,
        faviconUrl: (catalog as any).faviconUrl,
        pageTitle: (catalog as any).pageTitle
      }
    });
  } catch (error) {
    console.error('Error obteniendo productos del catálogo:', error);
    return NextResponse.json(
      { error: 'Error al obtener los productos' },
      { status: 500 }
    );
  }
}


