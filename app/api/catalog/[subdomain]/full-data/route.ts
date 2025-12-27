import { NextRequest, NextResponse } from 'next/server';
import { getCatalogData } from '@/lib/catalog/getCatalogData';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ subdomain: string }> }
) {
  try {
    const { subdomain } = await params;

    if (!subdomain) {
      return NextResponse.json(
        { error: 'Subdomain is required' },
        { status: 400 }
      );
    }

    const catalogData = await getCatalogData(subdomain);

    return NextResponse.json(catalogData);
  } catch (error: any) {
    console.error('Error fetching catalog data:', error);
    
    if (error.message === 'Catálogo no encontrado' || error.message === 'Catálogo no activo') {
      return NextResponse.json(
        { error: error.message },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { error: 'Error al cargar los datos del catálogo' },
      { status: 500 }
    );
  }
}

