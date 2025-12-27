import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest } from '@/lib/auth/session';
import type { ApiResponse } from '@/lib/billing/types';

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/billing/invoice-templates/[id]
 * Obtener una plantilla específica
 */
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const tenant = await getTenantFromRequest(request);

    if (!tenant) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'No autenticado' },
        { status: 401 }
      );
    }

    const { id } = await params;

    const template = await prisma.invoiceTemplate.findFirst({
      where: {
        id,
        tenantId: tenant.id,
      },
    });

    if (!template) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'Plantilla no encontrada' },
        { status: 404 }
      );
    }

    return NextResponse.json<ApiResponse>({
      ok: true,
      data: template,
    });
  } catch (error) {
    console.error('Error obteniendo plantilla:', error);
    return NextResponse.json<ApiResponse>(
      { ok: false, error: 'Error al obtener la plantilla' },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/billing/invoice-templates/[id]
 * Actualizar una plantilla
 */
export async function PUT(request: NextRequest, { params }: RouteParams) {
  try {
    const tenant = await getTenantFromRequest(request);

    if (!tenant) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'No autenticado' },
        { status: 401 }
      );
    }

    const { id } = await params;
    const body = await request.json();

    // Verificar que la plantilla existe y pertenece al tenant
    const existingTemplate = await prisma.invoiceTemplate.findFirst({
      where: {
        id,
        tenantId: tenant.id,
      },
    });

    if (!existingTemplate) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'Plantilla no encontrada' },
        { status: 404 }
      );
    }

    // Si se marca como default, desmarcar las demás
    if (body.isDefault && !existingTemplate.isDefault) {
      await prisma.invoiceTemplate.updateMany({
        where: {
          tenantId: tenant.id,
          isDefault: true,
          id: { not: id },
        },
        data: {
          isDefault: false,
        },
      });
    }

    const template = await prisma.invoiceTemplate.update({
      where: { id },
      data: {
        name: body.name,
        isDefault: body.isDefault,
        layoutVariant: body.layoutVariant,
        primaryColor: body.primaryColor,
        logoUrl: body.logoUrl,
        fontFamily: body.fontFamily,
        fontSizeHeader: body.fontSizeHeader,
        fontSizeBody: body.fontSizeBody,
        textAlignment: body.textAlignment,
        config: body.config,
      },
    });

    return NextResponse.json<ApiResponse>({
      ok: true,
      data: template,
    });
  } catch (error) {
    console.error('Error actualizando plantilla:', error);
    return NextResponse.json<ApiResponse>(
      { ok: false, error: 'Error al actualizar la plantilla' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/billing/invoice-templates/[id]
 * Eliminar una plantilla
 */
export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const tenant = await getTenantFromRequest(request);

    if (!tenant) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'No autenticado' },
        { status: 401 }
      );
    }

    const { id } = await params;

    // Verificar que la plantilla existe y pertenece al tenant
    const existingTemplate = await prisma.invoiceTemplate.findFirst({
      where: {
        id,
        tenantId: tenant.id,
      },
    });

    if (!existingTemplate) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'Plantilla no encontrada' },
        { status: 404 }
      );
    }

    await prisma.invoiceTemplate.delete({
      where: { id },
    });

    return NextResponse.json<ApiResponse>({
      ok: true,
      message: 'Plantilla eliminada correctamente',
    });
  } catch (error) {
    console.error('Error eliminando plantilla:', error);
    return NextResponse.json<ApiResponse>(
      { ok: false, error: 'Error al eliminar la plantilla' },
      { status: 500 }
    );
  }
}

