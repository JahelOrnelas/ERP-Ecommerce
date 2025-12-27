import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest, getSessionFromRequest, requirePermission } from '@/lib/auth/session';
import { getActiveBranchFromSession, getDefaultBranch } from '@/lib/auth/branch-context';
import { MovementType } from '@prisma/client';
import { getNextFolio } from '@/lib/folio/folio-service';
import { emitSaleCreated, emitProductStockChanged } from '@/lib/sse/database-events';
import { checkMonthlyLimit } from '@/lib/plan-limits/check-limits';
import { validatePOSAccess } from '@/lib/plan-limits/validate-module-access';

// GET /api/sales - Listar ventas del tenant
export async function GET(request: NextRequest) {
  try {
    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    // Validar acceso al módulo POS
    try {
      await validatePOSAccess(tenant.id);
    } catch (error: any) {
      return NextResponse.json(
        { error: error.message || 'El módulo de punto de venta no está disponible en tu plan actual' },
        { status: 403 }
      );
    }

    // Validar permiso para ver ventas
    const permissionError = await requirePermission(request, 'SALES_VIEW');
    if (permissionError) {
      return NextResponse.json(
        { error: permissionError.error },
        { status: permissionError.status }
      );
    }

    const { searchParams } = new URL(request.url);
    let branchId = searchParams.get('branchId');
    const status = searchParams.get('status');
    const dateFrom = searchParams.get('dateFrom');
    const dateTo = searchParams.get('dateTo');
    const year = searchParams.get('year');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '50');
    const skip = (page - 1) * limit;

    // Si no se proporciona branchId, usar la sucursal activa de la sesión
    if (!branchId) {
      const session = await getSessionFromRequest(request);
      let activeBranch = session ? await getActiveBranchFromSession(session) : null;
      if (!activeBranch) {
        activeBranch = await getDefaultBranch(tenant.id);
      }
      if (activeBranch) {
        branchId = activeBranch.id;
      }
    }

    // Construir filtros
    const where: any = {
      tenantId: tenant.id,
    };

    if (branchId) {
      where.branchId = branchId;
    }

    if (status) {
      where.status = status;
    }

    // Filtros de fecha
    if (year) {
      // Si se proporciona año, filtrar por todo el año
      const startOfYear = new Date(parseInt(year), 0, 1);
      startOfYear.setHours(0, 0, 0, 0);
      const endOfYear = new Date(parseInt(year), 11, 31);
      endOfYear.setHours(23, 59, 59, 999);
      where.createdAt = {
        gte: startOfYear,
        lte: endOfYear,
      };
    } else if (dateFrom || dateTo) {
      where.createdAt = {};
      if (dateFrom) {
        const fromDate = new Date(dateFrom);
        fromDate.setHours(0, 0, 0, 0);
        where.createdAt.gte = fromDate;
      }
      if (dateTo) {
        const toDate = new Date(dateTo);
        toDate.setHours(23, 59, 59, 999);
        where.createdAt.lte = toDate;
      }
    } else {
      // Por defecto, mostrar solo ventas del día actual si no hay filtros de fecha
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);
      where.createdAt = {
        gte: today,
        lt: tomorrow,
      };
    }

    // Obtener ventas
    const [sales, total] = await Promise.all([
      prisma.sale.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ createdAt: 'desc' }],
        include: {
          branch: {
            select: {
              id: true,
              name: true,
            },
          },
          customer: {
            select: {
              id: true,
              name: true,
              email: true,
              taxId: true,
              isSystem: true,
              usoCFDI: true,
              regimenFiscal: true,
              postalCode: true,
            },
          },
          user: {
            select: {
              id: true,
              displayName: true,
              email: true,
            },
          },
          cashboxSession: {
            select: {
              id: true,
              cashbox: {
                select: {
                  id: true,
                  name: true,
                  code: true,
                },
              },
            },
          },
          saleItems: {
            include: {
              product: {
                select: {
                  id: true,
                  sku: true,
                  name: true,
                  imageUrl: true,
                },
              },
            },
          },
          payments: true,
        },
      }),
      prisma.sale.count({ where }),
    ]);

    return NextResponse.json({
      sales,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Error al obtener ventas:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

// POST /api/sales - Crear nueva venta
export async function POST(request: NextRequest) {
  try {
    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    // Validar acceso al módulo POS
    try {
      await validatePOSAccess(tenant.id);
    } catch (error: any) {
      return NextResponse.json(
        { error: error.message || 'El módulo de punto de venta no está disponible en tu plan actual' },
        { status: 403 }
      );
    }

    // Obtener session con tenantUserId para verificación de caja
    const fullSession = await getSessionFromRequest(request);
    if (!fullSession || !fullSession.tenantUserId) {
      return NextResponse.json({ error: 'Usuario no autenticado' }, { status: 401 });
    }
    const tenantUserId = fullSession.tenantUserId;

    const body = await request.json();
    const {
      branchId,
      customerId,
      items = [],
      payments = [],
      status = 'CLOSED',
      discountAmount,
      grossTotals,
      netTotal
    } = body;

    // Validaciones básicas
    if (!branchId) {
      return NextResponse.json(
        { error: 'La sucursal es requerida' },
        { status: 400 }
      );
    }

    // Validar límite de ventas mensuales del plan
    const currentMonth = new Date();
    const firstDayOfMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
    const firstDayOfNextMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1);

    const monthlySalesCount = await prisma.sale.count({
      where: {
        tenantId: tenant.id,
        createdAt: {
          gte: firstDayOfMonth,
          lt: firstDayOfNextMonth
        }
      }
    });

    const limitCheck = await checkMonthlyLimit(tenant.id, 'MAX_MONTHLY_SALES', monthlySalesCount);
    if (!limitCheck.allowed) {
      return NextResponse.json(
        { error: limitCheck.error || 'Has alcanzado el límite de ventas mensuales de tu plan' },
        { status: 403 }
      );
    }

    if (!items || items.length === 0) {
      return NextResponse.json(
        { error: 'La venta debe tener al menos un producto' },
        { status: 400 }
      );
    }

    if (!payments || payments.length === 0) {
      return NextResponse.json(
        { error: 'La venta debe tener al menos un pago' },
        { status: 400 }
      );
    }

    // Verificar que la sucursal existe y pertenece al tenant
    const branch = await prisma.branch.findFirst({
      where: {
        id: branchId,
        tenantId: tenant.id,
      },
    });

    if (!branch) {
      return NextResponse.json(
        { error: 'La sucursal no existe' },
        { status: 404 }
      );
    }

    // Determinar el cliente a usar: el proporcionado o el cliente "PÚBLICO GENERAL" por defecto
    let finalCustomerId = customerId;

    if (!finalCustomerId) {
      // Buscar el cliente público general del sistema
      const publicCustomer = await prisma.customer.findFirst({
        where: {
          tenantId: tenant.id,
          isSystem: true,
          name: 'PÚBLICO GENERAL',
        },
      });

      if (publicCustomer) {
        finalCustomerId = publicCustomer.id;
      } else {
        // Si no existe, crear el cliente público general
        const newPublicCustomer = await prisma.customer.create({
          data: {
            tenantId: tenant.id,
            name: 'PÚBLICO GENERAL',
            email: null,
            phone: null,
            taxId: null,
            isSystem: true,
          },
        });
        finalCustomerId = newPublicCustomer.id;
      }
    } else {
      // Verificar que el cliente proporcionado existe
      const customer = await prisma.customer.findFirst({
        where: {
          id: customerId,
          tenantId: tenant.id,
        },
      });

      if (!customer) {
        return NextResponse.json(
          { error: 'El cliente no existe' },
          { status: 404 }
        );
      }
    }

    // Verificar productos y calcular totales (permitir conceptos libres)
    let subtotal = 0;
    let tax = 0;

    // Importar utilidades de stock
    const { hasEnoughStock } = await import('@/lib/catalog/stock-utils');

    for (const item of items) {
      // Solo validar producto si se proporciona productId (no es un concepto libre)
      if (item.productId) {
        const product = await prisma.product.findFirst({
          where: {
            id: item.productId,
            tenantId: tenant.id,
            deletedAt: null,
          },
        });

        if (!product) {
          return NextResponse.json(
            { error: `El producto ${item.productId} no existe` },
            { status: 404 }
          );
        }

        // Validar stock disponible (stock - apartado) antes de permitir la venta
        const requestedQty = parseFloat(item.qty);
        const hasStock = await hasEnoughStock(item.productId, branchId, tenant.id, requestedQty);
        if (!hasStock) {
          return NextResponse.json(
            { error: `Stock insuficiente para ${product.name}. Por favor, verifica el inventario disponible.` },
            { status: 400 }
          );
        }

        // Calcular subtotal del item
        const itemTotal = parseFloat(item.price) * parseFloat(item.qty);
        subtotal += itemTotal;

        // Calcular impuestos si el producto los tiene
        if (product.hasTax) {
          const ivaRate = product.ivaRate ? parseFloat(product.ivaRate.toString()) : 0;
          const iepsRate = product.iepsRate ? parseFloat(product.iepsRate.toString()) : 0;
          const itemTax = itemTotal * (ivaRate + iepsRate);
          tax += itemTax;
        }
      } else {
        // Concepto libre: solo calcular subtotal (sin impuestos)
        const itemTotal = parseFloat(item.price) * parseFloat(item.qty);
        subtotal += itemTotal;
      }
    }

    const total = subtotal + tax;
    const finalTotal = Number(total.toFixed(2));

    const providedNetTotal = typeof netTotal === 'number' ? Number(netTotal) : null;
    if (providedNetTotal !== null) {
      const diff = Math.abs(providedNetTotal - finalTotal);
      if (diff > 0.05) {
        return NextResponse.json(
          { error: `El total enviado (${providedNetTotal.toFixed(2)}) no coincide con el total calculado (${finalTotal.toFixed(2)}).` },
          { status: 400 }
        );
      }
    }

    const grossTotalsData = grossTotals && typeof grossTotals === 'object' ? grossTotals : null;
    const grossTotal = grossTotalsData && typeof grossTotalsData.total === 'number'
      ? Number(grossTotalsData.total)
      : null;
    const computedDiscount = grossTotal !== null
      ? Math.max(grossTotal - finalTotal, 0)
      : Math.max(Number(discountAmount) || 0, 0);

    // Verificar que el total de pagos coincide con el total de la venta
    const totalPayments = payments.reduce((sum: number, p: any) => sum + parseFloat(p.amount), 0);

    if (Math.abs(totalPayments - finalTotal) > 0.01) {
      return NextResponse.json(
        { error: `El total de pagos no coincide con el total de la venta. Backend calcula: ${finalTotal.toFixed(2)}, Frontend envió: ${totalPayments.toFixed(2)}` },
        { status: 400 }
      );
    }

    // Buscar la sesión de caja activa del usuario antes de crear la venta
    const activeCashboxSession = await prisma.cashboxSession.findFirst({
      where: {
        tenantId: tenant.id,
        userId: tenantUserId,
        status: 'OPEN',
        cashbox: {
          branchId: branchId
        }
      }
    });

    // Obtener stocks previos de productos antes de la transacción
    const previousStocksMap = new Map();
    for (const item of items) {
      if (item.productId) {
        const stock = await prisma.productStock.findFirst({
          where: {
            productId: item.productId,
            branchId,
            tenantId: tenant.id,
          },
        });
        if (stock) {
          previousStocksMap.set(item.productId, stock.stock);
        }
      }
    }

    // Generar folio para la venta
    const { serie, folio } = await getNextFolio(
      tenant.id,
      branchId,
      'SALES'
    );

    // Crear la venta con sus items y pagos en una transacción
    const sale = await prisma.$transaction(async (tx) => {
      // Crear la venta
      const newSale = await tx.sale.create({
        data: {
          tenantId: tenant.id,
          branchId,
          customerId: finalCustomerId, // Usar el cliente determinado (proporcionado o público general)
          userId: tenantUserId,
          cashboxSessionId: activeCashboxSession?.id || null,
          serie,
          folio,
          status,
          subtotal,
          tax,
          discount: computedDiscount,
          total: finalTotal,
          saleItems: {
            create: items.map((item: any) => ({
              tenantId: tenant.id,
              productId: item.productId || null,
              sku: item.sku || null,
              name: item.name || null,
              qty: item.qty,
              price: item.price,
              total: parseFloat(item.price) * parseFloat(item.qty),
            })),
          },
          payments: {
            create: payments.map((payment: any) => ({
              tenantId: tenant.id,
              method: payment.method,
              amount: payment.amount,
            })),
          },
        },
        include: {
          saleItems: {
            include: {
              product: true,
            },
          },
          payments: true,
          customer: true,
          branch: true,
        },
      });

      // Actualizar stock de productos (solo si es un producto con ID, no un concepto libre)
      for (const item of items) {
        if (item.productId) {
          // Buscar el stock del producto en la sucursal
          const stock = await tx.productStock.findFirst({
            where: {
              productId: item.productId,
              branchId,
              tenantId: tenant.id,
            },
          });

          if (stock) {
            // Actualizar el stock existente
            await tx.productStock.update({
              where: {
                id: stock.id,
              },
              data: {
                stock: {
                  decrement: parseFloat(item.qty),
                },
              },
            });
          }
        }
      }

      // Registrar movimientos de caja para TODOS los métodos de pago
      if (activeCashboxSession && tenantUserId && payments.length > 0) {
        // Registrar un movimiento por cada pago
        for (const payment of payments) {
          const movementType = payment.method === 'CASH'
            ? MovementType.VENTA_EFECTIVO
            : MovementType.VENTA_TARJETA;

          await tx.cashMovement.create({
            data: {
              tenantId: tenant.id,
              cashboxId: activeCashboxSession.cashboxId,
              sessionId: activeCashboxSession.id,
              userId: tenantUserId,
              type: movementType,
              amount: payment.amount,
              concept: `Venta POS #${newSale.id} - ${payment.method}`,
            },
          });
        }
      }

      return newSale;
    });

    // Obtener stocks actualizados después de la venta para emitir eventos SSE correctos
    const stockEvents: Array<{ productId: string; oldStock: number; newStock: number }> = [];
    for (const item of items) {
      if (item.productId) {
        const previousStock = previousStocksMap.get(item.productId) || 0;
        const previousStockValue = typeof previousStock === 'number'
          ? previousStock
          : parseFloat(previousStock.toString());

        const currentStock = await prisma.productStock.findFirst({
          where: {
            productId: item.productId,
            branchId,
            tenantId: tenant.id,
          },
        });

        if (currentStock) {
          const newStockValue = typeof currentStock.stock === 'number'
            ? currentStock.stock
            : parseFloat(currentStock.stock.toString());

          stockEvents.push({
            productId: item.productId,
            oldStock: previousStockValue,
            newStock: newStockValue,
          });
        }
      }
    }

    // Emitir evento SSE de venta creada
    emitSaleCreated(tenant.id, {
      saleId: sale.id,
      branchId: branchId,
      userId: tenantUserId,
      total: total,
      status: status,
      items: [],
    });

    // Emitir eventos de stock correctos con oldStock y newStock
    for (const stockEvent of stockEvents) {
      const product = await prisma.product.findUnique({
        where: { id: stockEvent.productId },
        select: { sku: true, name: true },
      });

      if (product) {
        emitProductStockChanged(tenant.id, branchId, {
          productId: stockEvent.productId,
          sku: product.sku,
          name: product.name,
          branchId: branchId,
          oldStock: stockEvent.oldStock,
          newStock: stockEvent.newStock,
        });
      }
    }

    return NextResponse.json({ sale }, { status: 201 });
  } catch (error) {
    console.error('Error al crear venta:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

