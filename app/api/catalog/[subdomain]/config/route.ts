import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

// GET - Obtener configuración básica del catálogo por subdominio (público)
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ subdomain: string }> }
) {
  try {
    const { subdomain } = await params;

    // Buscar el catálogo por subdominio
    const catalog = await prisma.onlineCatalog.findUnique({
      where: { subdomain: subdomain.toLowerCase() },
      select: {
        id: true,
        subdomain: true,
        isActive: true,
        primaryColor: true,
        secondaryColor: true,
        logoUrl: true,
        welcomeTitle: true,
        welcomeMessage: true,
      }
    });

    if (!catalog) {
      return NextResponse.json(
        { error: 'Catálogo no encontrado' },
        { status: 404 }
      );
    }

    if (!catalog.isActive) {
      return NextResponse.json(
        { error: 'Catálogo no activo' },
        { status: 403 }
      );
    }

    return NextResponse.json({
      ok: true,
      catalog: {
        logoUrl: catalog.logoUrl,
        welcomeTitle: catalog.welcomeTitle,
        welcomeMessage: catalog.welcomeMessage,
        primaryColor: catalog.primaryColor || '#007bff',
        secondaryColor: catalog.secondaryColor || '#6c757d',
      }
    });
  } catch (error) {
    console.error('Error en GET /api/catalog/[subdomain]/config:', error);
    return NextResponse.json(
      { error: 'Error al obtener la configuración del catálogo' },
      { status: 500 }
    );
  }
}
