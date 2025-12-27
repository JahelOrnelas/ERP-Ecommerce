import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ subdomain: string }> }
) {
  try {
    const { subdomain } = await params;

    // Buscar el catálogo por subdominio
    const catalog = await prisma.onlineCatalog.findUnique({
      where: { subdomain: subdomain.toLowerCase() }
    });

    if (!catalog || !catalog.isActive) {
      return new NextResponse('Catálogo no encontrado', { status: 404 });
    }

    const baseUrl = req.nextUrl.origin;
    const catalogUrl = `${baseUrl}/shop/${subdomain}`;

    // Generar robots.txt
    const robotsTxt = `User-agent: *
Allow: /

# Sitemap
Sitemap: ${catalogUrl}/sitemap.xml

# Disallow admin areas (if any)
Disallow: /admin/
Disallow: /api/
Disallow: /_next/

# Allow all product and category pages
Allow: /shop/${subdomain}/
Allow: /shop/${subdomain}?*
`;

    return new NextResponse(robotsTxt, {
      headers: {
        'Content-Type': 'text/plain',
        'Cache-Control': 'public, max-age=86400' // Cache por 24 horas
      }
    });

  } catch (error) {
    console.error('Error generando robots.txt:', error);
    return new NextResponse('Error interno del servidor', { status: 500 });
  }
}
