import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionFromRequest, getTenantFromRequest } from '@/lib/auth/session';
import { createEnvioClickClient } from '@/lib/envioclick/client';

// GET /api/shipping/config - Obtener configuración de envíos del tenant
export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    // Verificar que el tenant tiene catálogo en línea
    const catalog = await prisma.onlineCatalog.findUnique({
      where: { tenantId: tenant.id },
    });

    if (!catalog) {
      return NextResponse.json(
        { error: 'El catálogo en línea no está activado' },
        { status: 404 }
      );
    }

    // Obtener configuración de envíos
    const shippingConfig = await prisma.shippingConfig.findUnique({
      where: { tenantId: tenant.id },
      include: {
        boxes: {
          where: { isActive: true },
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!shippingConfig) {
      return NextResponse.json(
        { error: 'No se encontró configuración de envíos' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      config: shippingConfig,
    });
  } catch (error) {
    console.error('Error al obtener configuración de envíos:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

// PUT /api/shipping/config - Actualizar configuración de envíos
export async function PUT(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    // Verificar que el tenant tiene catálogo en línea
    const catalog = await prisma.onlineCatalog.findUnique({
      where: { tenantId: tenant.id },
    });

    if (!catalog) {
      return NextResponse.json(
        { error: 'El catálogo en línea no está activado' },
        { status: 400 }
      );
    }

    const body = await request.json();
    const {
      isEnabled,
      pickupCompany,
      pickupRfc,
      pickupFirstName,
      pickupLastName,
      pickupEmail,
      pickupPhone,
      pickupStreet,
      pickupNumber,
      pickupIntNumber,
      pickupSuburb,
      pickupCity,
      pickupState,
      pickupZipCode,
      pickupReferences,
      pickupCrossStreet,
      pickupAvailableDays,
    } = body;

    // Verificar condiciones para activar envíos automáticamente
    const hasCompleteAddress = pickupStreet && pickupNumber && pickupZipCode && pickupSuburb && pickupEmail && pickupPhone;
    
    // Contar cajas activas
    const boxCount = await prisma.shippingBox.count({
      where: {
        shippingConfig: {
          tenantId: tenant.id,
        },
        isActive: true,
      },
    });

    // Activar automáticamente si se cumplen las condiciones
    let shouldEnable = false;
    if (hasCompleteAddress && boxCount >= 3) {
      // Verificar que la API key esté configurada
      if (!process.env.ENVIOCLICK_API_KEY) {
        return NextResponse.json(
          { error: 'La API Key de EnvioClick no está configurada en el servidor' },
          { status: 500 }
        );
      }

      // Validar dirección con EnvioClick
      try {
        const client = createEnvioClickClient(false);
        const isValid = await client.validateAddress(
          pickupStreet,
          pickupNumber,
          pickupZipCode,
          pickupSuburb
        );

        if (isValid) {
          shouldEnable = true;
        } else {
          return NextResponse.json(
            { error: 'La dirección de recolección no es válida según EnvioClick' },
            { status: 400 }
          );
        }
      } catch (error) {
        console.error('Error al validar dirección con EnvioClick:', error);
        return NextResponse.json(
          {
            error: 'No se pudo validar la dirección con EnvioClick. Verifica la configuración del servidor.',
          },
          { status: 400 }
        );
      }
    }

    // Actualizar o crear configuración
    // Si isEnabled viene explícitamente, usarlo; si no, usar shouldEnable (activación automática)
    const finalIsEnabled = isEnabled !== undefined ? isEnabled : shouldEnable;

    const shippingConfig = await prisma.shippingConfig.upsert({
      where: { tenantId: tenant.id },
      create: {
        tenantId: tenant.id,
        isEnabled: finalIsEnabled,
        pickupCompany,
        pickupRfc,
        pickupFirstName,
        pickupLastName,
        pickupEmail,
        pickupPhone,
        pickupStreet,
        pickupNumber,
        pickupIntNumber,
        pickupSuburb,
        pickupCity,
        pickupState,
        pickupZipCode,
        pickupReferences,
        pickupCrossStreet,
        pickupAvailableDays: pickupAvailableDays || [1, 2, 3, 4, 5],
      },
      update: {
        isEnabled: finalIsEnabled,
        pickupCompany,
        pickupRfc,
        pickupFirstName,
        pickupLastName,
        pickupEmail,
        pickupPhone,
        pickupStreet,
        pickupNumber,
        pickupIntNumber,
        pickupSuburb,
        pickupCity,
        pickupState,
        pickupZipCode,
        pickupReferences,
        pickupCrossStreet,
        pickupAvailableDays: pickupAvailableDays !== undefined ? pickupAvailableDays : undefined,
      },
    });

    return NextResponse.json({
      success: true,
      config: shippingConfig,
    });
  } catch (error) {
    console.error('Error al actualizar configuración de envíos:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

