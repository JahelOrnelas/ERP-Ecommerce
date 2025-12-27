import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest } from '@/lib/auth/session';

// GET /api/price-lists - Listar listas de precios del tenant
export async function GET(request: NextRequest) {
  try {
    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const isActive = searchParams.get('isActive');

    // Construir filtros
    const where: any = {
      tenantId: tenant.id,
    };

    if (isActive !== null && isActive !== undefined) {
      where.isActive = isActive === 'true';
    }

    const priceLists = await prisma.priceList.findMany({
      where,
      orderBy: [
        { isDefault: 'desc' }, // Lista por defecto primero
        { createdAt: 'asc' }
      ]
    });

    return NextResponse.json({ priceLists });
  } catch (error) {
    console.error('Error al obtener listas de precios:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

// POST /api/price-lists - Crear nueva lista de precios
export async function POST(request: NextRequest) {
  try {
    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const body = await request.json();
    const {
      name,
      isActive = true
    } = body;

    // Validaciones básicas
    if (!name || !name.trim()) {
      return NextResponse.json(
        { error: 'El nombre es requerido' },
        { status: 400 }
      );
    }

    // Verificar que el nombre no esté duplicado en el tenant
    const existingPriceList = await prisma.priceList.findFirst({
      where: {
        tenantId: tenant.id,
        name: name.trim()
      }
    });

    if (existingPriceList) {
      return NextResponse.json(
        { error: 'Ya existe una lista de precios con este nombre' },
        { status: 400 }
      );
    }

    const priceList = await prisma.priceList.create({
      data: {
        tenantId: tenant.id,
        name: name.trim(),
        isActive
      }
    });

    return NextResponse.json({ priceList }, { status: 201 });
  } catch (error) {
    console.error('Error al crear lista de precios:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}
