import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest, requirePermission } from '@/lib/auth/session';
import { validatePurchasesAccess } from '@/lib/plan-limits/validate-module-access';

// GET /api/suppliers/[id] - Obtener detalles de un proveedor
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

    const supplier = await prisma.supplier.findFirst({
      where: {
        id,
        tenantId: tenant.id,
        deletedAt: null,
      },
    });

    if (!supplier) {
      return NextResponse.json(
        { error: 'Proveedor no encontrado' },
        { status: 404 }
      );
    }

    // Calcular total de compras
    const purchasesTotal = await prisma.purchase.aggregate({
      where: {
        tenantId: tenant.id,
        supplierId: supplier.id,
      },
      _sum: {
        total: true,
      },
    });

    const totalPurchases = purchasesTotal._sum.total
      ? parseFloat(purchasesTotal._sum.total.toString())
      : 0;

    // Obtener estadísticas adicionales
    const [purchasesCount, lastPurchase] = await Promise.all([
      prisma.purchase.count({
        where: {
          tenantId: tenant.id,
          supplierId: supplier.id,
        },
      }),
      prisma.purchase.findFirst({
        where: {
          tenantId: tenant.id,
          supplierId: supplier.id,
        },
        orderBy: {
          createdAt: 'desc',
        },
        select: {
          createdAt: true,
          total: true,
        },
      }),
    ]);

    return NextResponse.json({
      supplier: {
        ...supplier,
        totalPurchases,
        purchasesCount,
        lastPurchase: lastPurchase ? {
          date: lastPurchase.createdAt,
          total: parseFloat(lastPurchase.total.toString()),
        } : null,
      },
    });
  } catch (error) {
    console.error('Error al obtener proveedor:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

// PUT /api/suppliers/[id] - Actualizar proveedor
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

    // Validar acceso al módulo de compras
    try {
      await validatePurchasesAccess(tenant.id);
    } catch (error: any) {
      return NextResponse.json(
        { error: error.message || 'El módulo de compras no está disponible en tu plan actual' },
        { status: 403 }
      );
    }

    // Validar permiso para editar proveedores
    const permissionError = await requirePermission(request, 'SUPPLIERS_EDIT');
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

    // Verificar que el proveedor existe y pertenece al tenant
    const existingSupplier = await prisma.supplier.findFirst({
      where: {
        id,
        tenantId: tenant.id,
        deletedAt: null,
      },
    });

    if (!existingSupplier) {
      return NextResponse.json(
        { error: 'Proveedor no encontrado' },
        { status: 404 }
      );
    }

    // Validaciones básicas
    if (name !== undefined && (!name || !name.trim())) {
      return NextResponse.json(
        { error: 'El nombre es requerido' },
        { status: 400 }
      );
    }

    // Verificar que el email no esté duplicado si se está actualizando
    if (email && email.trim() && email.trim() !== existingSupplier.email) {
      const supplierWithEmail = await prisma.supplier.findFirst({
        where: {
          tenantId: tenant.id,
          email: email.trim(),
          deletedAt: null,
          id: { not: id },
        },
      });

      if (supplierWithEmail) {
        return NextResponse.json(
          { error: 'Ya existe un proveedor con este email' },
          { status: 400 }
        );
      }
    }

    // Actualizar proveedor
    const supplier = await prisma.supplier.update({
      where: { id },
      data: {
        ...(name !== undefined && { name: name.trim() }),
        ...(email !== undefined && { email: email?.trim() || null }),
        ...(phone !== undefined && { phone: phone?.trim() || null }),
        ...(contactName !== undefined && { contactName: contactName?.trim() || null }),
        ...(taxId !== undefined && { taxId: taxId?.trim() || null }),
        ...(street !== undefined && { street: street?.trim() || null }),
        ...(numberExterior !== undefined && { numberExterior: numberExterior?.trim() || null }),
        ...(numberInterior !== undefined && { numberInterior: numberInterior?.trim() || null }),
        ...(colony !== undefined && { colony: colony?.trim() || null }),
        ...(betweenStreets !== undefined && { betweenStreets: betweenStreets?.trim() || null }),
        ...(references !== undefined && { references: references?.trim() || null }),
        ...(city !== undefined && { city: city?.trim() || null }),
        ...(state !== undefined && { state: state?.trim() || null }),
        ...(postalCode !== undefined && { postalCode: postalCode?.trim() || null }),
        ...(website !== undefined && { website: website?.trim() || null }),
        ...(paymentTerms !== undefined && { paymentTerms: paymentTerms?.trim() || null }),
        ...(notes !== undefined && { notes: notes?.trim() || null }),
        ...(status !== undefined && { status }),
      },
    });

    // Calcular total de compras
    const purchasesTotal = await prisma.purchase.aggregate({
      where: {
        tenantId: tenant.id,
        supplierId: supplier.id,
      },
      _sum: {
        total: true,
      },
    });

    const totalPurchases = purchasesTotal._sum.total
      ? parseFloat(purchasesTotal._sum.total.toString())
      : 0;

    return NextResponse.json({
      supplier: {
        ...supplier,
        totalPurchases,
      },
    });
  } catch (error) {
    console.error('Error al actualizar proveedor:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

// DELETE /api/suppliers/[id] - Soft delete del proveedor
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

    // Validar acceso al módulo de compras
    try {
      await validatePurchasesAccess(tenant.id);
    } catch (error: any) {
      return NextResponse.json(
        { error: error.message || 'El módulo de compras no está disponible en tu plan actual' },
        { status: 403 }
      );
    }

    // Validar permiso para eliminar proveedores
    const permissionError = await requirePermission(request, 'SUPPLIERS_DELETE');
    if (permissionError) {
      return NextResponse.json(
        { error: permissionError.error },
        { status: permissionError.status }
      );
    }

    // Verificar que el proveedor existe y pertenece al tenant
    const existingSupplier = await prisma.supplier.findFirst({
      where: {
        id,
        tenantId: tenant.id,
        deletedAt: null,
      },
    });

    if (!existingSupplier) {
      return NextResponse.json(
        { error: 'Proveedor no encontrado' },
        { status: 404 }
      );
    }

    // Soft delete: marcar deletedAt
    const supplier = await prisma.supplier.update({
      where: { id },
      data: {
        deletedAt: new Date(),
      },
    });

    return NextResponse.json({ supplier });
  } catch (error) {
    console.error('Error al eliminar proveedor:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

