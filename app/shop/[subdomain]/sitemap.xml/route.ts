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
      where: { subdomain: subdomain.toLowerCase() },
      include: {
        tenant: true
      }
    });

    if (!catalog || !catalog.isActive) {
      return new NextResponse('Catálogo no encontrado', { status: 404 });
    }

    // Obtener productos del catálogo
    const products = await prisma.product.findMany({
      where: {
        tenantId: catalog.tenantId,
        isActive: true,
        includeOnline: true,
        deletedAt: null
      },
      select: {
        id: true,
        name: true,
        sku: true,
        updatedAt: true
      },
      orderBy: {
        updatedAt: 'desc'
      }
    });

    // Obtener categorías del catálogo
    const categories = await prisma.category.findMany({
      where: {
        tenantId: catalog.tenantId,
        hasChildren: false // Solo categorías hoja
      },
      select: {
        id: true,
        name: true,
        slug: true,
        updatedAt: true
      },
      orderBy: {
        updatedAt: 'desc'
      }
    });

    const baseUrl = req.nextUrl.origin;
    const catalogUrl = `${baseUrl}/shop/${subdomain}`;
    const lastmod = new Date().toISOString();

    // Generar URLs del sitemap
    const urls = [
      // Página principal del catálogo
      {
        loc: catalogUrl,
        lastmod,
        changefreq: 'daily',
        priority: '1.0'
      }
    ];

    // Agregar página de productos
    urls.push({
      loc: `${catalogUrl}/products`,
      lastmod,
      changefreq: 'daily',
      priority: '0.9'
    });

    // Agregar URLs de categorías
    categories.forEach(category => {
      urls.push({
        loc: `${catalogUrl}/products?categoryId=${category.id}`,
        lastmod: category.updatedAt.toISOString(),
        changefreq: 'weekly',
        priority: '0.8'
      });
    });

    // Agregar URLs de productos individuales
    products.forEach(product => {
      urls.push({
        loc: `${catalogUrl}/products/${product.id}`,
        lastmod: product.updatedAt.toISOString(),
        changefreq: 'weekly',
        priority: '0.7'
      });
    });

    // Generar XML del sitemap
    const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(url => `  <url>
    <loc>${url.loc}</loc>
    <lastmod>${url.lastmod}</lastmod>
    <changefreq>${url.changefreq}</changefreq>
    <priority>${url.priority}</priority>
  </url>`).join('\n')}
</urlset>`;

    return new NextResponse(sitemap, {
      headers: {
        'Content-Type': 'application/xml',
        'Cache-Control': 'public, max-age=3600' // Cache por 1 hora
      }
    });

  } catch (error) {
    console.error('Error generando sitemap:', error);
    return new NextResponse('Error interno del servidor', { status: 500 });
  }
}
