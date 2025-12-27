import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest, requirePermission } from '@/lib/auth/session';
import { validatePurchasesAccess } from '@/lib/plan-limits/validate-module-access';

// GET /api/suppliers - Listar proveedores del tenant con filtros
export async function GET(request: NextRequest) {
  try {
    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    // Validar acceso al módulo de compras (suppliers está relacionado con purchases)
    try {
      await validatePurchasesAccess(tenant.id);
    } catch (error: any) {
      return NextResponse.json(
        { error: error.message || 'El módulo de compras no está disponible en tu plan actual' },
        { status: 403 }
      );
    }

    // Validar permiso para ver proveedores
    const permissionError = await requirePermission(request, 'SUPPLIERS_VIEW');
    if (permissionError) {
      return NextResponse.json(
        { error: permissionError.error },
        { status: permissionError.status }
      );
    }

    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search');
    const status = searchParams.get('status');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '50');
    const skip = (page - 1) * limit;

    // Si hay búsqueda, usar similarity de pg_trgm para búsqueda fuzzy
    let suppliers: any[] = [];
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
      let whereClause = `s."tenantId" = $2 AND s."deletedAt" IS NULL`;
      let paramOffset = 4;

      if (status) {
        params.push(status);
        whereClause += ` AND s."status" = $${paramOffset + 1}`;
        paramOffset++;
      }

      // Condiciones de búsqueda fuzzy con similarity
      // Buscar en name, email, phone, contactName
      whereClause += ` AND (
        similarity(COALESCE(s."name", ''), $1) > $3
        OR similarity(COALESCE(s."email", ''), $1) > $3
        OR similarity(COALESCE(s."phone", ''), $1) > $3
        OR similarity(COALESCE(s."contactName", ''), $1) > $3
        OR s."name" ILIKE $4
        OR s."email" ILIKE $4
        OR s."phone" ILIKE $4
        OR s."contactName" ILIKE $4
      )`;

      // Query para obtener proveedores con ordenamiento por similarity
      const searchQuery = `
        SELECT s.*,
          GREATEST(
            similarity(COALESCE(s."name", ''), $1),
            similarity(COALESCE(s."email", ''), $1),
            similarity(COALESCE(s."phone", ''), $1),
            similarity(COALESCE(s."contactName", ''), $1)
          ) as search_score,
          CASE 
            WHEN s."name" ILIKE $4 THEN 1.0
            WHEN s."email" ILIKE $4 THEN 0.95
            WHEN s."phone" ILIKE $4 THEN 0.9
            WHEN s."contactName" ILIKE $4 THEN 0.85
            ELSE GREATEST(
              similarity(COALESCE(s."name", ''), $1),
              similarity(COALESCE(s."email", ''), $1),
              similarity(COALESCE(s."phone", ''), $1),
              similarity(COALESCE(s."contactName", ''), $1)
            )
          END as final_score
        FROM suppliers s
        WHERE ${whereClause}
        ORDER BY final_score DESC, search_score DESC, s."createdAt" DESC
        LIMIT $${params.length + 1}
        OFFSET $${params.length + 2}
      `;

      // Query para contar
      const countQuery = `
        SELECT COUNT(s.id)::int as count
        FROM suppliers s
        WHERE ${whereClause}
      `;

      // Agregar limit y skip
      params.push(limit, skip);

      // Ejecutar queries con $queryRawUnsafe
      const [suppliersResult, countResult] = await Promise.all([
        prisma.$queryRawUnsafe(searchQuery, ...params),
        prisma.$queryRawUnsafe(countQuery, ...params.slice(0, -2))
      ]);

      suppliers = suppliersResult as any[];
      total = Number((countResult as any[])[0]?.count || 0);
    } else {
      // Sin búsqueda, usar Prisma normal
      const where: any = {
        tenantId: tenant.id,
        deletedAt: null,
      };

      if (status) {
        where.status = status;
      }

      // Obtener proveedores
      const [suppliersResult, totalResult] = await Promise.all([
        prisma.supplier.findMany({
          where,
          skip,
          take: limit,
          orderBy: [{ createdAt: 'desc' }],
        }),
        prisma.supplier.count({ where }),
      ]);

      suppliers = suppliersResult;
      total = totalResult;
    }

    // Obtener todos los totales de compras en una sola query usando groupBy
    const supplierIds = suppliers.map(s => s.id);
    const purchaseTotals = await prisma.purchase.groupBy({
      by: ['supplierId'],
      where: {
        tenantId: tenant.id,
        supplierId: { in: supplierIds },
      },
      _sum: {
        total: true,
      },
    });

    // Crear un mapa de supplierId -> totalPurchases para acceso rápido
    const purchasesMap = new Map(
      purchaseTotals.map(p => [
        p.supplierId,
        p._sum.total ? parseFloat(p._sum.total.toString()) : 0
      ])
    );

    // Agregar totalPurchases a cada proveedor
    const suppliersWithPurchases = suppliers.map((supplier) => ({
      ...supplier,
      totalPurchases: purchasesMap.get(supplier.id) || 0,
    }));

    const totalPages = Math.ceil(total / limit);

    return NextResponse.json({
      suppliers: suppliersWithPurchases,
      total,
      page,
      limit,
      totalPages,
    });
  } catch (error) {
    console.error('Error al obtener proveedores:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

// POST /api/suppliers - Crear nuevo proveedor
export async function POST(request: NextRequest) {
  try {
    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    // Validar acceso al módulo de compras (suppliers está relacionado con purchases)
    try {
      await validatePurchasesAccess(tenant.id);
    } catch (error: any) {
      return NextResponse.json(
        { error: error.message || 'El módulo de compras no está disponible en tu plan actual' },
        { status: 403 }
      );
    }

    // Validar permiso para crear proveedores
    const permissionError = await requirePermission(request, 'SUPPLIERS_CREATE');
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
      contactName,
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
      website,
      paymentTerms,
      notes,
      status,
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
      const existingSupplier = await prisma.supplier.findFirst({
        where: {
          tenantId: tenant.id,
          email: email.trim(),
          deletedAt: null,
        },
      });

      if (existingSupplier) {
        return NextResponse.json(
          { error: 'Ya existe un proveedor con este email' },
          { status: 400 }
        );
      }
    }

    // Crear proveedor
    const supplier = await prisma.supplier.create({
      data: {
        tenantId: tenant.id,
        name: name.trim(),
        email: email?.trim() || null,
        phone: phone?.trim() || null,
        contactName: contactName?.trim() || null,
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
        website: website?.trim() || null,
        paymentTerms: paymentTerms?.trim() || null,
        notes: notes?.trim() || null,
        status: status || 'ACTIVE',
      },
    });

    return NextResponse.json({ supplier }, { status: 201 });
  } catch (error) {
    console.error('Error al crear proveedor:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

