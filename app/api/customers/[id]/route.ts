import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest, requirePermission } from '@/lib/auth/session';

// GET /api/customers/[id] - Obtener detalles completos del cliente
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

    // Validar permiso para ver clientes
    const permissionError = await requirePermission(request, 'CUSTOMERS_VIEW');
    if (permissionError) {
      return NextResponse.json(
        { error: permissionError.error },
        { status: permissionError.status }
      );
    }

    // Obtener cliente con todas las relaciones
    const customer = await prisma.customer.findFirst({
      where: {
        id,
        tenantId: tenant.id,
      },
      include: {
        auth: {
          select: {
            id: true,
            status: true,
            lastLoginAt: true,
            createdAt: true,
          }
        },
        addresses: {
          orderBy: [
            { isDefault: 'desc' },
            { createdAt: 'desc' }
          ]
        },
        creditAccount: {
          include: {
            transactions: {
              orderBy: { createdAt: 'desc' },
              take: 20,
              include: {
                createdBy: {
                  select: {
                    id: true,
                    displayName: true,
                    email: true,
                  }
                }
              }
            }
          }
        },
      }
    });

    if (!customer) {
      return NextResponse.json({ error: 'Cliente no encontrado' }, { status: 404 });
    }

    // Obtener ventas del cliente
    const sales = await prisma.sale.findMany({
      where: {
        customerId: customer.id,
        tenantId: tenant.id,
      },
      include: {
        branch: {
          select: {
            id: true,
            name: true,
            code: true,
          }
        },
        user: {
          select: {
            id: true,
            displayName: true,
            email: true,
          }
        },
        saleItems: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                sku: true,
              }
            }
          }
        }
      },
      orderBy: { createdAt: 'desc' },
      take: 50, // Últimas 50 ventas
    });

    // Obtener pedidos del cliente
    // Usar select explícito para evitar errores con columnas que pueden no existir
    const orders = await prisma.order.findMany({
      where: {
        customerId: customer.id,
        tenantId: tenant.id,
      },
      select: {
        id: true,
        orderNumber: true,
        source: true,
        status: true,
        customerName: true,
        customerEmail: true,
        customerPhone: true,
        customerAddress: true,
        customerId: true,
        subtotal: true,
        tax: true,
        total: true,
        notes: true,
        branchId: true,
        saleId: true,
        createdAt: true,
        updatedAt: true,
        branch: {
          select: {
            id: true,
            name: true,
            code: true,
          }
        },
        orderItems: {
          select: {
            id: true,
            productId: true,
            qty: true,
            price: true,
            total: true,
            product: {
              select: {
                id: true,
                name: true,
                sku: true,
                imageUrl: true,
              }
            }
          }
        }
      },
      orderBy: { createdAt: 'desc' },
      take: 50, // Últimos 50 pedidos
    });

    // Obtener facturas del cliente (a través de ventas)
    const saleIds = sales.map(sale => sale.id);
    const invoices = saleIds.length > 0 ? await prisma.invoice.findMany({
      where: {
        saleId: {
          in: saleIds,
        },
        tenantId: tenant.id,
      },
      include: {
        sale: {
          select: {
            id: true,
            serie: true,
            folio: true,
            total: true,
            createdAt: true,
          }
        }
      },
      orderBy: { createdAt: 'desc' },
      take: 50, // Últimas 50 facturas
    }) : [];

    // Calcular métricas/estadísticas
    const totalSales = await prisma.sale.aggregate({
      where: {
        customerId: customer.id,
        tenantId: tenant.id,
      },
      _sum: {
        total: true,
      },
      _count: true,
    });

    const totalOrders = await prisma.order.count({
      where: {
        customerId: customer.id,
        tenantId: tenant.id,
      },
    });

    const totalOrdersValue = await prisma.order.aggregate({
      where: {
        customerId: customer.id,
        tenantId: tenant.id,
      },
      _sum: {
        total: true,
      },
    });

    // Obtener venta más reciente
    const lastSale = await prisma.sale.findFirst({
      where: {
        customerId: customer.id,
        tenantId: tenant.id,
      },
      orderBy: { createdAt: 'desc' },
      select: {
        createdAt: true,
        total: true,
      }
    });

    // Obtener pedido más reciente
    const lastOrder = await prisma.order.findFirst({
      where: {
        customerId: customer.id,
        tenantId: tenant.id,
      },
      orderBy: { createdAt: 'desc' },
      select: {
        createdAt: true,
        total: true,
        status: true,
      }
    });

    // Calcular estado de cuenta
    const creditBalance = customer.creditAccount
      ? parseFloat(customer.creditAccount.balance.toString())
      : 0;
    const creditLimit = customer.creditAccount
      ? parseFloat(customer.creditAccount.creditLimit.toString())
      : 0;
    const availableCredit = creditLimit - creditBalance;

    // Helper functions para formatear
    const formatCurrency = (amount: number) => {
      return new Intl.NumberFormat('es-MX', {
        style: 'currency',
        currency: 'MXN'
      }).format(amount);
    };

    const getTransactionTypeLabel = (type: string) => {
      const labels: Record<string, string> = {
        'CHARGE': 'Cargo',
        'PAYMENT': 'Pago',
        'ADJUSTMENT': 'Ajuste',
        'REFUND': 'Reembolso'
      };
      return labels[type] || type;
    };

    // Construir historial de actividades
    const activities: any[] = [];

    // Agregar creación del cliente
    activities.push({
      type: 'CUSTOMER_CREATED',
      date: customer.createdAt,
      description: 'Cliente creado',
      user: null,
    });

    // Agregar registro en catálogo si aplica
    if (customer.auth) {
      activities.push({
        type: 'CATALOG_REGISTERED',
        date: customer.auth.createdAt,
        description: 'Cliente registrado en catálogo en línea',
        user: null,
      });

      if (customer.auth.lastLoginAt) {
        activities.push({
          type: 'CATALOG_LOGIN',
          date: customer.auth.lastLoginAt,
          description: 'Último acceso al catálogo',
          user: null,
        });
      }
    }

    // Obtener actividades del catálogo (CustomerActivity)
    const customerActivities = await prisma.customerActivity.findMany({
      where: {
        customerId: customer.id,
      },
      include: {
        product: {
          select: {
            id: true,
            name: true,
            sku: true,
          },
        },
      },
      orderBy: {
        updatedAt: 'desc',
      },
      take: 500, // Limitar a las últimas 500 actividades
    });

    // Convertir actividades del catálogo al formato del historial
    for (const activity of customerActivities) {
      let description = '';
      
      switch (activity.activityType) {
        case 'PRODUCT_VIEWED':
          description = activity.product
            ? `Vio producto ${activity.product.name}${activity.count > 1 ? ` (${activity.count} veces)` : ''}`
            : `Vio un producto${activity.count > 1 ? ` (${activity.count} veces)` : ''}`;
          break;
        case 'PRODUCT_ADDED_TO_CART':
          description = activity.product
            ? `Añadió ${activity.product.name} al carrito${activity.count > 1 ? ` (${activity.count} veces)` : ''}`
            : `Añadió un producto al carrito${activity.count > 1 ? ` (${activity.count} veces)` : ''}`;
          break;
        case 'PRODUCT_REMOVED_FROM_CART':
          description = activity.product
            ? `Eliminó ${activity.product.name} del carrito${activity.count > 1 ? ` (${activity.count} veces)` : ''}`
            : `Eliminó un producto del carrito${activity.count > 1 ? ` (${activity.count} veces)` : ''}`;
          break;
        case 'SEARCH_PERFORMED':
          description = activity.searchTerm
            ? `Buscó: "${activity.searchTerm}"${activity.count > 1 ? ` (${activity.count} veces)` : ''}`
            : `Realizó una búsqueda${activity.count > 1 ? ` (${activity.count} veces)` : ''}`;
          break;
        default:
          description = `Actividad del catálogo${activity.count > 1 ? ` (${activity.count} veces)` : ''}`;
      }

      activities.push({
        type: activity.activityType,
        date: activity.updatedAt, // Usar updatedAt para mostrar la última vez que ocurrió
        description,
        user: null,
        metadata: {
          activityId: activity.id,
          count: activity.count,
          productId: activity.productId,
          productName: activity.product?.name,
          searchTerm: activity.searchTerm,
          metadata: activity.metadata,
        },
      });
    }

    // Agregar direcciones
    customer.addresses?.forEach((address) => {
      activities.push({
        type: 'ADDRESS_ADDED',
        date: address.createdAt,
        description: `Dirección agregada: ${address.label}`,
        user: null,
        metadata: {
          addressId: address.id,
          label: address.label,
        }
      });
    });

    // Agregar ventas
    sales.forEach((sale) => {
      activities.push({
        type: 'SALE_CREATED',
        date: sale.createdAt,
        description: `Venta realizada por ${formatCurrency(parseFloat(sale.total.toString()))}`,
        user: sale.user,
        metadata: {
          saleId: sale.id,
          total: sale.total,
          branch: sale.branch?.name,
        }
      });
    });

    // Agregar pedidos
    orders.forEach((order) => {
      activities.push({
        type: 'ORDER_CREATED',
        date: order.createdAt,
        description: `Pedido ${order.orderNumber} creado por ${formatCurrency(parseFloat(order.total.toString()))}`,
        user: null,
        metadata: {
          orderId: order.id,
          orderNumber: order.orderNumber,
          total: order.total,
          status: order.status,
        }
      });
    });

    // Agregar facturas
    invoices.forEach((invoice) => {
      const invoiceFolio = invoice.folioFiscal || `${invoice.serie}-${invoice.folio}`;
      activities.push({
        type: 'INVOICE_CREATED',
        date: invoice.createdAt,
        description: `Factura ${invoiceFolio} emitida`,
        user: null,
        metadata: {
          invoiceId: invoice.id,
          folioFiscal: invoice.folioFiscal,
          serie: invoice.serie,
          folio: invoice.folio,
        }
      });
    });

    // Agregar transacciones de crédito
    if (customer.creditAccount?.transactions) {
      customer.creditAccount.transactions.forEach((transaction) => {
        activities.push({
          type: 'CREDIT_TRANSACTION',
          date: transaction.createdAt,
          description: `${getTransactionTypeLabel(transaction.type)}: ${formatCurrency(parseFloat(transaction.amount.toString()))} - ${transaction.description}`,
          user: transaction.createdBy,
          metadata: {
            transactionId: transaction.id,
            type: transaction.type,
            amount: transaction.amount,
          }
        });
      });
    }

    // Ordenar actividades por fecha (más recientes primero)
    activities.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    return NextResponse.json({
      customer,
      sales,
      orders,
      invoices,
      activities: activities.slice(0, 100), // Últimas 100 actividades
      metrics: {
        totalSalesCount: totalSales._count || 0,
        totalSalesAmount: totalSales._sum.total ? parseFloat(totalSales._sum.total.toString()) : 0,
        totalOrdersCount: totalOrders,
        totalOrdersAmount: totalOrdersValue._sum.total ? parseFloat(totalOrdersValue._sum.total.toString()) : 0,
        lastSaleDate: lastSale?.createdAt || null,
        lastSaleAmount: lastSale?.total ? parseFloat(lastSale.total.toString()) : null,
        lastOrderDate: lastOrder?.createdAt || null,
        lastOrderAmount: lastOrder?.total ? parseFloat(lastOrder.total.toString()) : null,
        lastOrderStatus: lastOrder?.status || null,
        creditBalance,
        creditLimit,
        availableCredit,
        hasCreditAccount: !!customer.creditAccount,
      }
    });
  } catch (error) {
    console.error('Error al obtener detalles del cliente:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

// DELETE /api/customers/[id] - Eliminar cliente (soft delete)
// PATCH /api/customers/[id]/reactivate - Reactivar cuenta eliminada
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const tenant = await getTenantFromRequest(request);

    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    // Validar permiso para editar clientes
    const permissionError = await requirePermission(request, 'CUSTOMERS_EDIT');
    if (permissionError) {
      return NextResponse.json(
        { error: permissionError.error },
        { status: permissionError.status }
      );
    }

    const body = await request.json();
    const { action } = body;

    // Solo permitir acción de reactivar
    if (action !== 'reactivate') {
      return NextResponse.json(
        { error: 'Acción no válida' },
        { status: 400 }
      );
    }

    // Verificar que el cliente existe y pertenece al tenant
    const customer = await prisma.customer.findFirst({
      where: {
        id,
        tenantId: tenant.id,
      },
    });

    if (!customer) {
      return NextResponse.json(
        { error: 'Cliente no encontrado' },
        { status: 404 }
      );
    }

    // Si no está eliminado, no hacer nada
    if (!customer.deletedAt) {
      return NextResponse.json(
        { error: 'El cliente no está eliminado' },
        { status: 400 }
      );
    }

    // Reactivar el cliente (limpiar deletedAt)
    const reactivatedCustomer = await prisma.customer.update({
      where: { id },
      data: {
        deletedAt: null,
      },
      include: {
        auth: {
          select: {
            id: true,
            status: true,
            lastLoginAt: true,
          }
        }
      }
    });

    return NextResponse.json({
      customer: reactivatedCustomer,
      message: 'Cliente reactivado exitosamente'
    });
  } catch (error) {
    console.error('Error al reactivar cliente:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

// PUT /api/customers/[id] - Actualizar cliente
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

    // Validar permiso para editar clientes
    const permissionError = await requirePermission(request, 'CUSTOMERS_EDIT');
    if (permissionError) {
      return NextResponse.json(
        { error: permissionError.error },
        { status: permissionError.status }
      );
    }

    const body = await request.json();
    const {
      name,
      email,
      phone,
      taxId,
      street,
      numberExterior,
      numberInterior,
      colony,
      betweenStreets,
      references,
      city,
      state,
      postalCode,
      regimenFiscal,
      usoCFDI
    } = body;

    // Validaciones básicas
    if (!name || !name.trim()) {
      return NextResponse.json(
        { error: 'El nombre es requerido' },
        { status: 400 }
      );
    }

    // Verificar que el cliente existe y pertenece al tenant
    const existingCustomer = await prisma.customer.findFirst({
      where: {
        id,
        tenantId: tenant.id,
      },
    });

    if (!existingCustomer) {
      return NextResponse.json(
        { error: 'Cliente no encontrado' },
        { status: 404 }
      );
    }

    // Verificar que el email no esté duplicado en el tenant (excluyendo el cliente actual)
    if (email && email.trim() && email.trim() !== existingCustomer.email) {
      const duplicateCustomer = await prisma.customer.findFirst({
        where: {
          tenantId: tenant.id,
          email: email.trim(),
          id: { not: id },
          deletedAt: null,
        },
      });

      if (duplicateCustomer) {
        return NextResponse.json(
          { error: 'Ya existe un cliente con este email' },
          { status: 400 }
        );
      }
    }

    // Actualizar cliente
    const customer = await prisma.customer.update({
      where: { id },
      data: {
        name: name.trim(),
        email: email?.trim() || null,
        phone: phone?.trim() || null,
        taxId: taxId?.trim() || null,
        street: street?.trim() || null,
        numberExterior: numberExterior?.trim() || null,
        numberInterior: numberInterior?.trim() || null,
        colony: colony?.trim() || null,
        betweenStreets: betweenStreets?.trim() || null,
        references: references?.trim() || null,
        city: city?.trim() || null,
        state: state?.trim() || null,
        postalCode: postalCode?.trim() || null,
        regimenFiscal: regimenFiscal?.trim() || null,
        usoCFDI: usoCFDI?.trim() || null,
      },
    });

    return NextResponse.json({ customer });
  } catch (error) {
    console.error('Error al actualizar cliente:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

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

    // Validar permiso para eliminar clientes
    const permissionError = await requirePermission(request, 'CUSTOMERS_DELETE');
    if (permissionError) {
      return NextResponse.json(
        { error: permissionError.error },
        { status: permissionError.status }
      );
    }

    // Verificar que el cliente existe y pertenece al tenant
    const customer = await prisma.customer.findFirst({
      where: {
        id,
        tenantId: tenant.id,
        deletedAt: null,
      },
    });

    if (!customer) {
      return NextResponse.json({ error: 'Cliente no encontrado' }, { status: 404 });
    }

    // Verificar si es cliente del sistema
    if (customer.isSystem) {
      return NextResponse.json(
        { error: 'No se puede eliminar un cliente del sistema' },
        { status: 400 }
      );
    }

    // Soft delete: marcar como eliminado
    await prisma.customer.update({
      where: { id },
      data: {
        deletedAt: new Date(),
      },
    });

    return NextResponse.json({
      ok: true,
      message: 'Cliente eliminado correctamente'
    });
  } catch (error) {
    console.error('Error al eliminar cliente:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}