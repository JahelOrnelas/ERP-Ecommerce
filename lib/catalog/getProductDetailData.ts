import { prisma } from '@/lib/prisma';
import { CatalogConfig } from './getCatalogData';
import { getDefaultBranch } from '@/lib/auth/branch-context';
import { getStockInfo } from '@/lib/catalog/stock-utils';

export interface ProductDetail {
  id: string;
  sku: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  productImages: Array<{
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

export interface ProductDetailData {
  catalog: CatalogConfig;
  product: ProductDetail;
}

export async function getProductDetailData(
  subdomain: string,
  productId: string
): Promise<ProductDetailData> {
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

  // Obtener el producto con todas sus relaciones
  const product = await prisma.product.findFirst({
    where: {
      id: productId,
      tenantId: catalog.tenantId,
      isActive: true,
      includeOnline: true,
      deletedAt: null
    },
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
  });

  if (!product) {
    throw new Error('Producto no encontrado');
  }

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

  // Formatear producto
  const formattedProduct: ProductDetail = {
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
    characteristics: {
      years: product.productYears.map(py => ({ id: py.year.id, value: py.year.value })),
      brands: product.productBrands.map(pb => ({ id: pb.brand.id, name: pb.brand.name })),
      models: product.productModels.map(pm => ({ id: pm.model.id, name: pm.model.name })),
      colors: product.productColors.map(pc => ({ id: pc.color.id, name: pc.color.name })),
      sizes: product.productSizes.map(ps => ({ id: ps.size.id, name: ps.size.name }))
    }
  };

  // Configuración del catálogo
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

  return {
    catalog: catalogConfig,
    product: formattedProduct
  };
}

