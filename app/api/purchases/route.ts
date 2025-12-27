import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest, getSessionFromRequest, requirePermission } from '@/lib/auth/session';
import { getUserAllowedBranches, getActiveBranchFromSession, getOrSetActiveBranch } from '@/lib/auth/branch-context';
import { validatePurchasesAccess } from '@/lib/plan-limits/validate-module-access';
import { getNextFolio } from '@/lib/folio/folio-service';

// GET /api/purchases - Listar compras del tenant con filtros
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

    // Validar acceso al módulo de compras
    try {
      await validatePurchasesAccess(tenant.id);
    } catch (error: any) {
      return NextResponse.json(
        { error: error.message || 'El módulo de compras no está disponible en tu plan actual' },
        { status: 403 }
      );
    }

    // Validar permiso para ver compras
    const permissionError = await requirePermission(request, 'PURCHASES_VIEW');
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
    const status = searchParams.get('status');
    const supplierId = searchParams.get('supplierId');
    const branchId = searchParams.get('branchId');
    const dateFrom = searchParams.get('dateFrom');
    const dateTo = searchParams.get('dateTo');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '50');
    const skip = (page - 1) * limit;

    // Construir filtros
    const where: any = {
      tenantId: tenant.id,
    };

    // Filtrar por sucursales permitidas si el usuario no tiene acceso a todas
    if (!hasAllBranches && allowedBranchIds.length > 0) {
      if (branchId) {
        if (allowedBranchIds.includes(branchId)) {
          where.branchId = branchId;
        } else {
          return NextResponse.json({ 
            error: 'No tienes acceso a esta sucursal' 
          }, { status: 403 });
        }
      } else {
        where.branchId = {
          in: allowedBranchIds
        };
      }
    } else if (branchId) {
      where.branchId = branchId;
    }

    if (status) {
      where.status = status;
    }

    if (supplierId) {
      where.supplierId = supplierId;
    }

    // Filtros de fecha (usar purchaseDate)
    if (dateFrom || dateTo) {
      where.purchaseDate = {};
      if (dateFrom) {
        const fromDate = new Date(dateFrom);
        fromDate.setHours(0, 0, 0, 0);
        where.purchaseDate.gte = fromDate;
      }
      if (dateTo) {
        const toDate = new Date(dateTo);
        toDate.setHours(23, 59, 59, 999);
        where.purchaseDate.lte = toDate;
      }
    }

    // Obtener compras con relaciones
    const [purchases, total] = await Promise.all([
      prisma.purchase.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ purchaseDate: 'desc' }, { createdAt: 'desc' }],
        include: {
          supplier: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          branch: {
            select: {
              id: true,
              name: true,
              code: true,
            },
          },
          user: {
            select: {
              id: true,
              displayName: true,
              email: true,
            },
          },
          purchaseItems: {
            select: {
              id: true,
              qty: true,
            },
          },
        },
      }),
      prisma.purchase.count({ where }),
    ]);

    // Calcular total de productos y agregar información adicional
    const purchasesWithCounts = purchases.map(purchase => ({
      ...purchase,
      totalProducts: purchase.purchaseItems.length,
      totalQuantity: purchase.purchaseItems.reduce((sum, item) => {
        return sum + parseFloat(item.qty.toString());
      }, 0),
    }));

    const totalPages = Math.ceil(total / limit);

    return NextResponse.json({
      purchases: purchasesWithCounts,
      total,
      page,
      limit,
      totalPages,
    });
  } catch (error) {
    console.error('Error al obtener compras:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

// POST /api/purchases - Crear una nueva compra con folio autogenerado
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

    // Validar acceso al módulo de compras
    try {
      await validatePurchasesAccess(tenant.id);
    } catch (error: any) {
      return NextResponse.json(
        { error: error.message || 'El módulo de compras no está disponible en tu plan actual' },
        { status: 403 }
      );
    }

    // Validar permiso para crear compras
    const permissionError = await requirePermission(request, 'PURCHASES_CREATE');
    if (permissionError) {
      return NextResponse.json(
        { error: permissionError.error },
        { status: permissionError.status }
      );
    }

    const body = await request.json();

    // Validar campos requeridos
    if (!body.supplierId) {
      return NextResponse.json(
        { error: 'El proveedor es requerido' },
        { status: 400 }
      );
    }

    // Obtener sucursal activa si no se proporciona en el body
    let branchId = body.branchId;
    if (!branchId) {
      // Intentar obtener de la sesión
      const activeBranch = await getActiveBranchFromSession(session);
      if (activeBranch) {
        branchId = activeBranch.id;
      } else {
        // Si no hay sucursal activa, intentar obtener o asignar la por defecto
        const defaultBranch = await getOrSetActiveBranch(session, tenant.id);
        if (defaultBranch) {
          branchId = defaultBranch.id;
        }
      }
    }

    if (!branchId) {
      return NextResponse.json(
        { error: 'La sucursal es requerida. Por favor selecciona una sucursal activa.' },
        { status: 400 }
      );
    }

    if (!body.items || !Array.isArray(body.items) || body.items.length === 0) {
      return NextResponse.json(
        { error: 'Debe incluir al menos un producto en la compra' },
        { status: 400 }
      );
    }

    // Validar que el proveedor exista y pertenezca al tenant
    const supplier = await prisma.supplier.findFirst({
      where: {
        id: body.supplierId,
        tenantId: tenant.id,
      },
    });

    if (!supplier) {
      return NextResponse.json(
        { error: 'Proveedor no encontrado' },
        { status: 404 }
      );
    }

    // Validar que la sucursal exista y pertenezca al tenant
    const branch = await prisma.branch.findFirst({
      where: {
        id: branchId,
        tenantId: tenant.id,
      },
    });

    if (!branch) {
      return NextResponse.json(
        { error: 'Sucursal no encontrada' },
        { status: 404 }
      );
    }

    // Generar folio automático con formato COMP-YYYYMMDD-XXX
    const purchaseDate = body.purchaseDate ? new Date(body.purchaseDate) : new Date();
    const dateStr = purchaseDate.toISOString().slice(0, 10).replace(/-/g, ''); // YYYYMMDD

    // Generar folio para la compra
    const { serie, folio, fullFolio } = await getNextFolio(
      tenant.id,
      branchId,
      'PURCHASES'
    );
    const purchaseNumber = fullFolio;

    // Calcular totales
    const subtotal = body.items.reduce((sum: number, item: any) => {
      return sum + (parseFloat(item.qty || 0) * parseFloat(item.price || 0));
    }, 0);

    const tax = subtotal * 0.16; // IVA 16%
    const discount = parseFloat(body.discount || '0');
    const total = subtotal + tax - discount;

    // Crear la compra, los items y actualizar stock en una transacción
    const purchase = await prisma.$transaction(async (tx) => {
      // Crear la compra
      const newPurchase = await tx.purchase.create({
        data: {
          tenantId: tenant.id,
          purchaseNumber,
          serie,
          folio,
          supplierId: body.supplierId,
          branchId: branchId,
          userId: session.tenantUserId || undefined,
          status: 'RECEIVED',
          subtotal,
          tax,
          discount,
          total,
          isInvoiced: body.isInvoiced || false,
          purchaseDate,
          purchaseItems: {
            create: body.items.map((item: any) => ({
              tenantId: tenant.id,
              productId: item.productId || undefined,
              sku: item.sku || undefined,
              name: item.name,
              qty: parseFloat(item.qty),
              price: parseFloat(item.price),
              total: parseFloat(item.qty) * parseFloat(item.price),
            })),
          },
        },
        include: {
          supplier: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          branch: {
            select: {
              id: true,
              name: true,
              code: true,
            },
          },
          user: {
            select: {
              id: true,
              displayName: true,
              email: true,
            },
          },
          purchaseItems: true,
        },
      });

      // Actualizar stock de productos (solo si tiene productId, no conceptos libres)
      for (const item of body.items) {
        if (item.productId) {
          // Buscar el stock del producto en la sucursal
          const existingStock = await tx.productStock.findFirst({
            where: {
              productId: item.productId,
              branchId: branchId,
              tenantId: tenant.id,
            },
          });

          const quantity = parseFloat(item.qty);

          if (existingStock) {
            // Actualizar el stock existente sumando la cantidad comprada
            await tx.productStock.update({
              where: {
                id: existingStock.id,
              },
              data: {
                stock: {
                  increment: quantity,
                },
              },
            });
          } else {
            // Crear nuevo registro de stock si no existe
            await tx.productStock.create({
              data: {
                tenantId: tenant.id,
                productId: item.productId,
                branchId: branchId,
                stock: quantity,
                minStock: null,
              },
            });
          }
        }
      }

      return newPurchase;
    });

    return NextResponse.json(
      {
        success: true,
        purchase,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error al crear compra:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

