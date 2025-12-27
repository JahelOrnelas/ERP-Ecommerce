import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { Prisma } from '@prisma/client';
import { getDefaultBranch } from '@/lib/auth/branch-context';
import { getStockInfo } from '@/lib/catalog/stock-utils';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ subdomain: string }> }
) {
  try {
    const { subdomain } = await params;
    const { searchParams } = new URL(req.url);

    // Obtener parámetros
    const search = searchParams.get('search') || '';
    const categoryId = searchParams.get('categoryId');
    const minPrice = searchParams.get('minPrice');
    const maxPrice = searchParams.get('maxPrice');
    const yearId = searchParams.get('yearId');
    const brandId = searchParams.get('brandId');
    const modelId = searchParams.get('modelId');
    const colorIds = searchParams.get('colorIds')?.split(',').filter(Boolean) || [];
    const sizeIds = searchParams.get('sizeIds')?.split(',').filter(Boolean) || [];
    const cursor = searchParams.get('cursor');
    const limit = parseInt(searchParams.get('limit') || '20');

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
      return NextResponse.json(
        { error: 'Catálogo no encontrado o no activo' },
        { status: 404 }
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

    // Construir condiciones WHERE
    const whereConditions: any[] = [
      { tenantId: catalog.tenantId },
      { isActive: true },
      { includeOnline: true },
      { deletedAt: null }
    ];

    // Filtro de categoría
    if (categoryId) {
      whereConditions.push({ categoryId });
    }

    // Cursor para paginación
    if (cursor) {
      whereConditions.push({
        id: { gt: cursor }
      });
    }

    // Si hay búsqueda, usar búsqueda fuzzy con pg_trgm
    let products;
    if (search && search.trim().length > 0) {
      const searchTerm = search.trim();

      // Construir query con búsqueda fuzzy usando similarity
      const similarityThreshold = 0.1; // Umbral más bajo para ser más permisivo

      // Dividir el término de búsqueda en palabras individuales
      const searchWords = searchTerm.split(/\s+/).filter(word => word.length > 0);
      const searchWordsPattern = searchWords.map(word => `%${word}%`).join('|');
      const searchTermPattern = `%${searchTerm}%`;

      // Query SQL segura usando parámetros preparados
      // Validar UUIDs antes de usarlos para prevenir SQL injection
      // Los valores se pasan como parámetros ($1, $2, etc.) evitando SQL injection
      
      // Validar formato UUID para prevenir inyección
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (categoryId && !uuidRegex.test(categoryId)) {
        return NextResponse.json(
          { error: 'categoryId inválido' },
          { status: 400 }
        );
      }
      if (cursor && !uuidRegex.test(cursor)) {
        return NextResponse.json(
          { error: 'cursor inválido' },
          { status: 400 }
        );
      }

      const queryParams: any[] = [
        searchTerm,                    // $1 - text
        catalog.tenantId,              // $2 - uuid (validado por Prisma)
        similarityThreshold,           // $3 - float
        searchTermPattern,             // $4 - text
        searchWordsPattern             // $5 - text
      ];

      let paramIndex = 6;
      let categoryCondition = '';
      let cursorCondition = '';
      
      if (categoryId) {
        queryParams.push(categoryId);  // uuid (ya validado)
        categoryCondition = `AND p."categoryId"::text = $${paramIndex}::text`;
        paramIndex++;
      }

      if (cursor) {
        queryParams.push(cursor);      // uuid (ya validado)
        cursorCondition = `AND p.id::text > $${paramIndex}::text`;
        paramIndex++;
      }

      queryParams.push(limit + 1);     // int

      const rawQuery = `
        SELECT DISTINCT p.*,
          GREATEST(
            similarity(p.name, $1::text),
            similarity(COALESCE(p.description, ''), $1::text),
            similarity(p.sku, $1::text)
          ) as search_score,
          CASE 
            WHEN p.name ILIKE $4::text THEN 1.0
            WHEN p.sku ILIKE $4::text THEN 0.9
            WHEN COALESCE(p.description, '') ILIKE $4::text THEN 0.8
            ELSE GREATEST(
              similarity(p.name, $1::text),
              similarity(COALESCE(p.description, ''), $1::text),
              similarity(p.sku, $1::text)
            )
          END as final_score
        FROM products p
        WHERE p."tenantId"::text = $2::text
          AND p."isActive" = true
          AND p."includeOnline" = true
          AND p."deletedAt" IS NULL
          AND (
            -- Búsqueda exacta (mayor prioridad)
            p.name ILIKE $4::text
            OR p.sku ILIKE $4::text
            OR COALESCE(p.description, '') ILIKE $4::text
            -- Búsqueda fuzzy (menor prioridad)
            OR similarity(p.name, $1::text) > $3::float
            OR similarity(COALESCE(p.description, ''), $1::text) > $3::float
            OR similarity(p.sku, $1::text) > $3::float
            -- Búsqueda por palabras individuales
            OR p.name ~* $5::text
            OR COALESCE(p.description, '') ~* $5::text
            OR p.sku ~* $5::text
          )
          ${categoryCondition}
          ${cursorCondition}
        ORDER BY final_score DESC, search_score DESC, p.name ASC
        LIMIT $${paramIndex}::int
      `;

      // $queryRawUnsafe con parámetros es seguro porque:
      // 1. Los valores se pasan como parámetros preparados (no interpolados)
      // 2. Los UUIDs se validan antes de usarlos
      // 3. Las comparaciones se hacen como texto (más seguro que cast a UUID)
      products = await prisma.$queryRawUnsafe(rawQuery, ...queryParams);
    } else {
      // Sin búsqueda, usar query normal de Prisma
      products = await prisma.product.findMany({
        where: {
          AND: whereConditions
        },
        take: limit + 1,
        orderBy: { name: 'asc' }
      });
    }

    // Filtrar por características si se especifican
    let productIds = products.map((p: any) => p.id);

    if (yearId || brandId || modelId || colorIds.length > 0 || sizeIds.length > 0) {
      const characteristicFilters: any = { productId: { in: productIds } };

      // Obtener productos que coincidan con las características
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

      products = products.filter((p: any) => filteredProductIds.has(p.id));
    }

    // Filtrar por rango de precio si se especifica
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
      products = products.filter((p: any) => productIdsWithPrice.has(p.id));
    }

    // Verificar si hay más productos
    const hasMore = products.length > limit;
    const productsToReturn = hasMore ? products.slice(0, limit) : products;
    const nextCursor = hasMore ? productsToReturn[productsToReturn.length - 1].id : null;

    // Obtener datos completos de los productos
    const fullProducts = await prisma.product.findMany({
      where: {
        id: { in: productsToReturn.map((p: any) => p.id) }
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

    // Formatear productos con información de stock
    const formattedProducts = await Promise.all(
      fullProducts.map(async (product) => {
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
          price: product.productPrices[0]?.price || null,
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

    return NextResponse.json({
      products: formattedProducts,
      pagination: {
        hasMore,
        nextCursor,
        limit
      }
    });

  } catch (error) {
    console.error('Error en products-filtered:', error);
    return NextResponse.json(
      { error: 'Error al obtener productos' },
      { status: 500 }
    );
  }
}

