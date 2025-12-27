import { NextRequest, NextResponse } from 'next/server';
import { getCustomerFromRequest } from '@/lib/auth/catalog-session';
import { prisma } from '@/lib/prisma';

// GET - Listar pedidos del customer con filtros
export async function GET(request: NextRequest) {
  try {
    const customer = await getCustomerFromRequest(request);

    if (!customer) {
      return NextResponse.json(
        { ok: false, error: 'No autenticado' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const statusParam = searchParams.get('status') || 'PENDING';
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');

    // Construir filtro de estado
    const statusFilter: any = {};
    if (statusParam === 'PENDING') {
      // Pendientes incluye: PENDING, CONFIRMED, PREPARING, READY (excluye DELIVERED y CANCELLED)
      statusFilter.status = {
        in: ['PENDING', 'CONFIRMED', 'PREPARING', 'READY']
      };
    } else if (statusParam === 'DELIVERED') {
      statusFilter.status = 'DELIVERED';
    } else if (statusParam !== 'ALL') {
      statusFilter.status = statusParam;
    }

    // Obtener pedidos del customer
    const where = {
      customerId: customer.id,
      ...statusFilter
    };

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
                  productImages: {
                    orderBy: { position: 'asc' },
                    take: 1,
                    select: {
                      imageUrl: true
                    }
                  }
                }
              }
            }
          },
          branch: {
            select: {
              id: true,
              name: true,
              code: true,
            }
          },
          orderPayment: {
            include: {
              onlinePayment: {
                select: {
                  stripeFee: true,
                  platformFee: true,
                  totalFees: true,
                  amountCharged: true,
                }
              }
            }
          },
          shipments: {
            select: {
              id: true,
              trackingCode: true,
              carrier: true,
              status: true,
              guideUrl: true,
              events: true,
              createdAt: true,
              updatedAt: true,
            },
            orderBy: {
              createdAt: 'asc'
            }
          }
        },
        orderBy: {
          createdAt: 'desc'
        },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.order.count({ where })
    ]);

    // Formatear pedidos
    const formattedOrders = orders.map(order => {
      const onlinePayment = order.orderPayment?.onlinePayment;
      const hasOnlinePayment = !!onlinePayment;
      
      return {
        id: order.id,
        orderNumber: order.orderNumber,
        source: order.source,
        status: order.status,
        customerName: order.customerName,
        customerEmail: order.customerEmail,
        customerPhone: order.customerPhone,
        customerAddress: order.customerAddress,
        subtotal: parseFloat(order.subtotal.toString()),
        tax: parseFloat(order.tax.toString()),
        total: parseFloat(order.total.toString()),
        notes: order.notes,
        branch: order.branch,
        createdAt: order.createdAt,
        updatedAt: order.updatedAt,
        // Información de comisiones si existe pago online
        paymentInfo: hasOnlinePayment ? {
          stripeFee: parseFloat(onlinePayment.stripeFee.toString()),
          platformFee: parseFloat(onlinePayment.platformFee.toString()),
          totalFees: parseFloat(onlinePayment.totalFees.toString()),
          amountCharged: parseFloat(onlinePayment.amountCharged.toString()), // Total real pagado
        } : null,
        orderItems: order.orderItems.map(item => ({
          id: item.id,
          product: {
            id: item.product.id,
            name: item.product.name,
            sku: item.product.sku,
            imageUrl: item.product.productImages?.[0]?.imageUrl || null,
          },
          qty: parseFloat(item.qty.toString()),
          price: parseFloat(item.price.toString()),
          total: parseFloat(item.total.toString()),
        })),
        shipments: order.shipments.map(shipment => ({
          id: shipment.id,
          trackingCode: shipment.trackingCode,
          carrier: shipment.carrier,
          status: shipment.status,
          guideUrl: shipment.guideUrl,
          events: shipment.events,
          createdAt: shipment.createdAt,
          updatedAt: shipment.updatedAt,
        }))
      };
    });

    const totalPages = Math.ceil(total / limit);

    return NextResponse.json({
      ok: true,
      orders: formattedOrders,
      pagination: {
        page,
        limit,
        total,
        totalPages
      }
    });
  } catch (error) {
    console.error('Error en GET /api/catalog/customer/orders:', error);
    return NextResponse.json(
      { ok: false, error: 'Error al obtener los pedidos' },
      { status: 500 }
    );
  }
}
