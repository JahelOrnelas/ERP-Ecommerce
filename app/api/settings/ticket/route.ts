import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest } from '@/lib/auth/session';

const PAPER_SIZE_LINE_WIDTH: Record<string, number> = {
  ThermalReceipt58: 32,
  ThermalReceipt80: 42
};

const getTicketConfigurationDelegate = () => {
  const delegate = (prisma as any).ticketConfiguration as typeof prisma.ticketConfiguration | undefined;

  if (!delegate) {
    throw new Error(
      'El cliente de Prisma no reconoce el modelo TicketConfiguration. Ejecuta `npx prisma generate` y reinicia el servidor.'
    );
  }

  return delegate;
};

const ensureTicketConfiguration = async (tenantId: string, defaults?: Partial<{
  paperSize: string;
  businessName: string | null;
}>) => {
  const ticketConfiguration = getTicketConfigurationDelegate();

  const existing = await ticketConfiguration.findUnique({
    where: { tenantId }
  });

  if (existing) {
    return existing;
  }

  const paperSize = defaults?.paperSize && PAPER_SIZE_LINE_WIDTH[defaults.paperSize]
    ? defaults.paperSize
    : 'ThermalReceipt58';

  return ticketConfiguration.create({
    data: {
      tenantId,
      paperSize,
      lineWidth: PAPER_SIZE_LINE_WIDTH[paperSize],
      businessName: defaults?.businessName ?? null
    }
  });
};

export async function GET(request: NextRequest) {
  try {
    const tenant = await getTenantFromRequest(request);

    if (!tenant) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    }

    const config = await ensureTicketConfiguration(tenant.id, {
      businessName: tenant.name ?? null
    });

    return NextResponse.json({ configuration: config });
  } catch (error) {
    console.error('Error obteniendo configuración de ticket:', error);
    return NextResponse.json({ error: 'Error al obtener la configuración de ticket' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const tenant = await getTenantFromRequest(request);

    if (!tenant) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    }

    const payload = await request.json();
    const paperSize: string = payload?.paperSize ?? 'ThermalReceipt58';

    if (!PAPER_SIZE_LINE_WIDTH[paperSize]) {
      return NextResponse.json(
        { error: 'Tamaño de papel no soportado. Usa ThermalReceipt58 o ThermalReceipt80.' },
        { status: 400 }
      );
    }

    const lineWidth = PAPER_SIZE_LINE_WIDTH[paperSize];

    const ticketConfiguration = getTicketConfigurationDelegate();

    const configuration = await ticketConfiguration.upsert({
      where: { tenantId: tenant.id },
      create: {
        tenantId: tenant.id,
        paperSize,
        lineWidth,
        logoUrl: payload?.logoUrl ?? null,
        businessName: payload?.businessName ?? null,
        businessAddress: payload?.businessAddress ?? null,
        businessPhone: payload?.businessPhone ?? null,
        businessEmail: payload?.businessEmail ?? null,
        footerMessage: payload?.footerMessage ?? null
      },
      update: {
        paperSize,
        lineWidth,
        logoUrl: payload?.logoUrl ?? null,
        businessName: payload?.businessName ?? null,
        businessAddress: payload?.businessAddress ?? null,
        businessPhone: payload?.businessPhone ?? null,
        businessEmail: payload?.businessEmail ?? null,
        footerMessage: payload?.footerMessage ?? null
      }
    });

    return NextResponse.json({ success: true, configuration });
  } catch (error) {
    console.error('Error guardando configuración de ticket:', error);
    return NextResponse.json({ error: 'Error al guardar la configuración de ticket' }, { status: 500 });
  }
}

