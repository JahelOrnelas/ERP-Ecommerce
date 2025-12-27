import { prisma } from '@/lib/prisma';
import { getDefaultBranch } from '@/lib/auth/branch-context';
import { getStockInfo } from '@/lib/catalog/stock-utils';

export interface Product {
  id: string;
  sku: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  productImages?: Array<{
    id: string;
    imageUrl: string;
    position: number;
  }>;
  category: {
    id: string;
    name: string;
  } | null;
  price: number | null;
  availableStock?: number;
  isLowStock?: boolean;
  isOutOfStock?: boolean;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  imageUrl?: string;
}

export interface CatalogConfig {
  subdomain: string;
  primaryColor: string;
  secondaryColor: string;
  logoUrl: string | null;
  bannerUrl: string | null;
  bannerImages: string[];
  welcomeTitle: string | null;
  welcomeMessage: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  contactAddress: string | null;
  socialFacebook: string | null;
  socialInstagram: string | null;
  socialWhatsapp: string | null;
  faviconUrl: string | null;
  pageTitle: string | null;
}

export interface CatalogData {
  catalog: CatalogConfig;
  products: Product[];
  featuredCategories: Category[];
  featuredProducts: Product[];
}

export async function getCatalogData(subdomain: string): Promise<CatalogData> {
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
    throw new Error('Catálogo no encontrado');
  }

  if (!catalog.isActive) {
    throw new Error('Catálogo no activo');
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
  const formattedProducts: Product[] = await Promise.all(
    products.map(async (product) => {
      // Calcular información de stock si hay sucursal configurada
      // Si no hay sucursal configurada, no aplicar validación de stock
      let stockInfo = {
        availableStock: Infinity, // Sin límite si no hay sucursal configurada
        isLowStock: false,
        isOutOfStock: false,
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
        price: product.productPrices[0]?.price ? Number(product.productPrices[0].price) : null,
        availableStock: stockInfo.availableStock === Infinity ? undefined : stockInfo.availableStock,
        isLowStock: stockInfo.isLowStock,
        isOutOfStock: stockInfo.isOutOfStock,
      };
    })
  );

  // Obtener categorías destacadas con imagen del primer producto
  const featuredCategoryIds = (catalog as any).featuredCategoryIds;
  const featuredCategories: Category[] = featuredCategoryIds && featuredCategoryIds.length > 0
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
          imageUrl: category.imageUrl || category.products[0]?.imageUrl || undefined
        } : null;
      })
    ).then(cats => cats.filter(Boolean) as Category[])
    : [];

  // Obtener productos destacados
  const featuredProductIds = (catalog as any).featuredProductIds;
  let featuredProducts: Product[] = [];

  if (featuredProductIds && featuredProductIds.length > 0) {
    // Si hay productos destacados seleccionados, usarlos
    const featuredProductsData = await prisma.product.findMany({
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

    featuredProducts = await Promise.all(
      featuredProductsData.map(async (product) => {
        // Calcular información de stock si hay sucursal configurada
        // Si no hay sucursal configurada, no aplicar validación de stock
        let stockInfo = {
          availableStock: Infinity, // Sin límite si no hay sucursal configurada
          isLowStock: false,
          isOutOfStock: false,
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
          price: product.productPrices[0]?.price ? Number(product.productPrices[0].price) : null,
          availableStock: stockInfo.availableStock === Infinity ? undefined : stockInfo.availableStock,
          isLowStock: stockInfo.isLowStock,
          isOutOfStock: stockInfo.isOutOfStock,
        };
      })
    );
  } else {
    // Si no hay productos destacados seleccionados, mostrar los primeros 4 disponibles
    const featuredProductsData = await prisma.product.findMany({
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

    featuredProducts = await Promise.all(
      featuredProductsData.map(async (product) => {
        // Calcular información de stock si hay sucursal configurada
        // Si no hay sucursal configurada, no aplicar validación de stock
        let stockInfo = {
          availableStock: Infinity, // Sin límite si no hay sucursal configurada
          isLowStock: false,
          isOutOfStock: false,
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
          }         : null,
          price: product.productPrices[0]?.price ? Number(product.productPrices[0].price) : null,
          availableStock: stockInfo.availableStock === Infinity ? undefined : stockInfo.availableStock,
          isLowStock: stockInfo.isLowStock,
          isOutOfStock: stockInfo.isOutOfStock,
        };
      })
    );
  }

  return {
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
    },
    products: formattedProducts,
    featuredCategories,
    featuredProducts
  };
}

