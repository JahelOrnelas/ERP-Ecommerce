import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest } from '@/lib/auth/session';
import type { EmitterResponse, ApiResponse } from '@/lib/billing/types';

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

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * POST /api/billing/emitters/[id]/activate
 * Activar un emisor como el emisor activo del tenant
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

    // Usar transacción para desactivar otros y activar este
    const emitter = await prisma.$transaction(async (tx) => {
      // Desactivar todos los emisores del tenant
      await tx.tenantEmitter.updateMany({
        where: {
          tenantId: tenant.id,
          isActive: true,
        },
        data: { isActive: false },
      });

      // Activar el emisor seleccionado
      return tx.tenantEmitter.update({
        where: { id },
        data: { isActive: true },
      });
    });

    return NextResponse.json<ApiResponse<EmitterResponse>>({
      ok: true,
      data: toEmitterResponse(emitter),
      message: 'Emisor activado correctamente',
    });
  } catch (error) {
    console.error('Error activando emisor:', error);
    return NextResponse.json<ApiResponse>(
      { ok: false, error: 'Error al activar el emisor' },
      { status: 500 }
    );
  }
}

