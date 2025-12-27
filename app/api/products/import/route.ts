import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest, getSessionFromCookie, requirePermission } from '@/lib/auth/session';
import { createProductAuditLog, PRODUCT_AUDIT_ACTIONS } from '@/lib/audit/product-audit';
import { checkNumericLimit } from '@/lib/plan-limits/check-limits';
import { PRODUCT_IMPORT_SCHEMA, ParsedProduct, ImportResult } from '@/lib/products/product-import-schema';
import { parseImageUrls } from '@/lib/products/product-import-validation';
import {
  generateSlug,
  calculateDepth,
  getNextPosition,
  calculatePath,
  rebuildClosureTable,
} from '@/lib/categories/category-helpers';

/**
 * POST /api/products/import - Importar productos en masa
 * 
 * Body esperado:
 * {
 *   products: ParsedProduct[] - Array de productos ya validados y transformados
 *   mapping: Record<number, string> - Mapeo usado (para referencia)
 *   skipDuplicates?: boolean - Si se deben saltar SKUs duplicados (default: true)
 * }
 */
export async function POST(request: NextRequest) {
  try {
    // Verificar autenticación
    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    // Extraer parámetros del body primero
    const body = await request.json();
    const {
      products,
      mapping,
      importMode = 'create-only', // 'create-only' | 'update-only' | 'upsert'
      autoCreateFeatures = true
    } = body;

    // Validar permiso de importación
    const permissionError = await requirePermission(request, 'PRODUCTS_IMPORT');
    if (permissionError) {
      return NextResponse.json(
        { error: permissionError.error },
        { status: permissionError.status }
      );
    }

    // Validar permisos adicionales según el modo de importación
    if (importMode === 'create-only') {
      const createPermissionError = await requirePermission(request, 'PRODUCTS_CREATE');
      if (createPermissionError) {
        return NextResponse.json(
          { error: createPermissionError.error },
          { status: createPermissionError.status }
        );
      }
    } else if (importMode === 'update-only') {
      const permissionError = await requirePermission(request, 'PRODUCTS_EDIT');
      if (permissionError) {
        return NextResponse.json(
          { error: permissionError.error },
          { status: permissionError.status }
        );
      }
    } else if (importMode === 'upsert') {
      // Requiere ambos permisos para upsert
      const createError = await requirePermission(request, 'PRODUCTS_CREATE');
      const editError = await requirePermission(request, 'PRODUCTS_EDIT');
      if (createError || editError) {
        return NextResponse.json(
          { error: 'Se requieren permisos de crear y editar productos para este modo' },
          { status: 403 }
        );
      }
    }

    // Validar que se recibieron productos
    if (!products || !Array.isArray(products) || products.length === 0) {
      return NextResponse.json(
        { error: 'No se recibieron productos para importar' },
        { status: 400 }
      );
    }

    // Verificar límite de productos del plan
    const currentProductsCount = await prisma.product.count({
      where: {
        tenantId: tenant.id,
        deletedAt: null
      }
    });

    const limitCheck = await checkNumericLimit(
      tenant.id,
      'MAX_PRODUCTS',
      currentProductsCount + products.length - 1 // -1 porque checkNumericLimit verifica si el PRÓXIMO item es permitido
    );

    if (!limitCheck.allowed) {
      return NextResponse.json(
        {
          error: limitCheck.error || 'Has alcanzado el límite de productos de tu plan',
          limit: limitCheck.limit,
          current: currentProductsCount,
          trying: products.length
        },
        { status: 403 }
      );
    }

    // Obtener lista de precios por defecto
    const defaultPriceList = await prisma.priceList.findFirst({
      where: {
        tenantId: tenant.id,
        isDefault: true,
        isActive: true
      },
    });

    if (!defaultPriceList) {
      return NextResponse.json(
        { error: 'No se encontró una lista de precios por defecto. Configure una antes de importar.' },
        { status: 400 }
      );
    }

    // Obtener sucursales activas para inicializar stock
    const branches = await prisma.branch.findMany({
      where: {
        tenantId: tenant.id,
        status: 'ACTIVE'
      },
      select: { id: true }
    });

    // Obtener SKUs existentes para verificar duplicados
    const existingSkus = await prisma.product.findMany({
      where: {
        tenantId: tenant.id,
        deletedAt: null
      },
      select: { sku: true }
    });
    const existingSkuSet = new Set(existingSkus.map(p => p.sku.toLowerCase()));

    // Obtener sesión para auditoría
    const session = await getSessionFromCookie(request);

    // Contador de características creadas
    const createdFeaturesCount = {
      categories: 0,
      brands: 0,
      models: 0,
      years: 0,
      colors: 0,
      sizes: 0,
    };

    // Función auxiliar para buscar o crear categoría
    const findOrCreateCategory = async (categoryName: string): Promise<string | null> => {
      if (!categoryName) return null;
      const trimmedName = categoryName.trim();

      let category = await prisma.category.findFirst({
        where: {
          tenantId: tenant.id,
          name: { equals: trimmedName, mode: 'insensitive' }
        }
      });

      if (!category && autoCreateFeatures) {
        // Usar las funciones helper para crear la categoría correctamente
        const slug = await generateSlug(trimmedName, tenant.id, null);
        const depth = await calculateDepth(null);
        const position = await getNextPosition(tenant.id, null);

        category = await prisma.category.create({
          data: {
            tenantId: tenant.id,
            name: trimmedName,
            slug,
            parentId: null,
            depth,
            path: slug, // Se actualizará después
            position,
            isLeaf: true,
          }
        });

        // Actualizar el path y reconstruir closure table
        const path = await calculatePath(category.id);
        await prisma.category.update({
          where: { id: category.id },
          data: { path },
        });
        await rebuildClosureTable(category.id);

        createdFeaturesCount.categories++;
      }

      return category?.id || null;
    };

    // Función auxiliar para buscar o crear marcas
    const findOrCreateBrands = async (brandNames: string): Promise<string[]> => {
      if (!brandNames) return [];
      const names = brandNames.split(',').map(n => n.trim()).filter(Boolean);
      const ids: string[] = [];

      for (const name of names) {
        let brand = await prisma.brand.findFirst({
          where: {
            tenantId: tenant.id,
            name: { equals: name, mode: 'insensitive' }
          }
        });

        if (!brand && autoCreateFeatures) {
          brand = await prisma.brand.create({
            data: {
              tenantId: tenant.id,
              name: name,
            }
          });
          createdFeaturesCount.brands++;
        }

        if (brand) {
          ids.push(brand.id);
        }
      }

      return ids;
    };

    // Función auxiliar para buscar o crear modelos
    const findOrCreateModels = async (modelNames: string): Promise<string[]> => {
      if (!modelNames) return [];
      const names = modelNames.split(',').map(n => n.trim()).filter(Boolean);
      const ids: string[] = [];

      for (const name of names) {
        let model = await prisma.model.findFirst({
          where: {
            tenantId: tenant.id,
            name: { equals: name, mode: 'insensitive' }
          }
        });

        if (!model && autoCreateFeatures) {
          model = await prisma.model.create({
            data: {
              tenantId: tenant.id,
              name: name,
            }
          });
          createdFeaturesCount.models++;
        }

        if (model) {
          ids.push(model.id);
        }
      }

      return ids;
    };

    // Función auxiliar para buscar o crear años
    const findOrCreateYears = async (yearValues: string): Promise<string[]> => {
      if (!yearValues) return [];
      const values = yearValues.split(',').map(v => v.trim()).filter(Boolean);
      const ids: string[] = [];

      for (const value of values) {
        let year = await prisma.year.findFirst({
          where: {
            tenantId: tenant.id,
            value: { equals: value, mode: 'insensitive' }
          }
        });

        if (!year && autoCreateFeatures) {
          year = await prisma.year.create({
            data: {
              tenantId: tenant.id,
              value: value,
            }
          });
          createdFeaturesCount.years++;
        }

        if (year) {
          ids.push(year.id);
        }
      }

      return ids;
    };

    // Función auxiliar para buscar o crear colores
    const findOrCreateColors = async (colorNames: string): Promise<string[]> => {
      if (!colorNames) return [];
      const names = colorNames.split(',').map(n => n.trim()).filter(Boolean);
      const ids: string[] = [];

      for (const name of names) {
        let color = await prisma.color.findFirst({
          where: {
            tenantId: tenant.id,
            name: { equals: name, mode: 'insensitive' }
          }
        });

        if (!color && autoCreateFeatures) {
          color = await prisma.color.create({
            data: {
              tenantId: tenant.id,
              name: name,
            }
          });
          createdFeaturesCount.colors++;
        }

        if (color) {
          ids.push(color.id);
        }
      }

      return ids;
    };

    // Función auxiliar para buscar o crear tallas
    const findOrCreateSizes = async (sizeNames: string): Promise<string[]> => {
      if (!sizeNames) return [];
      const names = sizeNames.split(',').map(n => n.trim()).filter(Boolean);
      const ids: string[] = [];

      for (const name of names) {
        let size = await prisma.size.findFirst({
          where: {
            tenantId: tenant.id,
            name: { equals: name, mode: 'insensitive' }
          }
        });

        if (!size && autoCreateFeatures) {
          size = await prisma.size.create({
            data: {
              tenantId: tenant.id,
              name: name,
            }
          });
          createdFeaturesCount.sizes++;
        }

        if (size) {
          ids.push(size.id);
        }
      }

      return ids;
    };

    // Función para actualizar un producto existente
    const updateExistingProduct = async (
      productId: string,
      productData: ParsedProduct,
      categoryId: string | null,
      brandIds: string[],
      modelIds: string[],
      yearIds: string[],
      colorIds: string[],
      sizeIds: string[]
    ) => {
      return await prisma.$transaction(async (tx) => {
        // Construir objeto de actualización solo con campos proporcionados
        const updateData: any = {};

        if (productData.name !== undefined) updateData.name = productData.name.trim();
        if (productData.description !== undefined) updateData.description = productData.description?.trim() || null;
        if (productData.cost !== undefined) updateData.cost = productData.cost;
        if (productData.hasTax !== undefined) updateData.hasTax = productData.hasTax;
        if (productData.ivaRate !== undefined) updateData.ivaRate = productData.ivaRate ? parseFloat(productData.ivaRate.toString()) / 100 : null;
        if (productData.iepsRate !== undefined) updateData.iepsRate = productData.iepsRate ? parseFloat(productData.iepsRate.toString()) / 100 : null;
        if (productData.isActive !== undefined) updateData.isActive = productData.isActive;
        if (productData.includeOnline !== undefined) updateData.includeOnline = productData.includeOnline;
        if (productData.barcode !== undefined) updateData.barcode = productData.barcode?.trim() || null;
        if (productData.weight !== undefined) updateData.weight = productData.weight ?? null;
        if (productData.category !== undefined) updateData.categoryId = categoryId;
        if (productData.claveSat !== undefined) updateData.claveSat = productData.claveSat?.trim() || null;
        if (productData.claveUnidad !== undefined) updateData.claveUnidad = productData.claveUnidad?.trim() || null;

        // Actualizar producto
        const updatedProduct = await tx.product.update({
          where: { id: productId },
          data: updateData,
        });

        // Actualizar precios si se proporcionaron
        if (productData.prices !== undefined && Array.isArray(productData.prices) && productData.prices.length > 0) {
          // Eliminar precios existentes
          await tx.productPrice.deleteMany({
            where: {
              productId: productId,
              tenantId: tenant.id,
            },
          });

          // Crear nuevos precios
          const priceEntries = productData.prices
            .filter((p: any) => p.priceListId && p.price > 0)
            .map((p: any) => ({
              tenantId: tenant.id,
              productId: productId,
              priceListId: p.priceListId,
              price: p.price,
            }));

          if (priceEntries.length > 0) {
            await tx.productPrice.createMany({
              data: priceEntries,
            });
          }
        }

        // Actualizar stocks si se proporcionaron
        if (productData.stocks !== undefined && Array.isArray(productData.stocks) && productData.stocks.length > 0) {
          // Eliminar stocks existentes
          await tx.productStock.deleteMany({
            where: {
              productId: productId,
              tenantId: tenant.id,
            },
          });

          // Crear nuevos stocks
          const stockEntries = productData.stocks
            .filter((s: any) => s.branchId && s.stock >= 0)
            .map((s: any) => ({
              tenantId: tenant.id,
              productId: productId,
              branchId: s.branchId,
              stock: s.stock,
              minStock: null,
            }));

          if (stockEntries.length > 0) {
            await tx.productStock.createMany({
              data: stockEntries,
            });
          }

          // Inicializar stock en 0 para sucursales no especificadas
          const specifiedBranchIds = new Set(productData.stocks.map((s: any) => s.branchId));
          const missingBranches = branches.filter(b => !specifiedBranchIds.has(b.id));
          if (missingBranches.length > 0) {
            await tx.productStock.createMany({
              data: missingBranches.map((branch) => ({
                tenantId: tenant.id,
                productId: productId,
                branchId: branch.id,
                stock: 0,
                minStock: null,
              })),
            });
          }
        }

        // Actualizar características: eliminar todas y crear nuevas
        await tx.productYear.deleteMany({ where: { productId: productId } });
        await tx.productBrand.deleteMany({ where: { productId: productId } });
        await tx.productModel.deleteMany({ where: { productId: productId } });
        await tx.productColor.deleteMany({ where: { productId: productId } });
        await tx.productSize.deleteMany({ where: { productId: productId } });

        if (yearIds.length > 0) {
          await tx.productYear.createMany({
            data: yearIds.map((yearId: string) => ({
              tenantId: tenant.id,
              productId: productId,
              yearId,
            })),
          });
        }

        if (brandIds.length > 0) {
          await tx.productBrand.createMany({
            data: brandIds.map((brandId: string) => ({
              tenantId: tenant.id,
              productId: productId,
              brandId,
            })),
          });
        }

        if (modelIds.length > 0) {
          await tx.productModel.createMany({
            data: modelIds.map((modelId: string) => ({
              tenantId: tenant.id,
              productId: productId,
              modelId,
            })),
          });
        }

        if (colorIds.length > 0) {
          await tx.productColor.createMany({
            data: colorIds.map((colorId: string) => ({
              tenantId: tenant.id,
              productId: productId,
              colorId,
            })),
          });
        }

        if (sizeIds.length > 0) {
          await tx.productSize.createMany({
            data: sizeIds.map((sizeId: string) => ({
              tenantId: tenant.id,
              productId: productId,
              sizeId,
            })),
          });
        }

        // Actualizar imágenes si se proporcionaron
        if (productData.images !== undefined) {
          // Eliminar imágenes existentes
          await tx.productImage.deleteMany({
            where: {
              productId: productId,
              tenantId: tenant.id,
            },
          });

          // Crear nuevas imágenes si se proporcionaron
          if (productData.images && typeof productData.images === 'string' && productData.images.trim()) {
            const { validUrls } = parseImageUrls(productData.images);

            if (validUrls.length > 0) {
              // Validar máximo de imágenes (8 según el código existente)
              if (validUrls.length > 8) {
                throw new Error('Máximo 8 imágenes por producto');
              }

              // Crear ProductImage para cada URL válida
              await tx.productImage.createMany({
                data: validUrls.map((url, index) => ({
                  tenantId: tenant.id,
                  productId: productId,
                  imageUrl: url.trim(),
                  position: index,
                })),
              });
            }
          }
        }

        return updatedProduct;
      });
    };

    // Preparar resultado
    const result: ImportResult = {
      total: products.length,
      successful: 0,
      failed: 0,
      errors: [],
      createdProducts: [],
      updatedProducts: [],
      createdFeatures: {
        categories: 0,
        brands: 0,
        models: 0,
        years: 0,
        colors: 0,
        sizes: 0,
      }
    };

    // Procesar cada producto
    for (let i = 0; i < products.length; i++) {
      const productData = products[i] as ParsedProduct;

      try {
        // Validar campos requeridos
        if (!productData.sku || !productData.name) {
          result.errors.push({
            rowIndex: i,
            sku: productData.sku,
            errors: ['SKU y Nombre son requeridos']
          });
          result.failed++;
          continue;
        }

        if (!productData.cost || productData.cost <= 0) {
          result.errors.push({
            rowIndex: i,
            sku: productData.sku,
            errors: ['El costo debe ser mayor a 0']
          });
          result.failed++;
          continue;
        }

        // Validar que haya al menos un precio dinámico
        const hasPrice = productData.prices && Array.isArray(productData.prices) &&
          productData.prices.some((p: any) => p.price > 0);

        if (!hasPrice) {
          result.errors.push({
            rowIndex: i,
            sku: productData.sku,
            errors: ['Se requiere al menos un precio válido en alguna lista de precios']
          });
          result.failed++;
          continue;
        }

        // Verificar si el producto existe
        const existingProduct = await prisma.product.findFirst({
          where: {
            tenantId: tenant.id,
            sku: productData.sku.trim(),
            deletedAt: null
          }
        });

        const productExists = !!existingProduct;

        // Lógica según el modo de importación
        if (importMode === 'create-only' && productExists) {
          result.errors.push({
            rowIndex: i,
            sku: productData.sku,
            errors: ['SKU ya existe (modo: solo crear)']
          });
          result.failed++;
          continue;
        }

        if (importMode === 'update-only' && !productExists) {
          result.errors.push({
            rowIndex: i,
            sku: productData.sku,
            errors: ['SKU no existe (modo: solo actualizar)']
          });
          result.failed++;
          continue;
        }

        // Buscar o crear IDs de características
        const categoryId = productData.category
          ? await findOrCreateCategory(productData.category)
          : null;

        // Validar categoría si se proporcionó y no se creó automáticamente
        if (productData.category && !categoryId && !autoCreateFeatures) {
          result.errors.push({
            rowIndex: i,
            sku: productData.sku,
            errors: [`Categoría "${productData.category}" no encontrada. Asegúrese de que exista en el sistema.`]
          });
          // Continuar pero sin categoría
        }

        const brandIds = productData.brand
          ? await findOrCreateBrands(productData.brand)
          : [];

        const modelIds = productData.model
          ? await findOrCreateModels(productData.model)
          : [];

        const yearIds = productData.year
          ? await findOrCreateYears(productData.year)
          : [];

        const colorIds = productData.color
          ? await findOrCreateColors(productData.color)
          : [];

        const sizeIds = productData.size
          ? await findOrCreateSizes(productData.size)
          : [];

        // Advertencias para características no encontradas (solo si no se crean automáticamente)
        const warnings: string[] = [];
        if (!autoCreateFeatures) {
          if (productData.brand) {
            const providedBrands = productData.brand.split(',').map(b => b.trim()).filter(Boolean);
            if (brandIds.length < providedBrands.length) {
              warnings.push(`Algunas marcas no se encontraron`);
            }
          }
          if (productData.model) {
            const providedModels = productData.model.split(',').map(m => m.trim()).filter(Boolean);
            if (modelIds.length < providedModels.length) {
              warnings.push(`Algunos modelos no se encontraron`);
            }
          }
          if (productData.year) {
            const providedYears = productData.year.split(',').map(y => y.trim()).filter(Boolean);
            if (yearIds.length < providedYears.length) {
              warnings.push(`Algunos años no se encontraron`);
            }
          }
          if (productData.color) {
            const providedColors = productData.color.split(',').map(c => c.trim()).filter(Boolean);
            if (colorIds.length < providedColors.length) {
              warnings.push(`Algunos colores no se encontraron`);
            }
          }
          if (productData.size) {
            const providedSizes = productData.size.split(',').map(s => s.trim()).filter(Boolean);
            if (sizeIds.length < providedSizes.length) {
              warnings.push(`Algunas tallas/tamaños no se encontraron`);
            }
          }
        }

        // Decidir si crear o actualizar
        let processedProduct;
        let isUpdate = false;

        if (productExists && (importMode === 'update-only' || importMode === 'upsert')) {
          // Actualizar producto existente
          isUpdate = true;
          processedProduct = await updateExistingProduct(
            existingProduct!.id,
            productData,
            categoryId,
            brandIds,
            modelIds,
            yearIds,
            colorIds,
            sizeIds
          );
        } else {
          // Crear producto nuevo
          processedProduct = await prisma.$transaction(async (tx) => {
            // Crear producto
            const newProduct = await tx.product.create({
              data: {
                tenantId: tenant.id,
                sku: productData.sku.trim(),
                name: productData.name.trim(),
                description: productData.description?.trim() || null,
                cost: productData.cost,
                hasTax: productData.hasTax ?? false,
                ivaRate: productData.ivaRate ? parseFloat(productData.ivaRate.toString()) / 100 : null,
                iepsRate: productData.iepsRate ? parseFloat(productData.iepsRate.toString()) / 100 : null,
                categoryId: categoryId,
                isActive: productData.isActive ?? true,
                includeOnline: productData.includeOnline ?? false,
                barcode: productData.barcode?.trim() || null,
                weight: productData.weight ?? null,
                claveSat: productData.claveSat?.trim() || null,
                claveUnidad: productData.claveUnidad?.trim() || null,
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

            // Procesar precios dinámicos o precio básico
            if (productData.prices && Array.isArray(productData.prices) && productData.prices.length > 0) {
              // Crear precios para cada lista especificada
              const priceEntries = productData.prices
                .filter((p: any) => p.priceListId && p.price > 0)
                .map((p: any) => ({
                  tenantId: tenant.id,
                  productId: newProduct.id,
                  priceListId: p.priceListId,
                  price: p.price,
                }));

              if (priceEntries.length > 0) {
                await tx.productPrice.createMany({
                  data: priceEntries,
                });
              }
            } else {
              throw new Error('Se requiere al menos un precio válido en alguna lista de precios');
            }

            // Procesar stocks dinámicos o inicializar en 0
            if (productData.stocks && Array.isArray(productData.stocks) && productData.stocks.length > 0) {
              // Crear stocks para cada sucursal especificada
              const stockEntries = productData.stocks
                .filter((s: any) => s.branchId && s.stock !== null && s.stock !== undefined)
                .map((s: any) => ({
                  tenantId: tenant.id,
                  productId: newProduct.id,
                  branchId: s.branchId,
                  stock: Math.max(0, s.stock || 0),
                  minStock: null,
                }));

              if (stockEntries.length > 0) {
                await tx.productStock.createMany({
                  data: stockEntries,
                });
              }

              // Inicializar stock en 0 para sucursales no especificadas
              const specifiedBranchIds = new Set(productData.stocks.map((s: any) => s.branchId).filter(Boolean));
              const missingBranches = branches.filter(b => !specifiedBranchIds.has(b.id));
              if (missingBranches.length > 0) {
                await tx.productStock.createMany({
                  data: missingBranches.map((branch) => ({
                    tenantId: tenant.id,
                    productId: newProduct.id,
                    branchId: branch.id,
                    stock: 0,
                    minStock: null,
                  })),
                });
              }
            } else {
              // Inicializar stock en 0 para todas las sucursales si no hay stocks mapeados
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

            // Procesar imágenes si se proporcionaron
            if (productData.images && typeof productData.images === 'string' && productData.images.trim()) {
              const { validUrls } = parseImageUrls(productData.images);

              if (validUrls.length > 0) {
                // Validar máximo de imágenes (8 según el código existente)
                if (validUrls.length > 8) {
                  throw new Error('Máximo 8 imágenes por producto');
                }

                // Crear ProductImage para cada URL válida
                await tx.productImage.createMany({
                  data: validUrls.map((url, index) => ({
                    tenantId: tenant.id,
                    productId: newProduct.id,
                    imageUrl: url.trim(),
                    position: index,
                  })),
                });
              }
            }

            return newProduct;
          });
        }

        // Agregar SKU al set para evitar duplicados dentro del mismo lote
        existingSkuSet.add(productData.sku.toLowerCase());

        // Registrar en auditoría
        try {
          await createProductAuditLog({
            tenantId: tenant.id,
            productId: processedProduct.id,
            actorTenantUserId: session?.tenantUserId,
            action: isUpdate ? PRODUCT_AUDIT_ACTIONS.UPDATE : PRODUCT_AUDIT_ACTIONS.CREATE,
            oldData: isUpdate ? existingProduct : null,
            newData: processedProduct,
            notes: isUpdate ? 'Producto actualizado por importación masiva' : 'Producto creado por importación masiva',
          });
        } catch (auditError) {
          // No fallar por error de auditoría
          console.error('Error creating audit log:', auditError);
        }

        result.successful++;
        if (isUpdate) {
          result.updatedProducts.push({
            id: processedProduct.id,
            sku: processedProduct.sku,
            name: processedProduct.name,
          });
        } else {
          result.createdProducts.push({
            id: processedProduct.id,
            sku: processedProduct.sku,
            name: processedProduct.name,
          });
        }

        // Agregar advertencias si las hay (no bloquean la importación)
        if (warnings && warnings.length > 0) {
          // Las advertencias se agregan como errores informativos (no incrementan failed)
          result.errors.push({
            rowIndex: i,
            sku: productData.sku,
            errors: warnings,
          });
        }

      } catch (error: any) {
        console.error(`Error importing product at index ${i}:`, error);

        // Manejar error de SKU duplicado de Prisma
        if (error.code === 'P2002') {
          result.errors.push({
            rowIndex: i,
            sku: productData.sku,
            errors: ['SKU ya existe en el sistema']
          });
        } else {
          result.errors.push({
            rowIndex: i,
            sku: productData.sku,
            errors: [error.message || 'Error desconocido al crear producto']
          });
        }
        result.failed++;
      }
    }

    // Verificar límite final después de la importación
    if (result.successful > 0) {
      const newTotal = currentProductsCount + result.successful;
      const finalLimitCheck = await checkNumericLimit(tenant.id, 'MAX_PRODUCTS', newTotal - 1);

      if (!finalLimitCheck.allowed) {
        // Este caso no debería ocurrir si validamos al inicio, pero es una verificación de seguridad
        console.warn('Product limit exceeded after import:', {
          newTotal,
          limit: finalLimitCheck.limit
        });
      }
    }

    // Actualizar contadores de características creadas en el resultado
    result.createdFeatures = createdFeaturesCount;

    return NextResponse.json({
      success: true,
      ...result,
      message: result.successful > 0
        ? `Se procesaron ${result.successful} de ${result.total} productos (${result.createdProducts.length} creados, ${result.updatedProducts.length} actualizados)`
        : 'No se pudo procesar ningún producto'
    }, { status: result.successful > 0 ? 200 : 400 });

  } catch (error) {
    console.error('Error en importación de productos:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor al procesar la importación' },
      { status: 500 }
    );
  }
}

