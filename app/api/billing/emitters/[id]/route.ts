import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest } from '@/lib/auth/session';
import type { EmitterResponse, UpdateEmitterRequest, ApiResponse } from '@/lib/billing/types';

/**
 * Transforma un emisor de Prisma a EmitterResponse
 */
function toEmitterResponse(emitter: {
  id: string;
  rfc: string;
  razonSocial: string;
  regimenFiscal: string;
  domicilioFiscal: string;
  noCertificado: string | null;
  certValidFrom: Date | null;
  certValidTo: Date | null;
  cerPem: string | null;
  keyPem: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}): EmitterResponse {
  return {
    id: emitter.id,
    rfc: emitter.rfc,
    razonSocial: emitter.razonSocial,
    regimenFiscal: emitter.regimenFiscal,
    domicilioFiscal: emitter.domicilioFiscal,
    noCertificado: emitter.noCertificado,
    certValidFrom: emitter.certValidFrom,
    certValidTo: emitter.certValidTo,
    hasCertificates: !!(emitter.cerPem && emitter.keyPem),
    isActive: emitter.isActive,
    createdAt: emitter.createdAt,
    updatedAt: emitter.updatedAt,
  };
}

/**
 * Valida el formato de RFC mexicano
 */
function isValidRfc(rfc: string): boolean {
  const rfcRegex = /^[A-ZÑ&]{3,4}[0-9]{6}[A-Z0-9]{3}$/;
  return rfcRegex.test(rfc.toUpperCase());
}

/**
 * Valida el formato de código postal mexicano (5 dígitos)
 */
function isValidPostalCode(cp: string): boolean {
  return /^[0-9]{5}$/.test(cp);
}

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/billing/emitters/[id]
 * Obtener un emisor específico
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

    const emitter = await prisma.tenantEmitter.findFirst({
      where: {
        id,
        tenantId: tenant.id,
      },
    });

    if (!emitter) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'Emisor no encontrado' },
        { status: 404 }
      );
    }

    return NextResponse.json<ApiResponse<EmitterResponse>>({
      ok: true,
      data: toEmitterResponse(emitter),
    });
  } catch (error) {
    console.error('Error obteniendo emisor:', error);
    return NextResponse.json<ApiResponse>(
      { ok: false, error: 'Error al obtener el emisor' },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/billing/emitters/[id]
 * Actualizar un emisor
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
    const body: UpdateEmitterRequest = await request.json();

    // Verificar que el emisor existe y pertenece al tenant
    const existing = await prisma.tenantEmitter.findFirst({
      where: {
        id,
        tenantId: tenant.id,
      },
    });

    if (!existing) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'Emisor no encontrado' },
        { status: 404 }
      );
    }

    // Validaciones si se proporcionan los campos
    if (body.rfc !== undefined) {
      const rfcNormalized = body.rfc.toUpperCase().trim();
      if (!isValidRfc(rfcNormalized)) {
        return NextResponse.json<ApiResponse>(
          { ok: false, error: 'El RFC no tiene un formato válido' },
          { status: 400 }
        );
      }

      // Verificar que no exista otro emisor con el mismo RFC
      const duplicate = await prisma.tenantEmitter.findFirst({
        where: {
          tenantId: tenant.id,
          rfc: rfcNormalized,
          NOT: { id },
        },
      });

      if (duplicate) {
        return NextResponse.json<ApiResponse>(
          { ok: false, error: `Ya existe otro emisor con el RFC ${rfcNormalized}` },
          { status: 409 }
        );
      }
    }

    if (body.domicilioFiscal !== undefined && !isValidPostalCode(body.domicilioFiscal)) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'El código postal debe ser de 5 dígitos' },
        { status: 400 }
      );
    }

    // Si se marca como activo, desactivar otros emisores
    if (body.isActive === true) {
      await prisma.tenantEmitter.updateMany({
        where: {
          tenantId: tenant.id,
          isActive: true,
          NOT: { id },
        },
        data: { isActive: false },
      });
    }

    // Preparar datos para actualizar
    const updateData: Record<string, unknown> = {};
    
    if (body.rfc !== undefined) {
      updateData.rfc = body.rfc.toUpperCase().trim();
    }
    if (body.razonSocial !== undefined) {
      updateData.razonSocial = body.razonSocial.trim();
    }
    if (body.regimenFiscal !== undefined) {
      updateData.regimenFiscal = body.regimenFiscal;
    }
    if (body.domicilioFiscal !== undefined) {
      updateData.domicilioFiscal = body.domicilioFiscal;
    }
    if (body.isActive !== undefined) {
      updateData.isActive = body.isActive;
    }

    const emitter = await prisma.tenantEmitter.update({
      where: { id },
      data: updateData,
    });

    return NextResponse.json<ApiResponse<EmitterResponse>>({
      ok: true,
      data: toEmitterResponse(emitter),
    });
  } catch (error) {
    console.error('Error actualizando emisor:', error);
    return NextResponse.json<ApiResponse>(
      { ok: false, error: 'Error al actualizar el emisor' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/billing/emitters/[id]
 * Eliminar un emisor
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

    // Verificar que el emisor existe y pertenece al tenant
    const existing = await prisma.tenantEmitter.findFirst({
      where: {
        id,
        tenantId: tenant.id,
      },
      include: {
        _count: {
          select: { invoices: true },
        },
      },
    });

    if (!existing) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'Emisor no encontrado' },
        { status: 404 }
      );
    }

    // No permitir eliminar si tiene facturas asociadas
    if (existing._count.invoices > 0) {
      return NextResponse.json<ApiResponse>(
        { 
          ok: false, 
          error: `No se puede eliminar el emisor porque tiene ${existing._count.invoices} factura(s) asociada(s)` 
        },
        { status: 409 }
      );
    }

    await prisma.tenantEmitter.delete({
      where: { id },
    });

    return NextResponse.json<ApiResponse>({
      ok: true,
      message: 'Emisor eliminado correctamente',
    });
  } catch (error) {
    console.error('Error eliminando emisor:', error);
    return NextResponse.json<ApiResponse>(
      { ok: false, error: 'Error al eliminar el emisor' },
      { status: 500 }
    );
  }
}

