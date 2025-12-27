import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionFromRequest, getTenantFromRequest } from '@/lib/auth/session';

// GET /api/shipping/boxes - Listar cajas del tenant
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

    // Obtener configuración de envíos del tenant
    const shippingConfig = await prisma.shippingConfig.findUnique({
      where: { tenantId: tenant.id },
    });

    if (!shippingConfig) {
      return NextResponse.json({ success: true, boxes: [] });
    }

    // Obtener cajas
    const boxes = await prisma.shippingBox.findMany({
      where: { shippingConfigId: shippingConfig.id },
      orderBy: { createdAt: 'asc' },
    });

    return NextResponse.json({
      success: true,
      boxes,
    });
  } catch (error) {
    console.error('Error al obtener cajas de envío:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

// POST /api/shipping/boxes - Crear nueva caja
export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const body = await request.json();
    const { name, weight, length, height, width, isActive } = body;

    // Validaciones
    if (!name || !name.trim()) {
      return NextResponse.json(
        { error: 'El nombre de la caja es requerido' },
        { status: 400 }
      );
    }

    if (!weight || weight <= 0) {
      return NextResponse.json(
        { error: 'El peso máximo debe ser mayor a 0' },
        { status: 400 }
      );
    }

    if (!length || length <= 0 || !height || height <= 0 || !width || width <= 0) {
      return NextResponse.json(
        { error: 'Las dimensiones deben ser mayores a 0' },
        { status: 400 }
      );
    }

    // Obtener o crear configuración de envíos
    let shippingConfig = await prisma.shippingConfig.findUnique({
      where: { tenantId: tenant.id },
    });

    if (!shippingConfig) {
      shippingConfig = await prisma.shippingConfig.create({
        data: {
          tenantId: tenant.id,
          isEnabled: false,
        },
      });
    }

    // Crear la caja
    const box = await prisma.shippingBox.create({
      data: {
        shippingConfigId: shippingConfig.id,
        name: name.trim(),
        weight: parseFloat(weight),
        length: parseFloat(length),
        height: parseFloat(height),
        width: parseFloat(width),
        isActive: isActive !== undefined ? isActive : true,
      },
    });

    return NextResponse.json({
      success: true,
      box,
    });
  } catch (error) {
    console.error('Error al crear caja de envío:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

