import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest, getSessionFromCookie, requirePermission } from '@/lib/auth/session';
import { createProductAuditLog } from '@/lib/audit/product-audit';
import { checkNumericLimit } from '@/lib/plan-limits/check-limits';

// GET /api/products - Listar productos del tenant con filtros
export async function GET(request: NextRequest) {
  try {
    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    // Validar permiso para ver productos
    const permissionError = await requirePermission(request, 'PRODUCTS_VIEW');
    if (permissionError) {
      return NextResponse.json(
        { error: permissionError.error },
        { status: permissionError.status }
      );
    }

    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search');
    const categoryId = searchParams.get('categoryId');
    const isActive = searchParams.get('isActive');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '50');
    const skip = (page - 1) * limit;

    // Construir filtros base
    const baseWhere: any = {
      tenantId: tenant.id,
      deletedAt: null,
    };

    if (categoryId) {
      baseWhere.categoryId = categoryId;
    }

    if (isActive !== null && isActive !== undefined) {
      baseWhere.isActive = isActive === 'true';
    }

    // Si hay búsqueda, usar similarity de pg_trgm para búsqueda fuzzy
    let products: any[] = [];
    let total = 0;

    if (search && search.trim()) {
      const searchTerm = search.trim();
      const searchLikeParam = `%${searchTerm}%`;
      const similarityThreshold = 0.2;

      // Construir parámetros de forma estática para evitar problemas con índices
      const params: any[] = [
        searchTerm,           // $1 - para similarity
        tenant.id,            // $2 - tenantId
        similarityThreshold,  // $3 - threshold
        searchLikeParam       // $4 - para ILIKE
      ];

      // Construir condiciones WHERE dinámicamente
      let whereClause = `p."tenantId" = $2 AND p."deletedAt" IS NULL`;
      let paramOffset = 4;

      if (categoryId) {
        params.push(categoryId);
        whereClause += ` AND p."categoryId" = $${paramOffset + 1}`;
        paramOffset++;
      }

      if (isActive !== null && isActive !== undefined) {
        params.push(isActive === 'true');
        whereClause += ` AND p."isActive" = $${paramOffset + 1}`;
        paramOffset++;
      }

      // Condiciones de búsqueda fuzzy con similarity
      whereClause += ` AND (
        similarity(p."name", $1) > $3
        OR similarity(p."sku", $1) > $3
        OR similarity(p."barcode", $1) > $3
        OR p."name" ILIKE $4
        OR p."sku" ILIKE $4
        OR p."barcode" ILIKE $4
      )`;

      // Query para obtener productos con ordenamiento por similarity
      // Usar el mismo patrón que funciona en products-filtered pero sin DISTINCT
      // ya que los productos tienen IDs únicos
      const searchQuery = `
        SELECT p.*,
          GREATEST(
            similarity(p."name", $1),
            similarity(p."sku", $1),
            similarity(p."barcode", $1)
          ) as search_score,
          CASE 
            WHEN p."name" ILIKE $4 THEN 1.0
            WHEN p."sku" ILIKE $4 THEN 0.9
            WHEN p."barcode" ILIKE $4 THEN 0.95
            ELSE GREATEST(
              similarity(p."name", $1),
              similarity(p."sku", $1),
              similarity(p."barcode", $1)
            )
          END as final_score
        FROM products p
        WHERE ${whereClause}
        ORDER BY final_score DESC, search_score DESC, p."createdAt" DESC
        LIMIT $${params.length + 1}
        OFFSET $${params.length + 2}
      `;

      // Query para contar
      const countQuery = `
        SELECT COUNT(p.id)::int as count
        FROM products p
        WHERE ${whereClause}
      `;

      // Agregar limit y skip
      params.push(limit, skip);

      // Ejecutar queries con $queryRawUnsafe
      const [productsResult, countResult] = await Promise.all([
        prisma.$queryRawUnsafe(searchQuery, ...params),
        prisma.$queryRawUnsafe(countQuery, ...params.slice(0, -2))
      ]);

      products = productsResult as any[];
      total = Number((countResult as any[])[0]?.count || 0);
    } else {
      // Sin búsqueda, usar Prisma normal
      const [productsResult, totalResult] = await Promise.all([
        prisma.product.findMany({
          where: baseWhere,
          skip,
          take: limit,
          orderBy: [{ createdAt: 'desc' }],
          include: {
            category: {
              select: {
                id: true,
                name: true,
                path: true,
              },
            },
            productYears: {
              include: {
                year: {
                  select: {
                    id: true,
                    value: true,
                  },
                },
              },
            },
            productBrands: {
              include: {
                brand: {
                  select: {
                    id: true,
                    name: true,
                  },
                },
              },
            },
            productModels: {
              include: {
                model: {
                  select: {
                    id: true,
                    name: true,
                    brandId: true,
                  },
                },
              },
            },
            productColors: {
              include: {
                color: {
                  select: {
                    id: true,
                    name: true,
                  },
                },
              },
            },
            productSizes: {
              include: {
                size: {
                  select: {
                    id: true,
                    name: true,
                  },
                },
              },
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
                priceList: {
                  select: {
                    id: true,
                    name: true,
                    isDefault: true,
                    isActive: true,
                  },
                },
              },
            },
            stocks: {
              include: {
                branch: {
                  select: {
                    id: true,
                    name: true,
                    code: true,
                    isDefault: true,
                  },
                },
              },
            },
          },
        }),
        prisma.product.count({ where: baseWhere }),
      ]);

      products = productsResult;
      total = totalResult;
    }

    // Si usamos raw SQL, necesitamos cargar las relaciones manualmente
    if (search && search.trim() && products.length > 0) {
      const productIds = products.map((p: any) => p.id);
      const productsWithRelations = await prisma.product.findMany({
        where: {
          id: { in: productIds },
        },
        include: {
          category: {
            select: {
              id: true,
              name: true,
              path: true,
            },
          },
          productYears: {
            include: {
              year: {
                select: {
                  id: true,
                  value: true,
                },
              },
            },
          },
          productBrands: {
            include: {
              brand: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
          productModels: {
            include: {
              model: {
                select: {
                  id: true,
                  name: true,
                  brandId: true,
                },
              },
            },
          },
          productColors: {
            include: {
              color: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
          productSizes: {
            include: {
              size: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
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
              priceList: {
                select: {
                  id: true,
                  name: true,
                  isDefault: true,
                  isActive: true,
                },
              },
            },
          },
          stocks: {
            include: {
              branch: {
                select: {
                  id: true,
                  name: true,
                  code: true,
                  isDefault: true,
                },
              },
            },
          },
        },
      });

      // Mantener el orden de similarity
      const orderMap = new Map(products.map((p: any, idx: number) => [p.id, idx]));
      products = productsWithRelations.sort((a, b) => {
        const orderA = orderMap.get(a.id) ?? Infinity;
        const orderB = orderMap.get(b.id) ?? Infinity;
        return orderA - orderB;
      });
    }

    // Obtener sucursal activa del usuario
    const session = await getSessionFromCookie();
    let activeBranchId = null;
    if (session) {
      const sessionData = await prisma.session.findUnique({
        where: { id: session.id },
        select: { activeBranchId: true }
      });
      activeBranchId = sessionData?.activeBranchId;
    }

    // Obtener lista de precios por defecto
    const defaultPriceList = await prisma.priceList.findFirst({
      where: {
        tenantId: tenant.id,
        isDefault: true,
        isActive: true
      },
      select: { id: true }
    });

    // Formatear respuesta
    const formattedProducts = products.map((product) => {
      // Obtener stock de la sucursal activa
      const activeStock = activeBranchId
        ? product.stocks.find(stock => stock.branch.id === activeBranchId)
        : product.stocks.find(stock => stock.branch.isDefault);

      // Obtener precio de la lista por defecto
      const defaultPrice = defaultPriceList
        ? product.productPrices.find(pp => pp.priceList.id === defaultPriceList.id)
        : product.productPrices.find(pp => pp.priceList.isDefault);

      return {
        ...product,
        years: product.productYears.map((py) => py.year),
        brands: product.productBrands.map((pb) => pb.brand),
        models: product.productModels.map((pm) => pm.model),
        colors: product.productColors.map((pc) => pc.color),
        sizes: product.productSizes.map((ps) => ps.size),
        prices: product.productPrices.map((pp) => ({
          priceList: pp.priceList,
          price: pp.price,
        })),
        stocks: product.stocks.map((stock) => ({
          branch: stock.branch,
          stock: stock.stock,
          apartado: stock.apartado,
          minStock: stock.minStock,
        })),
        productImages: product.productImages || [],
        // Agregar campos calculados para la tabla
        stock: activeStock ? parseFloat(activeStock.stock.toString()) : 0,
        apartado: activeStock ? parseFloat((activeStock.apartado || 0).toString()) : 0,
        minStock: activeStock ? parseFloat((activeStock.minStock || 0).toString()) : 0,
        price: defaultPrice ? parseFloat(defaultPrice.price.toString()) : 0,
        // Remover las relaciones intermedias
        productYears: undefined,
        productBrands: undefined,
        productModels: undefined,
        productColors: undefined,
        productSizes: undefined,
        productPrices: undefined,
      };
    });

    return NextResponse.json({
      products: formattedProducts,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error('Error al obtener productos:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

// POST /api/products - Crear nuevo producto
export async function POST(request: NextRequest) {
  try {
    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    // Validar permiso para crear productos
    const permissionError = await requirePermission(request, 'PRODUCTS_CREATE');
    if (permissionError) {
      return NextResponse.json(
        { error: permissionError.error },
        { status: permissionError.status }
      );
    }

    const body = await request.json();
    const {
      sku,
      name,
      description,
      prices = [],
      cost,
      hasTax = false,
      ivaRate,
      iepsRate,
      categoryId,
      isActive = true,
      includeOnline = false,
      stocks = [],
      barcode,
      weight,
      dimensions,
      requiresOwnBox = false,
      imageUrl, // Legacy - mantener compatibilidad
      imageUrls = [], // Nuevo - array de URLs de imágenes
      claveSat,
      claveUnidad,
      // Características
      yearIds = [],
      brandIds = [],
      modelIds = [],
      colorIds = [],
      sizeIds = [],
    } = body;

    // Validaciones básicas
    if (!sku || !name) {
      return NextResponse.json(
        { error: 'SKU y nombre son requeridos' },
        { status: 400 }
      );
    }

    if (!cost || parseFloat(cost) <= 0) {
      return NextResponse.json(
        { error: 'El costo debe ser mayor a 0' },
        { status: 400 }
      );
    }

    // Verificar que el SKU no esté duplicado en el tenant
    const existingProduct = await prisma.product.findFirst({
      where: {
        tenantId: tenant.id,
        sku: sku,
        deletedAt: null,
      },
    });

    if (existingProduct) {
      return NextResponse.json(
        { error: 'Ya existe un producto con este SKU' },
        { status: 400 }
      );
    }

    // Validar límite de productos del plan
    const currentProductsCount = await prisma.product.count({
      where: {
        tenantId: tenant.id,
        deletedAt: null
      }
    });

    const limitCheck = await checkNumericLimit(tenant.id, 'MAX_PRODUCTS', currentProductsCount);
    if (!limitCheck.allowed) {
      return NextResponse.json(
        { error: limitCheck.error || 'Has alcanzado el límite de productos de tu plan' },
        { status: 403 }
      );
    }

    // Validar que la categoría existe si se proporciona
    if (categoryId) {
      const category = await prisma.category.findFirst({
        where: {
          id: categoryId,
          tenantId: tenant.id,
        },
      });

      if (!category) {
        return NextResponse.json(
          { error: 'La categoría seleccionada no existe' },
          { status: 400 }
        );
      }
    }

    // Validar que los modelos pertenecen a las marcas seleccionadas
    if (modelIds.length > 0 && brandIds.length > 0) {
      const models = await prisma.model.findMany({
        where: {
          id: { in: modelIds },
          tenantId: tenant.id,
        },
      });

      const invalidModels = models.filter(
        (model) => !brandIds.includes(model.brandId)
      );

      if (invalidModels.length > 0) {
        return NextResponse.json(
          { error: 'Algunos modelos no pertenecen a las marcas seleccionadas' },
          { status: 400 }
        );
      }
    }

    // Crear producto con sus características en una transacción
    const product = await prisma.$transaction(async (tx) => {
      // Crear el producto
      const newProduct = await tx.product.create({
        data: {
          tenantId: tenant.id,
          sku,
          name,
          description: description || null,
          cost: parseFloat(cost),
          hasTax,
          ivaRate: hasTax && ivaRate ? parseFloat(ivaRate) : null,
          iepsRate: hasTax && iepsRate ? parseFloat(iepsRate) : null,
          categoryId: categoryId || null,
          isActive,
          includeOnline,
          barcode: barcode || null,
          weight: weight ? parseFloat(weight) : null,
          dimensions: dimensions || null,
          requiresOwnBox: requiresOwnBox || false,
          imageUrl: imageUrl || null,
          claveSat: claveSat || null,
          claveUnidad: claveUnidad || null,
        },
      });

      // Crear relaciones con características
      if (yearIds.length > 0) {
        await tx.productYear.createMany({
          data: yearIds.map((yearId: string) => ({
            tenantId: tenant.id,
            productId: newProduct.id,
            yearId,
          })),
        });
      }

      if (brandIds.length > 0) {
        await tx.productBrand.createMany({
          data: brandIds.map((brandId: string) => ({
            tenantId: tenant.id,
            productId: newProduct.id,
            brandId,
          })),
        });
      }

      if (modelIds.length > 0) {
        await tx.productModel.createMany({
          data: modelIds.map((modelId: string) => ({
            tenantId: tenant.id,
            productId: newProduct.id,
            modelId,
          })),
        });
      }

      if (colorIds.length > 0) {
        await tx.productColor.createMany({
          data: colorIds.map((colorId: string) => ({
            tenantId: tenant.id,
            productId: newProduct.id,
            colorId,
          })),
        });
      }

      if (sizeIds.length > 0) {
        await tx.productSize.createMany({
          data: sizeIds.map((sizeId: string) => ({
            tenantId: tenant.id,
            productId: newProduct.id,
            sizeId,
          })),
        });
      }

      // Procesar imágenes
      // Migración lazy: si viene imageUrl legacy, agregarlo al array
      const allImageUrls = Array.isArray(imageUrls) ? [...imageUrls] : [];
      if (imageUrl && typeof imageUrl === 'string' && imageUrl.trim()) {
        // Si no está ya en el array, agregarlo al inicio
        if (!allImageUrls.includes(imageUrl.trim())) {
          allImageUrls.unshift(imageUrl.trim());
        }
      }

      // Crear ProductImage para cada URL
      if (allImageUrls.length > 0) {
        // Validar máximo de imágenes
        if (allImageUrls.length > 8) {
          throw new Error('Máximo 8 imágenes por producto');
        }

        await tx.productImage.createMany({
          data: allImageUrls
            .filter((url: string) => url && typeof url === 'string' && url.trim())
            .map((url: string, index: number) => ({
              tenantId: tenant.id,
              productId: newProduct.id,
              imageUrl: url.trim(),
              position: index,
            })),
        });
      }

      // Obtener lista de precios por defecto
      const defaultPriceList = await tx.priceList.findFirst({
        where: {
          tenantId: tenant.id,
          isDefault: true,
        },
      });

      if (!defaultPriceList) {
        throw new Error('No se encontró la lista de precios por defecto');
      }

      const priceEntries = Array.isArray(prices)
        ? prices.filter((entry: any) => entry && entry.priceListId)
        : [];
      const defaultPriceEntry = priceEntries.find((p: any) => p.priceListId === defaultPriceList.id);

      if (!defaultPriceEntry || !defaultPriceEntry.price || parseFloat(defaultPriceEntry.price) <= 0) {
        throw new Error('PRODUCT_DEFAULT_PRICE_REQUIRED');
      }

      const priceListIds = priceEntries.map((p: any) => p.priceListId);
      if (priceListIds.length !== new Set(priceListIds).size) {
        throw new Error('PRODUCT_PRICE_LIST_DUPLICATED');
      }

      const priceLists = await tx.priceList.findMany({
        where: {
          tenantId: tenant.id,
          id: { in: priceListIds },
          isActive: true,
        },
      });

      if (priceLists.length !== priceEntries.length) {
        throw new Error('PRODUCT_PRICE_LIST_INVALID');
      }

      priceEntries.forEach((priceEntry: any) => {
        if (!priceEntry.price || parseFloat(priceEntry.price) <= 0) {
          throw new Error('PRODUCT_PRICE_INVALID');
        }
      });

      await tx.productPrice.createMany({
        data: priceEntries.map((priceEntry: any) => ({
          tenantId: tenant.id,
          productId: newProduct.id,
          priceListId: priceEntry.priceListId,
          price: parseFloat(priceEntry.price),
        })),
      });

      const stockEntries = Array.isArray(stocks)
        ? stocks.filter((entry: any) => entry && entry.branchId)
        : [];
      if (stockEntries.length > 0) {
        const branchIds = stockEntries.map((stockEntry: any) => stockEntry.branchId);
        const branches = await tx.branch.findMany({
          where: {
            tenantId: tenant.id,
            id: { in: branchIds },
          },
        });

        if (branches.length !== stockEntries.length) {
          throw new Error('PRODUCT_STOCK_BRANCH_INVALID');
        }

        stockEntries.forEach((stockEntry: any) => {
          if (stockEntry.stock !== undefined && parseFloat(stockEntry.stock) < 0) {
            throw new Error('PRODUCT_STOCK_INVALID');
          }
          if (stockEntry.minStock !== undefined && parseFloat(stockEntry.minStock) < 0) {
            throw new Error('PRODUCT_STOCK_MIN_INVALID');
          }
        });

        await tx.productStock.createMany({
          data: stockEntries.map((stockEntry: any) => ({
            tenantId: tenant.id,
            productId: newProduct.id,
            branchId: stockEntry.branchId,
            stock: parseFloat(stockEntry.stock || 0),
            minStock: stockEntry.minStock ? parseFloat(stockEntry.minStock) : null,
          })),
        });
      } else {
        // Inicializar stock en cero para sucursales existentes
        const branches = await tx.branch.findMany({
          where: { tenantId: tenant.id },
          select: { id: true },
        });

        if (branches.length > 0) {
          await tx.productStock.createMany({
            data: branches.map((branch) => ({
              tenantId: tenant.id,
              productId: newProduct.id,
              branchId: branch.id,
              stock: 0,
              minStock: null,
            })),
          });
        }
      }

      return newProduct;
    });

    // Obtener el producto creado con sus características
    const createdProduct = await prisma.product.findUnique({
      where: { id: product.id },
      include: {
        category: true,
        productYears: { include: { year: true } },
        productBrands: { include: { brand: true } },
        productModels: { include: { model: true } },
        productColors: { include: { color: true } },
        productSizes: { include: { size: true } },
      },
    });

    // Crear registro de auditoría
    try {
      const session = await getSessionFromCookie(request);
      await createProductAuditLog({
        tenantId: tenant.id,
        productId: createdProduct.id,
        actorTenantUserId: session?.tenantUserId,
        action: 'CREAR_PRODUCTO',
        oldData: null,
        newData: createdProduct,
        notes: 'Producto creado',
      });
    } catch (auditError) {
      console.error('Error creating product audit log:', auditError);
      // No fallar la operación por error de auditoría
    }

    return NextResponse.json({ product: createdProduct }, { status: 201 });
  } catch (error) {
    console.error('Error al crear producto:', error);
    if (error instanceof Error && error.message === 'PRODUCT_DEFAULT_PRICE_REQUIRED') {
      return NextResponse.json(
        { error: 'El producto debe tener un precio válido en la lista de precios por defecto' },
        { status: 400 }
      );
    }

    if (error instanceof Error && error.message === 'PRODUCT_PRICE_LIST_DUPLICATED') {
      return NextResponse.json(
        { error: 'Se ha definido más de un precio para la misma lista de precios' },
        { status: 400 }
      );
    }

    if (error instanceof Error && error.message === 'PRODUCT_PRICE_LIST_INVALID') {
      return NextResponse.json(
        { error: 'Alguna lista de precios seleccionada no existe o no está activa' },
        { status: 400 }
      );
    }

    if (error instanceof Error && error.message === 'PRODUCT_PRICE_INVALID') {
      return NextResponse.json(
        { error: 'Todos los precios deben ser mayores a 0' },
        { status: 400 }
      );
    }

    if (error instanceof Error && error.message === 'PRODUCT_STOCK_BRANCH_INVALID') {
      return NextResponse.json(
        { error: 'Alguna sucursal seleccionada para el stock no existe' },
        { status: 400 }
      );
    }

    if (error instanceof Error && error.message === 'PRODUCT_STOCK_INVALID') {
      return NextResponse.json(
        { error: 'El stock no puede ser negativo' },
        { status: 400 }
      );
    }

    if (error instanceof Error && error.message === 'PRODUCT_STOCK_MIN_INVALID') {
      return NextResponse.json(
        { error: 'El stock mínimo no puede ser negativo' },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

