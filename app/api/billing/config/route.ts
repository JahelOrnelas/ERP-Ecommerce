import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest } from '@/lib/auth/session';
import { encrypt, decrypt, isEncrypted, maskSensitiveData } from '@/lib/billing/encryption';
import type { BillingConfigResponse, BillingConfigRequest, ApiResponse } from '@/lib/billing/types';

/**
 * GET /api/billing/config
 * Obtener configuración de facturación del tenant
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

    // Buscar o crear configuración por defecto
    let config = await prisma.tenantBillingConfig.findUnique({
      where: { tenantId: tenant.id },
    });

    if (!config) {
      config = await prisma.tenantBillingConfig.create({
        data: {
          tenantId: tenant.id,
          isEnabled: false,
          pacProvider: 'facturaloplus',
        },
      });
    }

    const response: BillingConfigResponse = {
      id: config.id,
      isEnabled: config.isEnabled,
      pacProvider: config.pacProvider,
      hasPacApiKey: !!config.pacApiKey,
      createdAt: config.createdAt,
      updatedAt: config.updatedAt,
    };

    return NextResponse.json<ApiResponse<BillingConfigResponse>>({
      ok: true,
      data: response,
    });
  } catch (error) {
    console.error('Error obteniendo configuración de billing:', error);
    return NextResponse.json<ApiResponse>(
      { ok: false, error: 'Error al obtener la configuración de facturación' },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/billing/config
 * Actualizar configuración de facturación del tenant
 */
export async function PUT(request: NextRequest) {
  try {
    const tenant = await getTenantFromRequest(request);

    if (!tenant) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'No autenticado' },
        { status: 401 }
      );
    }

    const body: BillingConfigRequest = await request.json();

    // Validar pacProvider si se proporciona
    const validProviders = ['facturaloplus'];
    if (body.pacProvider && !validProviders.includes(body.pacProvider)) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: `Proveedor PAC no válido. Opciones: ${validProviders.join(', ')}` },
        { status: 400 }
      );
    }

    // Preparar datos para actualizar
    const updateData: {
      isEnabled?: boolean;
      pacProvider?: string;
      pacApiKey?: string | null;
    } = {};

    if (body.isEnabled !== undefined) {
      updateData.isEnabled = body.isEnabled;
    }

    if (body.pacProvider !== undefined) {
      updateData.pacProvider = body.pacProvider;
    }

    if (body.pacApiKey !== undefined) {
      // Si se envía string vacío, eliminar la API key
      if (body.pacApiKey === '' || body.pacApiKey === null) {
        updateData.pacApiKey = null;
      } else {
        // Encriptar la API key antes de guardarla
        updateData.pacApiKey = encrypt(body.pacApiKey);
      }
    }

    const config = await prisma.tenantBillingConfig.upsert({
      where: { tenantId: tenant.id },
      create: {
        tenantId: tenant.id,
        isEnabled: body.isEnabled ?? false,
        pacProvider: body.pacProvider ?? 'facturaloplus',
        pacApiKey: body.pacApiKey ? encrypt(body.pacApiKey) : null,
      },
      update: updateData,
    });

    const response: BillingConfigResponse = {
      id: config.id,
      isEnabled: config.isEnabled,
      pacProvider: config.pacProvider,
      hasPacApiKey: !!config.pacApiKey,
      createdAt: config.createdAt,
      updatedAt: config.updatedAt,
    };

    return NextResponse.json<ApiResponse<BillingConfigResponse>>({
      ok: true,
      data: response,
    });
  } catch (error) {
    console.error('Error actualizando configuración de billing:', error);
    return NextResponse.json<ApiResponse>(
      { ok: false, error: 'Error al actualizar la configuración de facturación' },
      { status: 500 }
    );
  }
}

