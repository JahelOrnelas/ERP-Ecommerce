import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest, requirePermission } from '@/lib/auth/session';

// GET /api/customers - Listar clientes del tenant con filtros
export async function GET(request: NextRequest) {
  try {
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

    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '50');
    const skip = (page - 1) * limit;

    // Construir filtros - NO filtrar por deletedAt para mostrar también eliminados
    const where: any = {
      tenantId: tenant.id,
      // deletedAt: null, // Removido para mostrar clientes eliminados en POS
    };

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search, mode: 'insensitive' } },
      ];
    }

    // Obtener clientes
    const [customers, total] = await Promise.all([
      prisma.customer.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ createdAt: 'desc' }],
        include: {
          auth: {
            select: {
              id: true,
              status: true,
              lastLoginAt: true,
            }
          }
        },
      }),
      prisma.customer.count({ where }),
    ]);

    // Obtener todos los totales de ventas en una sola query usando groupBy
    const customerIds = customers.map(c => c.id);
    const salesTotals = await prisma.sale.groupBy({
      by: ['customerId'],
      where: {
        tenantId: tenant.id,
        customerId: { in: customerIds },
      },
      _sum: {
        total: true,
      },
    });

    // Crear un mapa de customerId -> totalSales para acceso rápido
    const salesMap = new Map(
      salesTotals.map(s => [
        s.customerId || '',
        s._sum.total ? parseFloat(s._sum.total.toString()) : 0
      ])
    );

    // Agregar totalSales a cada cliente
    const customersWithSales = customers.map((customer) => ({
      ...customer,
      totalSales: salesMap.get(customer.id) || 0,
    }));

    const totalPages = Math.ceil(total / limit);

    return NextResponse.json({
      customers: customersWithSales,
      total,
      page,
      limit,
      totalPages,
    });
  } catch (error) {
    console.error('Error al obtener clientes:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

// POST /api/customers - Crear nuevo cliente
export async function POST(request: NextRequest) {
  try {
    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    // Validar permiso para crear clientes
    const permissionError = await requirePermission(request, 'CUSTOMERS_CREATE');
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

    // Verificar que el email no esté duplicado en el tenant si se proporciona
    if (email && email.trim()) {
      const existingCustomer = await prisma.customer.findFirst({
        where: {
          tenantId: tenant.id,
          email: email.trim(),
          deletedAt: null,
        },
      });

      if (existingCustomer) {
        return NextResponse.json(
          { error: 'Ya existe un cliente con este email' },
          { status: 400 }
        );
      }
    }

    // Crear cliente
    const customer = await prisma.customer.create({
      data: {
        tenantId: tenant.id,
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
        isSystem: false,
      },
    });

    return NextResponse.json({ customer }, { status: 201 });
  } catch (error) {
    console.error('Error al crear cliente:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

