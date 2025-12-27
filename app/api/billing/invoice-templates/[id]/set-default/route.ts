import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest } from '@/lib/auth/session';
import type { ApiResponse } from '@/lib/billing/types';

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * POST /api/billing/invoice-templates/[id]/set-default
 * Establecer una plantilla como predeterminada
 */
export async function POST(request: NextRequest, { params }: RouteParams) {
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

    // Desmarcar todas las plantillas como default
    await prisma.invoiceTemplate.updateMany({
      where: {
        tenantId: tenant.id,
        isDefault: true,
      },
      data: {
        isDefault: false,
      },
    });

    // Marcar esta plantilla como default
    const template = await prisma.invoiceTemplate.update({
      where: { id },
      data: {
        isDefault: true,
      },
    });

    return NextResponse.json<ApiResponse>({
      ok: true,
      data: template,
      message: 'Plantilla establecida como predeterminada',
    });
  } catch (error) {
    console.error('Error estableciendo plantilla por defecto:', error);
    return NextResponse.json<ApiResponse>(
      { ok: false, error: 'Error al establecer la plantilla por defecto' },
      { status: 500 }
    );
  }
}

