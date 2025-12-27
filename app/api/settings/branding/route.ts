import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest } from '@/lib/auth/session';
import { setBrandingCookie } from '@/lib/auth/cookies';

const getTenantBrandingDelegate = () => {
  const delegate = (prisma as any).tenantBranding as typeof prisma.tenantBranding | undefined;

  if (!delegate) {
    throw new Error(
      'El cliente de Prisma no reconoce el modelo TenantBranding. Ejecuta `npx prisma generate` y reinicia el servidor.'
    );
  }

  return delegate;
};

const ensureTenantBranding = async (tenantId: string) => {
  const tenantBranding = getTenantBrandingDelegate();

  const existing = await tenantBranding.findUnique({
    where: { tenantId }
  });

  if (existing) {
    return existing;
  }

  // Crear con valores por defecto
  return tenantBranding.create({
    data: {
      tenantId,
      primaryColor: '#0ea5e9',
      secondaryColor: '#64748b'
    }
  });
};

export async function GET(request: NextRequest) {
  try {
    const tenant = await getTenantFromRequest(request);

    if (!tenant) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    }

    const branding = await ensureTenantBranding(tenant.id);

    // Actualizar cookie con los datos del branding
    await setBrandingCookie(JSON.stringify(branding));

    return NextResponse.json({ branding });
  } catch (error) {
    console.error('Error obteniendo branding:', error);
    return NextResponse.json({ error: 'Error al obtener el branding' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const tenant = await getTenantFromRequest(request);

    if (!tenant) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    }

    const payload = await request.json();

    // Validar colores si se proporcionan
    if (payload.primaryColor && !/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(payload.primaryColor)) {
      return NextResponse.json(
        { error: 'Color principal inválido. Debe ser un color HEX válido.' },
        { status: 400 }
      );
    }

    if (payload.secondaryColor && !/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(payload.secondaryColor)) {
      return NextResponse.json(
        { error: 'Color secundario inválido. Debe ser un color HEX válido.' },
        { status: 400 }
      );
    }

    const tenantBranding = getTenantBrandingDelegate();

    const branding = await tenantBranding.upsert({
      where: { tenantId: tenant.id },
      create: {
        tenantId: tenant.id,
        pageTitle: payload?.pageTitle ?? null,
        faviconUrl: payload?.faviconUrl ?? null,
        logoUrl: payload?.logoUrl ?? null,
        primaryColor: payload?.primaryColor ?? '#0ea5e9',
        secondaryColor: payload?.secondaryColor ?? '#64748b'
      },
      update: {
        ...(payload?.pageTitle !== undefined && { pageTitle: payload.pageTitle }),
        ...(payload?.faviconUrl !== undefined && { faviconUrl: payload.faviconUrl }),
        ...(payload?.logoUrl !== undefined && { logoUrl: payload.logoUrl }),
        ...(payload?.primaryColor !== undefined && { primaryColor: payload.primaryColor }),
        ...(payload?.secondaryColor !== undefined && { secondaryColor: payload.secondaryColor })
      }
    });

    // Actualizar cookie con los nuevos datos
    await setBrandingCookie(JSON.stringify(branding));

    return NextResponse.json({ success: true, branding });
  } catch (error) {
    console.error('Error guardando branding:', error);
    return NextResponse.json({ error: 'Error al guardar el branding' }, { status: 500 });
  }
}

