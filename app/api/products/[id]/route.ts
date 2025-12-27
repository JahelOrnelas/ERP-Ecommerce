import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest, getSessionFromCookie, requirePermission } from '@/lib/auth/session';
import { createProductAuditLog, determineProductAction } from '@/lib/audit/product-audit';
import { emitProductStockChanged, emitProductPriceChanged, emitProductUpdated } from '@/lib/sse/database-events';

// GET /api/products/[id] - Obtener detalles de un producto
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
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

    const product = await prisma.product.findFirst({
      where: {
        id,
        tenantId: tenant.id,
        deletedAt: null,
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

    if (!product) {
      return NextResponse.json(
        { error: 'Producto no encontrado' },
        { status: 404 }
      );
    }

    // Formatear respuesta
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

    // Obtener stock de la sucursal activa
    const activeStock = activeBranchId
      ? product.stocks.find(stock => stock.branch.id === activeBranchId)
      : product.stocks.find(stock => stock.branch.isDefault);

    // Obtener precio de la lista por defecto
    const defaultPrice = defaultPriceList
      ? product.productPrices.find(pp => pp.priceList.id === defaultPriceList.id)
      : product.productPrices.find(pp => pp.priceList.isDefault);

    const formattedProduct = {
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

    return NextResponse.json({ product: formattedProduct });
  } catch (error) {
    console.error('Error al obtener producto:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

// PUT /api/products/[id] - Actualizar producto
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    // Validar permiso para editar productos
    const permissionError = await requirePermission(request, 'PRODUCTS_EDIT');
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
      prices,
      cost,
      hasTax,
      ivaRate,
      iepsRate,
      categoryId,
      isActive,
      includeOnline,
      stocks,
      barcode,
      weight,
      dimensions,
      requiresOwnBox,
      imageUrl, // Legacy - mantener compatibilidad
      imageUrls, // Nuevo - URLs de imágenes a mantener
      newImageUrls, // URLs de nuevas imágenes a agregar
      deletedImageIds, // IDs de imágenes a borrar
      imageOrder, // Nuevo orden de imágenes (array de IDs)
      claveSat,
      claveUnidad,
      // Características
      yearIds,
      brandIds,
      modelIds,
      colorIds,
      sizeIds,
    } = body;

    // Verificar que el producto existe y pertenece al tenant
    const existingProduct = await prisma.product.findFirst({
      where: {
        id,
        tenantId: tenant.id,
        deletedAt: null,
      },
    });

    if (!existingProduct) {
      return NextResponse.json(
        { error: 'Producto no encontrado' },
        { status: 404 }
      );
    }

    // Validaciones básicas
    if (name !== undefined && !name.trim()) {
      return NextResponse.json(
        { error: 'El nombre es requerido' },
        { status: 400 }
      );
    }

    if (cost !== undefined && cost !== null && parseFloat(cost) <= 0) {
      return NextResponse.json(
        { error: 'El costo debe ser mayor a 0' },
        { status: 400 }
      );
    }

    // Verificar que el SKU no esté duplicado (si se está cambiando)
    if (sku && sku !== existingProduct.sku) {
      const duplicateSku = await prisma.product.findFirst({
        where: {
          tenantId: tenant.id,
          sku: sku,
          deletedAt: null,
          id: { not: id },
        },
      });

      if (duplicateSku) {
        return NextResponse.json(
          { error: 'Ya existe un producto con este SKU' },
          { status: 400 }
        );
      }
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
    if (modelIds && brandIds && modelIds.length > 0 && brandIds.length > 0) {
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

    // Obtener stocks previos antes de la transacción
    const previousStocks = await prisma.productStock.findMany({
      where: {
        productId: id,
        tenantId: tenant.id,
      },
    });
    const previousStockMap = new Map(previousStocks.map(ps => [ps.branchId, ps.stock]));

    // Obtener precios previos antes de la transacción
    const previousPrices = await prisma.productPrice.findMany({
      where: {
        productId: id,
        tenantId: tenant.id,
      },
    });
    const previousPriceMap = new Map(previousPrices.map(pp => [pp.priceListId, pp.price]));

    // Actualizar producto con sus características en una transacción
    const product = await prisma.$transaction(async (tx) => {
      // Actualizar el producto
      const updateData: any = {};

      if (sku !== undefined) updateData.sku = sku;
      if (name !== undefined) updateData.name = name;
      if (description !== undefined) updateData.description = description || null;
      if (cost !== undefined) updateData.cost = cost ? parseFloat(cost) : null;
      if (hasTax !== undefined) updateData.hasTax = hasTax;
      if (ivaRate !== undefined) updateData.ivaRate = hasTax && ivaRate ? parseFloat(ivaRate) : null;
      if (iepsRate !== undefined) updateData.iepsRate = hasTax && iepsRate ? parseFloat(iepsRate) : null;
      if (categoryId !== undefined) updateData.categoryId = categoryId || null;
      if (isActive !== undefined) updateData.isActive = isActive;
      if (includeOnline !== undefined) updateData.includeOnline = includeOnline;
      if (barcode !== undefined) updateData.barcode = barcode || null;
      if (weight !== undefined) updateData.weight = weight ? parseFloat(weight) : null;
      if (dimensions !== undefined) updateData.dimensions = dimensions || null;
      if (requiresOwnBox !== undefined) updateData.requiresOwnBox = requiresOwnBox || false;
      if (imageUrl !== undefined) updateData.imageUrl = imageUrl || null;
      if (claveSat !== undefined) updateData.claveSat = claveSat || null;
      if (claveUnidad !== undefined) updateData.claveUnidad = claveUnidad || null;

      const updatedProduct = await tx.product.update({
        where: { id },
        data: updateData,
      });

      if (prices !== undefined) {
        // Validar lista de precios por defecto
        const defaultPriceList = await tx.priceList.findFirst({
          where: {
            tenantId: tenant.id,
            isDefault: true,
          },
        });

        if (!defaultPriceList) {
          throw new Error('PRODUCT_DEFAULT_PRICE_REQUIRED');
        }

        const priceEntries = Array.isArray(prices)
          ? prices.filter((entry: any) => entry && entry.priceListId)
          : [];
        const defaultPriceEntry = priceEntries.find((p: any) => p.priceListId === defaultPriceList.id);

        if (
          !defaultPriceEntry ||
          !defaultPriceEntry.price ||
          parseFloat(defaultPriceEntry.price) <= 0
        ) {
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

        await tx.productPrice.deleteMany({
          where: {
            productId: id,
            tenantId: tenant.id,
          },
        });

        if (priceEntries.length > 0) {
          await tx.productPrice.createMany({
            data: priceEntries.map((priceEntry: any) => ({
              tenantId: tenant.id,
              productId: id,
              priceListId: priceEntry.priceListId,
              price: parseFloat(priceEntry.price),
            })),
          });
        }
      }

      if (stocks !== undefined) {
        const stockEntries = Array.isArray(stocks)
          ? stocks.filter((entry: any) => entry && entry.branchId)
          : [];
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

        await tx.productStock.deleteMany({
          where: {
            productId: id,
            tenantId: tenant.id,
          },
        });

        if (stockEntries.length > 0) {
          await tx.productStock.createMany({
            data: stockEntries.map((stockEntry: any) => ({
              tenantId: tenant.id,
              productId: id,
              branchId: stockEntry.branchId,
              stock: parseFloat(stockEntry.stock || 0),
              minStock: stockEntry.minStock ? parseFloat(stockEntry.minStock) : null,
            })),
          });
        }
      }

      // Actualizar características si se proporcionan
      if (yearIds !== undefined) {
        // Eliminar relaciones existentes
        await tx.productYear.deleteMany({
          where: { productId: id },
        });
        // Crear nuevas relaciones
        if (yearIds.length > 0) {
          await tx.productYear.createMany({
            data: yearIds.map((yearId: string) => ({
              tenantId: tenant.id,
              productId: id,
              yearId,
            })),
          });
        }
      }

      if (brandIds !== undefined) {
        await tx.productBrand.deleteMany({
          where: { productId: id },
        });
        if (brandIds.length > 0) {
          await tx.productBrand.createMany({
            data: brandIds.map((brandId: string) => ({
              tenantId: tenant.id,
              productId: id,
              brandId,
            })),
          });
        }
      }

      if (modelIds !== undefined) {
        await tx.productModel.deleteMany({
          where: { productId: id },
        });
        if (modelIds.length > 0) {
          await tx.productModel.createMany({
            data: modelIds.map((modelId: string) => ({
              tenantId: tenant.id,
              productId: id,
              modelId,
            })),
          });
        }
      }

      if (colorIds !== undefined) {
        await tx.productColor.deleteMany({
          where: { productId: id },
        });
        if (colorIds.length > 0) {
          await tx.productColor.createMany({
            data: colorIds.map((colorId: string) => ({
              tenantId: tenant.id,
              productId: id,
              colorId,
            })),
          });
        }
      }

      if (sizeIds !== undefined) {
        await tx.productSize.deleteMany({
          where: { productId: id },
        });
        if (sizeIds.length > 0) {
          await tx.productSize.createMany({
            data: sizeIds.map((sizeId: string) => ({
              tenantId: tenant.id,
              productId: id,
              sizeId,
            })),
          });
        }
      }

      // Procesar imágenes
      // Migración lazy: si el producto tiene imageUrl pero no productImages, migrar
      const existingImages = await tx.productImage.findMany({
        where: {
          productId: id,
          tenantId: tenant.id,
        },
        orderBy: { position: 'asc' },
      });

      // Si hay imageUrl legacy pero no productImages, migrar
      if (existingProduct.imageUrl && existingImages.length === 0) {
        await tx.productImage.create({
          data: {
            tenantId: tenant.id,
            productId: id,
            imageUrl: existingProduct.imageUrl,
            position: 0,
          },
        });
      }

      // Si se proporcionan campos de imágenes, procesar cambios
      if (imageUrls !== undefined || newImageUrls !== undefined || deletedImageIds !== undefined) {
        // Borrar imágenes marcadas para eliminar
        if (deletedImageIds && Array.isArray(deletedImageIds) && deletedImageIds.length > 0) {
          // Obtener URLs de las imágenes a borrar para eliminar archivos físicos
          const imagesToDelete = await tx.productImage.findMany({
            where: {
              id: { in: deletedImageIds },
              productId: id,
              tenantId: tenant.id,
            },
          });

          // Borrar archivos físicos si son URLs locales
          for (const img of imagesToDelete) {
            if (img.imageUrl && img.imageUrl.startsWith('/uploads/products/')) {
              try {
                const filePath = path.join(process.cwd(), 'public', img.imageUrl);
                if (filePath.includes(tenant.id)) {
                  await fs.unlink(filePath);
                }
              } catch (fileError: any) {
                if (fileError.code !== 'ENOENT') {
                  console.error('Error al borrar archivo físico:', fileError);
                }
              }
            }
          }

          await tx.productImage.deleteMany({
            where: {
              id: { in: deletedImageIds },
              productId: id,
              tenantId: tenant.id,
            },
          });
        }

        // Obtener imágenes actuales después de borrar
        const currentImages = await tx.productImage.findMany({
          where: {
            productId: id,
            tenantId: tenant.id,
          },
          orderBy: { position: 'asc' },
        });

        // URLs de imágenes existentes a mantener
        const keepUrls = Array.isArray(imageUrls) ? imageUrls : [];

        // Filtrar imágenes actuales que NO están en keepUrls (las eliminamos si no están en la lista)
        const urlsToKeepSet = new Set(keepUrls);
        const imagesToRemove = currentImages.filter(img => !urlsToKeepSet.has(img.imageUrl));

        if (imagesToRemove.length > 0) {
          // Borrar archivos físicos
          for (const img of imagesToRemove) {
            if (img.imageUrl && img.imageUrl.startsWith('/uploads/products/')) {
              try {
                const filePath = path.join(process.cwd(), 'public', img.imageUrl);
                if (filePath.includes(tenant.id)) {
                  await fs.unlink(filePath);
                }
              } catch (fileError: any) {
                if (fileError.code !== 'ENOENT') {
                  console.error('Error al borrar archivo físico:', fileError);
                }
              }
            }
          }

          await tx.productImage.deleteMany({
            where: {
              id: { in: imagesToRemove.map(img => img.id) },
            },
          });
        }

        // Agregar nuevas imágenes
        const newUrls = Array.isArray(newImageUrls) ? newImageUrls : [];
        if (newUrls.length > 0) {
          // Validar máximo de imágenes
          const remainingImages = currentImages.filter(img => urlsToKeepSet.has(img.imageUrl));
          if (remainingImages.length + newUrls.length > 8) {
            throw new Error('Máximo 8 imágenes por producto');
          }

          const currentMaxPosition = remainingImages.length > 0
            ? Math.max(...remainingImages.map(img => img.position))
            : -1;

          await tx.productImage.createMany({
            data: newUrls
              .filter((url: string) => url && typeof url === 'string' && url.trim())
              .map((url: string, index: number) => ({
                tenantId: tenant.id,
                productId: id,
                imageUrl: url.trim(),
                position: currentMaxPosition + index + 1,
              })),
          });
        }

        // Reordenar imágenes si se proporciona imageOrder
        if (imageOrder && Array.isArray(imageOrder) && imageOrder.length > 0) {
          await Promise.all(
            imageOrder.map((imageId: string, index: number) =>
              tx.productImage.updateMany({
                where: {
                  id: imageId,
                  productId: id,
                  tenantId: tenant.id,
                },
                data: { position: index },
              })
            )
          );
        }
      }

      return updatedProduct;
    });

    // Obtener el producto actualizado con sus características
    const updatedProduct = await prisma.product.findUnique({
      where: { id: product.id },
      include: {
        category: true,
        productYears: { include: { year: true } },
        productBrands: { include: { brand: true } },
        productModels: { include: { model: true } },
        productColors: { include: { color: true } },
        productSizes: { include: { size: true } },
        productImages: {
          orderBy: { position: 'asc' },
          select: {
            id: true,
            imageUrl: true,
            position: true,
          },
        },
      },
    });

    // Crear registro de auditoría
    try {
      const session = await getSessionFromCookie(request);
      const action = determineProductAction(existingProduct, updatedProduct);
      await createProductAuditLog({
        tenantId: tenant.id,
        productId: id,
        actorTenantUserId: session?.tenantUserId,
        action,
        oldData: existingProduct,
        newData: updatedProduct,
      });
    } catch (auditError) {
      console.error('Error creating product audit log:', auditError);
      // No fallar la operación por error de auditoría
    }

    // Emitir eventos SSE para cambios de stock
    if (stocks !== undefined) {
      const updatedStocks = await prisma.productStock.findMany({
        where: {
          productId: id,
          tenantId: tenant.id,
        },
      });

      for (const updatedStock of updatedStocks) {
        const oldStockValue = previousStockMap.get(updatedStock.branchId);
        const oldStock = oldStockValue ? (typeof oldStockValue === 'number' ? oldStockValue : parseFloat(oldStockValue.toString())) : 0;
        const newStock = typeof updatedStock.stock === 'number' ? updatedStock.stock : parseFloat(updatedStock.stock.toString());

        if (oldStock !== newStock) {
          emitProductStockChanged(tenant.id, updatedStock.branchId, {
            productId: id,
            sku: updatedProduct.sku,
            name: updatedProduct.name,
            branchId: updatedStock.branchId,
            oldStock,
            newStock,
          });
        }
      }

      // Si se eliminaron stocks, emitir eventos también
      const updatedBranchIds = new Set(updatedStocks.map(us => us.branchId));
      for (const [branchId, oldStockValue] of previousStockMap.entries()) {
        if (!updatedBranchIds.has(branchId)) {
          const oldStock = oldStockValue ? (typeof oldStockValue === 'number' ? oldStockValue : parseFloat(oldStockValue.toString())) : 0;
          emitProductStockChanged(tenant.id, branchId, {
            productId: id,
            sku: updatedProduct.sku,
            name: updatedProduct.name,
            branchId,
            oldStock,
            newStock: 0,
          });
        }
      }
    }

    // Emitir eventos SSE para cambios de precios
    if (prices !== undefined) {
      const updatedPrices = await prisma.productPrice.findMany({
        where: {
          productId: id,
          tenantId: tenant.id,
        },
      });

      for (const updatedPrice of updatedPrices) {
        const oldPriceValue = previousPriceMap.get(updatedPrice.priceListId);
        const oldPrice = oldPriceValue ? (typeof oldPriceValue === 'number' ? oldPriceValue : parseFloat(oldPriceValue.toString())) : 0;
        const newPrice = typeof updatedPrice.price === 'number' ? updatedPrice.price : parseFloat(updatedPrice.price.toString());

        if (oldPrice !== newPrice) {
          emitProductPriceChanged(tenant.id, undefined, {
            productId: id,
            sku: updatedProduct.sku,
            name: updatedProduct.name,
            priceListId: updatedPrice.priceListId,
            oldPrice,
            newPrice,
          });
        }
      }

      // Si se eliminaron precios, emitir eventos también
      const updatedPriceListIds = new Set(updatedPrices.map(up => up.priceListId));
      for (const [priceListId, oldPriceValue] of previousPriceMap.entries()) {
        if (!updatedPriceListIds.has(priceListId)) {
          const oldPrice = oldPriceValue ? (typeof oldPriceValue === 'number' ? oldPriceValue : parseFloat(oldPriceValue.toString())) : 0;
          emitProductPriceChanged(tenant.id, undefined, {
            productId: id,
            sku: updatedProduct.sku,
            name: updatedProduct.name,
            priceListId,
            oldPrice,
            newPrice: 0,
          });
        }
      }
    }

    // Emitir evento general de producto actualizado si cambió algo relevante
    const hasRelevantChanges =
      sku !== undefined ||
      name !== undefined ||
      description !== undefined ||
      cost !== undefined ||
      isActive !== undefined ||
      categoryId !== undefined ||
      imageUrl !== undefined;

    if (hasRelevantChanges) {
      emitProductUpdated(tenant.id, undefined, {
        productId: id,
        sku: updatedProduct.sku,
        name: updatedProduct.name,
      });
    }

    return NextResponse.json({ product: updatedProduct });
  } catch (error) {
    console.error('Error al actualizar producto:', error);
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

// DELETE /api/products/[id] - Eliminar producto (soft delete)
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    // Validar permiso para eliminar productos
    const permissionError = await requirePermission(request, 'PRODUCTS_DELETE');
    if (permissionError) {
      return NextResponse.json(
        { error: permissionError.error },
        { status: permissionError.status }
      );
    }

    // Verificar que el producto existe y pertenece al tenant
    const existingProduct = await prisma.product.findFirst({
      where: {
        id,
        tenantId: tenant.id,
        deletedAt: null,
      },
    });

    if (!existingProduct) {
      return NextResponse.json(
        { error: 'Producto no encontrado' },
        { status: 404 }
      );
    }

    // Verificar si el producto tiene ventas asociadas
    const hasSales = await prisma.saleItem.findFirst({
      where: {
        productId: id,
        tenantId: tenant.id,
      },
    });

    if (hasSales) {
      return NextResponse.json(
        {
          error: 'No se puede eliminar el producto porque tiene ventas asociadas. Considere desactivarlo en su lugar.'
        },
        { status: 400 }
      );
    }

    // Desvincular todas las características del producto antes del soft delete
    await prisma.$transaction(async (tx) => {
      // Eliminar relaciones con características
      await tx.productYear.deleteMany({
        where: { productId: id }
      });

      await tx.productBrand.deleteMany({
        where: { productId: id }
      });

      await tx.productModel.deleteMany({
        where: { productId: id }
      });

      await tx.productColor.deleteMany({
        where: { productId: id }
      });

      await tx.productSize.deleteMany({
        where: { productId: id }
      });

      // Eliminar precios y stocks
      await tx.productPrice.deleteMany({
        where: { productId: id }
      });

      await tx.productStock.deleteMany({
        where: { productId: id }
      });

      // Soft delete del producto
      await tx.product.update({
        where: { id },
        data: { deletedAt: new Date() },
      });
    });

    // Crear registro de auditoría
    try {
      const session = await getSessionFromCookie(request);
      await createProductAuditLog({
        tenantId: tenant.id,
        productId: id,
        actorTenantUserId: session?.tenantUserId,
        action: 'ELIMINAR_PRODUCTO',
        oldData: existingProduct,
        newData: { ...existingProduct, deletedAt: new Date() },
        notes: 'Producto eliminado',
      });
    } catch (auditError) {
      console.error('Error creating product audit log:', auditError);
      // No fallar la operación por error de auditoría
    }

    return NextResponse.json({
      success: true,
      message: 'Producto eliminado correctamente'
    });
  } catch (error) {
    console.error('Error al eliminar producto:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

