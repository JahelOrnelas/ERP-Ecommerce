import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(req: NextRequest) {
  try {
    const { subdomain } = await req.json();

    if (!subdomain) {
      return NextResponse.json(
        { error: 'El subdominio es requerido' },
        { status: 400 }
      );
    }

    // Validar formato del subdominio (solo letras, números y guiones)
    const subdomainRegex = /^[a-z0-9][a-z0-9-]*[a-z0-9]$/;
    if (!subdomainRegex.test(subdomain)) {
      return NextResponse.json(
        {
          available: false,
          error: 'El subdominio solo puede contener letras minúsculas, números y guiones'
        },
        { status: 400 }
      );
    }

    // Verificar longitud
    if (subdomain.length < 3 || subdomain.length > 63) {
      return NextResponse.json(
        {
          available: false,
          error: 'El subdominio debe tener entre 3 y 63 caracteres'
        },
        { status: 400 }
      );
    }

    // Verificar si el subdominio ya existe
    const existingCatalog = await prisma.onlineCatalog.findUnique({
      where: { subdomain: subdomain.toLowerCase() }
    });

    return NextResponse.json({
      available: !existingCatalog,
      subdomain: subdomain.toLowerCase()
    });
  } catch (error) {
    console.error('Error verificando subdominio:', error);
    return NextResponse.json(
      { error: 'Error al verificar el subdominio' },
      { status: 500 }
    );
  }
}


