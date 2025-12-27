import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest, requirePermission } from '@/lib/auth/session';
import { validateBillingAccess } from '@/lib/plan-limits/validate-module-access';
import { checkNumericLimit } from '@/lib/plan-limits/check-limits';
import type { EmitterResponse, CreateEmitterRequest, ApiResponse } from '@/lib/billing/types';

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
  // RFC persona moral: 3 letras + 6 dígitos + 3 alfanuméricos
  // RFC persona física: 4 letras + 6 dígitos + 3 alfanuméricos
  const rfcRegex = /^[A-ZÑ&]{3,4}[0-9]{6}[A-Z0-9]{3}$/;
  return rfcRegex.test(rfc.toUpperCase());
}

/**
 * Valida el formato de código postal mexicano (5 dígitos)
 */
function isValidPostalCode(cp: string): boolean {
  return /^[0-9]{5}$/.test(cp);
}

/**
 * GET /api/billing/emitters
 * Listar emisores del tenant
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

    // Validar permiso para gestionar emisores
    const permissionError = await requirePermission(request, 'BILLING_MANAGE_EMITTERS');
    if (permissionError) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: permissionError.error },
        { status: permissionError.status }
      );
    }

    const emitters = await prisma.tenantEmitter.findMany({
      where: { tenantId: tenant.id },
      orderBy: [
        { isActive: 'desc' },
        { createdAt: 'desc' },
      ],
    });

    return NextResponse.json<ApiResponse<EmitterResponse[]>>({
      ok: true,
      data: emitters.map(toEmitterResponse),
    });
  } catch (error) {
    console.error('Error listando emisores:', error);
    return NextResponse.json<ApiResponse>(
      { ok: false, error: 'Error al listar los emisores' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/billing/emitters
 * Crear un nuevo emisor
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

    // Validar permiso para gestionar emisores
    const permissionError = await requirePermission(request, 'BILLING_MANAGE_EMITTERS');
    if (permissionError) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: permissionError.error },
        { status: permissionError.status }
      );
    }

    const body: CreateEmitterRequest = await request.json();

    // Validar límite de emisores
    const currentEmittersCount = await prisma.tenantEmitter.count({
      where: { tenantId: tenant.id }
    });

    const limitCheck = await checkNumericLimit(tenant.id, 'MAX_EMITTERS', currentEmittersCount);
    if (!limitCheck.allowed) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: limitCheck.error || 'Has alcanzado el límite de emisores de tu plan' },
        { status: 403 }
      );
    }

    // Validaciones
    if (!body.rfc || !body.razonSocial || !body.regimenFiscal || !body.domicilioFiscal) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'Los campos rfc, razonSocial, regimenFiscal y domicilioFiscal son requeridos' },
        { status: 400 }
      );
    }

    const rfcNormalized = body.rfc.toUpperCase().trim();

    if (!isValidRfc(rfcNormalized)) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'El RFC no tiene un formato válido' },
        { status: 400 }
      );
    }

    if (!isValidPostalCode(body.domicilioFiscal)) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'El código postal debe ser de 5 dígitos' },
        { status: 400 }
      );
    }

    // Verificar que no exista ya un emisor con el mismo RFC para este tenant
    const existing = await prisma.tenantEmitter.findUnique({
      where: {
        tenantId_rfc: {
          tenantId: tenant.id,
          rfc: rfcNormalized,
        },
      },
    });

    if (existing) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: `Ya existe un emisor con el RFC ${rfcNormalized}` },
        { status: 409 }
      );
    }

    // Asegurar que existe la configuración de billing
    let billingConfig = await prisma.tenantBillingConfig.findUnique({
      where: { tenantId: tenant.id },
    });

    if (!billingConfig) {
      billingConfig = await prisma.tenantBillingConfig.create({
        data: {
          tenantId: tenant.id,
          isEnabled: false,
          pacProvider: 'facturaloplus',
        },
      });
    }

    // Si se marca como activo, desactivar otros emisores
    if (body.isActive) {
      await prisma.tenantEmitter.updateMany({
        where: { tenantId: tenant.id, isActive: true },
        data: { isActive: false },
      });
    }

    const emitter = await prisma.tenantEmitter.create({
      data: {
        tenantId: tenant.id,
        billingConfigId: billingConfig.id,
        rfc: rfcNormalized,
        razonSocial: body.razonSocial.trim(),
        regimenFiscal: body.regimenFiscal,
        domicilioFiscal: body.domicilioFiscal,
        isActive: body.isActive ?? false,
      },
    });

    return NextResponse.json<ApiResponse<EmitterResponse>>(
      {
        ok: true,
        data: toEmitterResponse(emitter),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error creando emisor:', error);
    return NextResponse.json<ApiResponse>(
      { ok: false, error: 'Error al crear el emisor' },
      { status: 500 }
    );
  }
}

