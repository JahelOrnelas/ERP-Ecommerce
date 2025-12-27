import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest, getSessionFromRequest, requirePermission } from '@/lib/auth/session';
import { getUserAllowedBranches } from '@/lib/auth/branch-context';
import { getNextFolio } from '@/lib/folio/folio-service';
import { CreateOrderRequest, OrderFilters, OrderListResponse } from '@/types/order';
import { ORDER_AUDIT_ACTIONS } from '@/lib/audit/order-audit';

// GET /api/orders - Listar pedidos con filtros
export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    // Validar permiso para ver pedidos
    const permissionError = await requirePermission(request, 'ORDERS_VIEW');
    if (permissionError) {
      return NextResponse.json(
        { error: permissionError.error },
        { status: permissionError.status }
      );
    }

    // Obtener sucursales permitidas del usuario
    const allowedBranches = await getUserAllowedBranches(session, tenant.id);
    const allowedBranchIds = allowedBranches.map(b => b.id);
    const hasAllBranches = allowedBranches.length === 0 || session.scope === 'PLATFORM' || 
      (session.tenantUserId && await prisma.tenantUser.findUnique({
        where: { id: session.tenantUserId },
        select: { allBranches: true }
      }).then(u => u?.allBranches));

    const { searchParams } = new URL(request.url);
    const filters: OrderFilters = {
      status: searchParams.get('status') || undefined,
      source: searchParams.get('source') || undefined,
      customerId: searchParams.get('customerId') || undefined,
      branchId: searchParams.get('branchId') || undefined,
      dateFrom: searchParams.get('dateFrom') || undefined,
      dateTo: searchParams.get('dateTo') || undefined,
      page: parseInt(searchParams.get('page') || '1'),
      limit: parseInt(searchParams.get('limit') || '20')
    };

    // Construir filtros de búsqueda
    const where: any = {
      tenantId: tenant.id,
    };

    // Filtrar por sucursales permitidas si el usuario no tiene acceso a todas
    if (!hasAllBranches && allowedBranchIds.length > 0) {
      // Si se especifica un branchId en filtros, validar que el usuario tiene acceso
      if (filters.branchId) {
        if (allowedBranchIds.includes(filters.branchId)) {
          where.branchId = filters.branchId;
        } else {
          // Usuario no tiene acceso a esta sucursal
          return NextResponse.json({ 
            success: false, 
            error: 'No tienes acceso a la sucursal especificada' 
          }, { status: 403 });
        }
      } else {
        // Filtrar por todas las sucursales permitidas
        where.branchId = {
          in: allowedBranchIds
        };
      }
    } else if (filters.branchId) {
      // Usuario con acceso a todas las sucursales puede filtrar libremente
      where.branchId = filters.branchId;
    }

    if (filters.status) {
      where.status = filters.status;
    }

    if (filters.source) {
      where.source = filters.source;
    }

    if (filters.customerId) {
      where.customerId = filters.customerId;
    }

    if (filters.dateFrom || filters.dateTo) {
      where.createdAt = {};
      if (filters.dateFrom) {
        where.createdAt.gte = new Date(filters.dateFrom);
      }
      if (filters.dateTo) {
        where.createdAt.lte = new Date(filters.dateTo);
      }
    }

    const skip = (filters.page! - 1) * filters.limit!;

    // Obtener pedidos con relaciones
    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        include: {
          orderItems: {
            include: {
              product: {
                select: {
                  id: true,
                  name: true,
                  sku: true,
                  imageUrl: true,
                },
              },
            },
          },
          customer: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
            },
          },
          branch: {
            select: {
              id: true,
              name: true,
              code: true,
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
        skip,
        take: filters.limit,
      }),
      prisma.order.count({ where }),
    ]);

    const totalPages = Math.ceil(total / filters.limit!);

    const response: OrderListResponse = {
      success: true,
      orders,
      total,
      page: filters.page!,
      limit: filters.limit!,
      totalPages,
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error('Error al obtener pedidos:', error);
    return NextResponse.json(
      { success: false, error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

// POST /api/orders - Crear nuevo pedido
export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const body: CreateOrderRequest = await request.json();

    // Para pedidos ONLINE, validar que el customer esté autenticado
    if (body.source === 'ONLINE' && !body.customerId) {
      return NextResponse.json(
        { success: false, error: 'Debe iniciar sesión para realizar un pedido' },
        { status: 401 }
      );
    }

    // Para pedidos ONLINE, validar que se proporcione dirección de envío
    if (body.source === 'ONLINE' && !body.shippingAddress) {
      return NextResponse.json(
        { success: false, error: 'Debe proporcionar una dirección de envío' },
        { status: 400 }
      );
    }

    // Para pedidos ONLINE, obtener la sucursal configurada en el catálogo o la por defecto
    // Para pedidos POS, usar la sucursal activa de la sesión
    let defaultBranchId: string | undefined;
    let stockBranchId: string | undefined;
    
    if (body.source === 'ONLINE') {
      // Obtener la configuración del catálogo para determinar la sucursal de stock
      const catalog = await prisma.onlineCatalog.findUnique({
        where: { tenantId: tenant.id },
        include: {
          stockBranch: {
            select: { id: true }
          }
        }
      });

      // Usar la sucursal configurada en el catálogo o la por defecto
      stockBranchId = catalog?.stockBranchId || catalog?.stockBranch?.id || undefined;
      
      if (!stockBranchId) {
        const { getDefaultBranch } = await import('@/lib/auth/branch-context');
        const defaultBranch = await getDefaultBranch(tenant.id);
        stockBranchId = defaultBranch?.id;
      }
      defaultBranchId = stockBranchId;
    } else {
      // Para POS, usar la sucursal activa de la sesión
      defaultBranchId = session.activeBranchId || undefined;
      stockBranchId = defaultBranchId;
    }

    // Validar datos requeridos
    const missingFields: string[] = [];
    if (!body.customerName) missingFields.push('nombre');
    if (!body.customerEmail) missingFields.push('email');
    if (!body.customerPhone) missingFields.push('teléfono');
    if (!body.customerAddress) missingFields.push('dirección');

    if (missingFields.length > 0) {
      const fieldsText = missingFields.length === 1 
        ? missingFields[0] 
        : missingFields.slice(0, -1).join(', ') + ' y ' + missingFields[missingFields.length - 1];
      
      return NextResponse.json(
        { 
          success: false, 
          error: `Faltan datos requeridos del cliente: ${fieldsText}. Por favor, completa tu información en la página de checkout.`,
          missingFields
        },
        { status: 400 }
      );
    }

    if (!body.items || body.items.length === 0) {
      return NextResponse.json(
        { success: false, error: 'El pedido debe tener al menos un producto' },
        { status: 400 }
      );
    }

    // Usar sucursal apropiada según el tipo de pedido
    const finalBranchId = body.branchId || defaultBranchId;

    if (!finalBranchId) {
      return NextResponse.json(
        { success: false, error: 'No se pudo determinar la sucursal para el pedido' },
        { status: 400 }
      );
    }

    // Para pedidos ONLINE, validar stock disponible antes de crear la orden
    if (body.source === 'ONLINE' && stockBranchId) {
      const { validateStockAvailability } = await import('@/lib/products/stock-management');
      
      const validation = await validateStockAvailability(
        tenant.id,
        stockBranchId,
        body.items.map(item => ({ productId: item.productId, qty: item.qty }))
      );

      if (!validation.isValid) {
        const errorMessages = validation.errors.map(err => err.message).join('; ');
        return NextResponse.json(
          { success: false, error: errorMessages },
          { status: 400 }
        );
      }
    }

    // Generar folio para el pedido
    const { serie, folio, fullFolio } = await getNextFolio(
      tenant.id,
      finalBranchId,
      'ORDERS'
    );
    const nextOrderNumber = fullFolio;

    // Calcular totales
    const subtotal = body.items.reduce((sum, item) => sum + (item.price * item.qty), 0);
    const tax = subtotal * 0.16; // 16% IVA - esto debería ser configurable
    const total = subtotal + tax;

    // Crear pedido, venta, pago y actualizar stock en una transacción
    const order = await prisma.$transaction(async (tx) => {
      // Crear el pedido
      const now = new Date()
      const newOrder = await tx.order.create({
        data: {
          tenantId: tenant.id,
          orderNumber: nextOrderNumber,
          serie,
          folio,
          source: body.source,
          status: 'PENDING',
          pendingAt: now, // Establecer fecha de PENDING
          customerName: body.customerName,
          customerEmail: body.customerEmail,
          customerPhone: body.customerPhone,
          customerAddress: body.customerAddress,
          customerId: body.customerId,
          notes: body.notes,
          branchId: finalBranchId,
          subtotal,
          tax,
          total,
          // Dirección de envío denormalizada (solo para pedidos ONLINE)
          shippingFirstName: body.shippingAddress?.firstName,
          shippingLastName: body.shippingAddress?.lastName,
          shippingPhone: body.shippingAddress?.phone,
          shippingStreet: body.shippingAddress?.street,
          shippingNumberExterior: body.shippingAddress?.numberExterior,
          shippingNumberInterior: body.shippingAddress?.numberInterior,
          shippingColony: body.shippingAddress?.colony,
          shippingCity: body.shippingAddress?.city,
          shippingState: body.shippingAddress?.state,
          shippingPostalCode: body.shippingAddress?.postalCode,
          shippingReferences: body.shippingAddress?.references,
        },
      });
      
      // Crear registro de auditoría para la creación del pedido
      const { createOrderAuditLog } = await import('@/lib/audit/order-audit')
      await createOrderAuditLog({
        tenantId: tenant.id,
        orderId: newOrder.id,
        actorTenantUserId: session.tenantUserId,
        action: 'CREAR_PEDIDO',
        newData: newOrder,
        notes: body.notes || undefined,
      })

      // Para pedidos ONLINE, verificar si el tenant tiene pagos online activos
      let hasOnlinePayments = false;
      if (body.source === 'ONLINE') {
        const { hasOnlinePaymentsEnabled } = await import('@/lib/stripe/connect');
        hasOnlinePayments = await hasOnlinePaymentsEnabled(tenant.id);
      }

      // Para pedidos ONLINE, crear venta vinculada SOLO si NO tiene pagos online activos
      // Si tiene pagos online, la venta se creará cuando el pago sea exitoso
      let saleId: string | undefined;
      if (body.source === 'ONLINE' && body.customerId && !hasOnlinePayments) {
        // Generar folio para la venta
        const { serie: saleSerie, folio: saleFolio } = await getNextFolio(
          tenant.id,
          finalBranchId,
          'SALES'
        );

        const sale = await tx.sale.create({
          data: {
            tenantId: tenant.id,
            branchId: finalBranchId,
            customerId: body.customerId,
            serie: saleSerie,
            folio: saleFolio,
            status: 'OPEN', // Status OPEN cuando no hay pago (venta abierta pendiente de pago)
            subtotal,
            tax,
            discount: 0,
            total,
          },
        });

        saleId = sale.id;

        // Crear items de la venta
        await Promise.all(
          body.items.map((item) =>
            tx.saleItem.create({
              data: {
                tenantId: tenant.id,
                saleId: sale.id,
                productId: item.productId,
                qty: item.qty,
                price: item.price,
                total: item.price * item.qty,
              },
            })
          )
        );

        // Vincular orden con venta
        await tx.order.update({
          where: { id: newOrder.id },
          data: { saleId: sale.id },
        });
      }

      // NO crear orderPayment aquí:
      // - Si tiene pagos online: se creará cuando el pago sea exitoso
      // - Si NO tiene pagos online: no se crea orderPayment (el tenant gestiona el pago manualmente)

      // Crear registro de auditoría para la creación del pedido
      await tx.auditLog.create({
        data: {
          tenantId: tenant.id,
          actorTenantUserId: session.tenantUserId || null,
          entity: 'Order',
          entityId: newOrder.id,
          action: 'CREAR_PEDIDO',
          meta: {
            orderNumber: newOrder.orderNumber,
            source: newOrder.source,
            status: newOrder.status,
            customerName: newOrder.customerName,
            branchId: finalBranchId,
            notes: body.notes || null,
            createdBy: session.tenantUserId ? 'user' : 'customer',
          },
        },
      });

      // Crear los items del pedido y actualizar apartados
      await Promise.all(
        body.items.map(async (item) => {
          // Verificar que el producto existe y pertenece al tenant
          const product = await tx.product.findFirst({
            where: {
              id: item.productId,
              tenantId: tenant.id,
              deletedAt: null,
            },
          });

          if (!product) {
            throw new Error(`Producto ${item.productId} no encontrado.`);
          }

          // Para pedidos ONLINE, incrementar apartado en la sucursal configurada
          if (body.source === 'ONLINE' && stockBranchId) {
            const productStock = await tx.productStock.findUnique({
              where: {
                tenantId_productId_branchId: {
                  tenantId: tenant.id,
                  productId: item.productId,
                  branchId: stockBranchId,
                },
              },
            });

            if (productStock) {
              await tx.productStock.update({
                where: { id: productStock.id },
                data: {
                  apartado: {
                    increment: item.qty,
                  },
                },
              });
            }
          }

          return tx.orderItem.create({
            data: {
              tenantId: tenant.id,
              orderId: newOrder.id,
              productId: item.productId,
              qty: item.qty,
              price: item.price,
              total: item.price * item.qty,
            },
          });
        })
      );

      // Obtener el pedido completo con relaciones
      return await tx.order.findUnique({
        where: { id: newOrder.id },
        include: {
          orderItems: {
            include: {
              product: {
                select: {
                  id: true,
                  name: true,
                  sku: true,
                  imageUrl: true,
                },
              },
            },
          },
          customer: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
            },
          },
          branch: {
            select: {
              id: true,
              name: true,
              code: true,
            },
          },
          sale: {
            select: {
              id: true,
              total: true,
              status: true,
            },
          },
          orderPayment: true,
        },
      });
    });

    return NextResponse.json({
      success: true,
      order,
    });
  } catch (error) {
    console.error('Error al crear pedido:', error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Error interno del servidor' },
      { status: 500 }
    );
  }
}
