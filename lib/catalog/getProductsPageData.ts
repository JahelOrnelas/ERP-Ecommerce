import { prisma } from '@/lib/prisma';
import { CatalogConfig } from './getCatalogData';
import { getDefaultBranch } from '@/lib/auth/branch-context';
import { getStockInfo } from '@/lib/catalog/stock-utils';

export interface CategoryNode {
  id: string;
  name: string;
  slug: string;
  depth: number;
  productCount: number;
  children: CategoryNode[];
}

export interface ProductWithCharacteristics {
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
  characteristics: {
    years: Array<{ id: string; value: string }>;
    brands: Array<{ id: string; name: string }>;
    models: Array<{ id: string; name: string }>;
    colors: Array<{ id: string; name: string }>;
    sizes: Array<{ id: string; name: string }>;
  };
}

export interface Characteristics {
  years: Array<{ id: string; value: string; productCount?: number }>;
  brands: Array<{ id: string; name: string; productCount?: number; hasRelation?: boolean }>;
  models: Array<{ id: string; name: string; brandId: string | null; productCount?: number; hasRelation?: boolean }>;
  colors: Array<{ id: string; name: string; productCount?: number }>;
  sizes: Array<{ id: string; name: string; productCount?: number }>;
}

export interface ProductsPageData {
  catalog: CatalogConfig;
  categories: CategoryNode[];
  products: ProductWithCharacteristics[];
  characteristics: Characteristics;
  pagination: {
    hasMore: boolean;
    nextCursor: string | null;
    limit: number;
  };
}

export async function getProductsPageData(
  subdomain: string,
  searchParams: { [key: string]: string | string[] | undefined }
): Promise<ProductsPageData> {
  // Obtener parámetros de búsqueda
  const search = typeof searchParams.search === 'string' ? searchParams.search : '';
  const categoryId = typeof searchParams.categoryId === 'string' ? searchParams.categoryId : undefined;
  const minPrice = typeof searchParams.minPrice === 'string' ? searchParams.minPrice : undefined;
  const maxPrice = typeof searchParams.maxPrice === 'string' ? searchParams.maxPrice : undefined;
  const yearId = typeof searchParams.yearId === 'string' ? searchParams.yearId : undefined;
  const brandId = typeof searchParams.brandId === 'string' ? searchParams.brandId : undefined;
  const modelId = typeof searchParams.modelId === 'string' ? searchParams.modelId : undefined;
  const colorIds = typeof searchParams.colorIds === 'string' 
    ? searchParams.colorIds.split(',').filter(Boolean) 
    : Array.isArray(searchParams.colorIds)
    ? searchParams.colorIds.filter((id): id is string => typeof id === 'string')
    : [];
  const sizeIds = typeof searchParams.sizeIds === 'string'
    ? searchParams.sizeIds.split(',').filter(Boolean)
    : Array.isArray(searchParams.sizeIds)
    ? searchParams.sizeIds.filter((id): id is string => typeof id === 'string')
    : [];

  const limit = 20;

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

  if (!catalog || !catalog.isActive) {
    throw new Error('Catálogo no encontrado o no activo');
  }

  // Determinar la sucursal efectiva para el stock (configurada o por defecto)
  let stockBranchId = catalog.stockBranchId;
  if (!stockBranchId) {
    const defaultBranch = await getDefaultBranch(catalog.tenantId);
    stockBranchId = defaultBranch?.id || null;
  }

  // Obtener umbral de stock bajo
  const lowStockThreshold = catalog.lowStockThreshold || 5;

  // Obtener configuración del catálogo
  const catalogConfig: CatalogConfig = {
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
  };

  // Obtener categorías (árbol completo)
  const categoriesData = await prisma.category.findMany({
    where: { tenantId: catalog.tenantId },
    include: {
      _count: {
        select: {
          products: {
            where: {
              isActive: true,
              includeOnline: true,
              deletedAt: null
            }
          }
        }
      }
    },
    orderBy: [
      { depth: 'asc' },
      { position: 'asc' },
      { name: 'asc' }
    ]
  });

  // Construir árbol de categorías
  const categoryMap = new Map<string, CategoryNode>();
  categoriesData.forEach(cat => {
    categoryMap.set(cat.id, {
      id: cat.id,
      name: cat.name,
      slug: cat.slug,
      depth: cat.depth,
      productCount: cat._count.products,
      children: []
    });
  });

  const rootCategories: CategoryNode[] = [];
  categoriesData.forEach(cat => {
    const node = categoryMap.get(cat.id)!;
    if (cat.parentId) {
      const parent = categoryMap.get(cat.parentId);
      if (parent) {
        parent.children.push(node);
      }
    } else {
      rootCategories.push(node);
    }
  });

  // Función recursiva para agregar conteos
  function aggregateProductCounts(node: CategoryNode): number {
    let total = node.productCount;
    if (node.children.length > 0) {
      for (const child of node.children) {
        total += aggregateProductCounts(child);
      }
    }
    node.productCount = total;
    return total;
  }

  rootCategories.forEach(root => aggregateProductCounts(root));

  // Obtener productos filtrados (simplificado para primera carga)
  // Usar la misma lógica que la API pero simplificada
  const whereConditions: any[] = [
    { tenantId: catalog.tenantId },
    { isActive: true },
    { includeOnline: true },
    { deletedAt: null }
  ];

  if (categoryId) {
    whereConditions.push({ categoryId });
  }

  // Para la primera carga, usar búsqueda simple si hay search
  let productsQuery: any = {
    where: {
      AND: whereConditions
    },
    take: limit + 1,
    orderBy: { name: 'asc' },
    include: {
      category: {
        select: {
          id: true,
          name: true
        }
      },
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
      },
      productYears: {
        include: {
          year: true
        }
      },
      productBrands: {
        include: {
          brand: true
        }
      },
      productModels: {
        include: {
          model: true
        }
      },
      productColors: {
        include: {
          color: true
        }
      },
      productSizes: {
        include: {
          size: true
        }
      }
    }
  };

  // Si hay búsqueda, agregar filtro
  if (search && search.trim().length > 0) {
    const searchTerm = search.trim();
    productsQuery.where.AND.push({
      OR: [
        { name: { contains: searchTerm, mode: 'insensitive' } },
        { sku: { contains: searchTerm, mode: 'insensitive' } },
        { description: { contains: searchTerm, mode: 'insensitive' } }
      ]
    });
  }

  let products = await prisma.product.findMany(productsQuery);

  // Aplicar filtros de características si existen
  let productIds = products.map(p => p.id);

  if (yearId || brandId || modelId || colorIds.length > 0 || sizeIds.length > 0) {
    let filteredProductIds = new Set(productIds);

    if (yearId) {
      const productsWithYear = await prisma.productYear.findMany({
        where: { yearId, productId: { in: productIds } },
        select: { productId: true }
      });
      filteredProductIds = new Set(productsWithYear.map(p => p.productId));
    }

    if (brandId) {
      const productsWithBrand = await prisma.productBrand.findMany({
        where: { brandId, productId: { in: Array.from(filteredProductIds) } },
        select: { productId: true }
      });
      filteredProductIds = new Set(productsWithBrand.map(p => p.productId));
    }

    if (modelId) {
      const productsWithModel = await prisma.productModel.findMany({
        where: { modelId, productId: { in: Array.from(filteredProductIds) } },
        select: { productId: true }
      });
      filteredProductIds = new Set(productsWithModel.map(p => p.productId));
    }

    if (colorIds.length > 0) {
      const productsWithColors = await prisma.productColor.findMany({
        where: {
          colorId: { in: colorIds },
          productId: { in: Array.from(filteredProductIds) }
        },
        select: { productId: true }
      });
      filteredProductIds = new Set(productsWithColors.map(p => p.productId));
    }

    if (sizeIds.length > 0) {
      const productsWithSizes = await prisma.productSize.findMany({
        where: {
          sizeId: { in: sizeIds },
          productId: { in: Array.from(filteredProductIds) }
        },
        select: { productId: true }
      });
      filteredProductIds = new Set(productsWithSizes.map(p => p.productId));
    }

    products = products.filter(p => filteredProductIds.has(p.id));
  }

  // Filtrar por precio si se especifica
  if (minPrice || maxPrice) {
    const priceFilters: any = {
      productId: { in: productIds },
      priceList: {
        isDefault: true,
        isActive: true
      }
    };

    if (minPrice) {
      priceFilters.price = { gte: parseFloat(minPrice) };
    }
    if (maxPrice) {
      priceFilters.price = {
        ...priceFilters.price,
        lte: parseFloat(maxPrice)
      };
    }

    const productsWithPrice = await prisma.productPrice.findMany({
      where: priceFilters,
      select: { productId: true }
    });

    const productIdsWithPrice = new Set(productsWithPrice.map(p => p.productId));
    products = products.filter(p => productIdsWithPrice.has(p.id));
  }

  // Verificar si hay más productos
  const hasMore = products.length > limit;
  const productsToReturn = hasMore ? products.slice(0, limit) : products;
  const nextCursor = hasMore ? productsToReturn[productsToReturn.length - 1].id : null;

  // Formatear productos con información de stock
  const formattedProducts: ProductWithCharacteristics[] = await Promise.all(
    productsToReturn.map(async (product) => {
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
        category: product.category,
        price: product.productPrices[0]?.price ? Number(product.productPrices[0].price) : null,
        availableStock: stockInfo.availableStock === Infinity ? undefined : stockInfo.availableStock,
        isLowStock: stockInfo.isLowStock,
        isOutOfStock: stockInfo.isOutOfStock,
        characteristics: {
          years: product.productYears.map(py => ({ id: py.year.id, value: py.year.value })),
          brands: product.productBrands.map(pb => ({ id: pb.brand.id, name: pb.brand.name })),
          models: product.productModels.map(pm => ({ id: pm.model.id, name: pm.model.name })),
          colors: product.productColors.map(pc => ({ id: pc.color.id, name: pc.color.name })),
          sizes: product.productSizes.map(ps => ({ id: ps.size.id, name: ps.size.name }))
        }
      };
    })
  );

  // Obtener características disponibles
  const [years, brands, models, colors, sizes] = await Promise.all([
    prisma.year.findMany({
      where: { tenantId: catalog.tenantId },
      select: {
        id: true,
        value: true,
        _count: {
          select: {
            productYears: {
              where: {
                product: {
                  isActive: true,
                  includeOnline: true,
                  deletedAt: null
                }
              }
            }
          }
        }
      },
      orderBy: { value: 'desc' }
    }),
    prisma.brand.findMany({
      where: { tenantId: catalog.tenantId },
      select: {
        id: true,
        name: true,
        _count: {
          select: {
            productBrands: {
              where: {
                product: {
                  isActive: true,
                  includeOnline: true,
                  deletedAt: null
                }
              }
            }
          }
        }
      },
      orderBy: { name: 'asc' }
    }),
    prisma.model.findMany({
      where: { tenantId: catalog.tenantId },
      select: {
        id: true,
        name: true,
        brandId: true,
        _count: {
          select: {
            productModels: {
              where: {
                product: {
                  isActive: true,
                  includeOnline: true,
                  deletedAt: null
                }
              }
            }
          }
        }
      },
      orderBy: { name: 'asc' }
    }),
    prisma.color.findMany({
      where: { tenantId: catalog.tenantId },
      select: {
        id: true,
        name: true,
        _count: {
          select: {
            productColors: {
              where: {
                product: {
                  isActive: true,
                  includeOnline: true,
                  deletedAt: null
                }
              }
            }
          }
        }
      },
      orderBy: { name: 'asc' }
    }),
    prisma.size.findMany({
      where: { tenantId: catalog.tenantId },
      select: {
        id: true,
        name: true,
        _count: {
          select: {
            productSizes: {
              where: {
                product: {
                  isActive: true,
                  includeOnline: true,
                  deletedAt: null
                }
              }
            }
          }
        }
      },
      orderBy: { name: 'asc' }
    })
  ]);

  const characteristics: Characteristics = {
    years: years.map(y => ({
      id: y.id,
      value: y.value,
      productCount: y._count.productYears
    })),
    brands: brands.map(b => ({
      id: b.id,
      name: b.name,
      productCount: b._count.productBrands
    })),
    models: models.map(m => ({
      id: m.id,
      name: m.name,
      brandId: m.brandId,
      productCount: m._count.productModels
    })),
    colors: colors.map(c => ({
      id: c.id,
      name: c.name,
      productCount: c._count.productColors
    })),
    sizes: sizes.map(s => ({
      id: s.id,
      name: s.name,
      productCount: s._count.productSizes
    }))
  };

  return {
    catalog: catalogConfig,
    categories: rootCategories,
    products: formattedProducts,
    characteristics,
    pagination: {
      hasMore,
      nextCursor,
      limit
    }
  };
}

