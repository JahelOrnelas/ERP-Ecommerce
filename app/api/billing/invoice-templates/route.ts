import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest, requirePermission } from '@/lib/auth/session';
import { validateBillingAccess } from '@/lib/plan-limits/validate-module-access';
import type { ApiResponse } from '@/lib/billing/types';

/**
 * GET /api/billing/invoice-templates
 * Listar todas las plantillas del tenant
 */
export async function GET(request: NextRequest) {
  try {
    const tenant = await getTenantFromRequest(request);

    if (!tenant) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'No autenticado' },
        { status: 401 }
      );
    }

    // Validar acceso al módulo de facturación
    try {
      await validateBillingAccess(tenant.id);
    } catch (error: any) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: error.message || 'El módulo de facturación no está disponible en tu plan actual' },
        { status: 403 }
      );
    }

    // Validar permiso para gestionar plantillas
    const permissionError = await requirePermission(request, 'BILLING_MANAGE_TEMPLATES');
    if (permissionError) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: permissionError.error },
        { status: permissionError.status }
      );
    }

    const templates = await prisma.invoiceTemplate.findMany({
      where: {
        tenantId: tenant.id,
      },
      orderBy: [
        { isDefault: 'desc' },
        { createdAt: 'desc' },
      ],
    });

    return NextResponse.json<ApiResponse>({
      ok: true,
      data: templates,
    });
  } catch (error) {
    console.error('Error listando plantillas:', error);
    return NextResponse.json<ApiResponse>(
      { ok: false, error: 'Error al listar las plantillas' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/billing/invoice-templates
 * Crear una nueva plantilla
 */
export async function POST(request: NextRequest) {
  try {
    const tenant = await getTenantFromRequest(request);

    if (!tenant) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'No autenticado' },
        { status: 401 }
      );
    }

    // Validar acceso al módulo de facturación
    try {
      await validateBillingAccess(tenant.id);
    } catch (error: any) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: error.message || 'El módulo de facturación no está disponible en tu plan actual' },
        { status: 403 }
      );
    }

    // Validar permiso para gestionar plantillas
    const permissionError = await requirePermission(request, 'BILLING_MANAGE_TEMPLATES');
    if (permissionError) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: permissionError.error },
        { status: permissionError.status }
      );
    }

    const body = await request.json();
    const {
      name,
      isDefault = false,
      layoutVariant = 'classic',
      primaryColor = '#000000',
      logoUrl,
      fontFamily = 'Arial',
      fontSizeHeader = 14,
      fontSizeBody = 10,
      textAlignment = 'left',
      config,
    } = body;

    // Si se marca como default, desmarcar las demás
    if (isDefault) {
      await prisma.invoiceTemplate.updateMany({
        where: {
          tenantId: tenant.id,
          isDefault: true,
        },
        data: {
          isDefault: false,
        },
      });
    }

    const template = await prisma.invoiceTemplate.create({
      data: {
        tenantId: tenant.id,
        name: name || 'Plantilla Principal',
        isDefault,
        layoutVariant,
        primaryColor,
        logoUrl,
        fontFamily,
        fontSizeHeader,
        fontSizeBody,
        textAlignment,
        config: config || {},
      },
    });

    return NextResponse.json<ApiResponse>({
      ok: true,
      data: template,
    });
  } catch (error) {
    console.error('Error creando plantilla:', error);
    return NextResponse.json<ApiResponse>(
      { ok: false, error: 'Error al crear la plantilla' },
      { status: 500 }
    );
  }
}

