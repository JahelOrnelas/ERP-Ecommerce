import { Metadata } from 'next';
import { prisma } from '@/lib/prisma';
import { CartProvider } from '@/contexts/CartContext';

interface Props {
  params: Promise<{ subdomain: string }>;
  // searchParams no está disponible en layouts en Next.js 15
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  try {
    const { subdomain } = await params;

    // En layouts, searchParams no está disponible, así que usamos valores por defecto
    // La página puede generar su propio metadata más específico si es necesario
    const search: { [key: string]: string | string[] | undefined } = {};

    // Obtener parámetros de búsqueda y filtros
    const searchTerm = search.search as string;
    const categoryId = search.categoryId as string;
    const yearId = search.yearId as string;
    const brandId = search.brandId as string;
    const modelId = search.modelId as string;
    const minPrice = search.minPrice as string;
    const maxPrice = search.maxPrice as string;

    // Buscar el catálogo por subdominio
    const catalog = await prisma.onlineCatalog.findUnique({
      where: { subdomain: subdomain.toLowerCase() },
      include: {
        tenant: true
      }
    });

    if (!catalog || !catalog.isActive) {
      return {
        title: 'Catálogo no encontrado',
        description: 'El catálogo que buscas no existe o no está disponible.'
      };
    }

    const companyName = catalog.welcomeTitle || catalog.tenant.name || 'Nuestra Empresa';

    // Construir título dinámico basado en filtros
    let pageTitle = `${companyName} - Catálogo de Productos`;
    let description = `Explora nuestro catálogo completo de productos ${companyName}. Encuentra lo que necesitas con la mejor calidad y servicio.`;
    let keywords = [companyName, 'catálogo', 'productos', 'tienda online', 'comprar'];

    // Agregar información específica de búsqueda
    if (searchTerm) {
      pageTitle = `Buscando "${searchTerm}" - ${companyName}`;
      description = `Resultados de búsqueda para "${searchTerm}" en ${companyName}. Encuentra los mejores productos que buscas.`;
      keywords.push(searchTerm, 'búsqueda', 'resultados');
    }

    // Obtener información de categoría si está filtrada
    let categoryName = '';
    if (categoryId) {
      const category = await prisma.category.findUnique({
        where: { id: categoryId },
        select: { name: true }
      });
      if (category) {
        categoryName = category.name;
        pageTitle = `${categoryName} - ${companyName}`;
        description = `Productos de ${categoryName} en ${companyName}. Encuentra la mejor selección de ${categoryName.toLowerCase()}.`;
        keywords.push(categoryName, categoryName.toLowerCase());
      }
    }

    // Obtener información de características si están filtradas
    let characteristicsInfo = '';
    if (yearId || brandId || modelId) {
      const characteristics = [];

      if (yearId) {
        const year = await prisma.year.findUnique({
          where: { id: yearId },
          select: { value: true }
        });
        if (year) characteristics.push(year.value);
      }

      if (brandId) {
        const brand = await prisma.brand.findUnique({
          where: { id: brandId },
          select: { name: true }
        });
        if (brand) characteristics.push(brand.name);
      }

      if (modelId) {
        const model = await prisma.model.findUnique({
          where: { id: modelId },
          select: { name: true }
        });
        if (model) characteristics.push(model.name);
      }

      if (characteristics.length > 0) {
        characteristicsInfo = ` - ${characteristics.join(' ')}`;
        pageTitle = `${characteristics.join(' ')} - ${companyName}`;
        description = `Productos ${characteristics.join(' ')} en ${companyName}. Encuentra la mejor selección.`;
        keywords.push(...characteristics);
      }
    }

    // Agregar información de precio si está filtrado
    if (minPrice || maxPrice) {
      const priceInfo = [];
      if (minPrice) priceInfo.push(`desde $${minPrice}`);
      if (maxPrice) priceInfo.push(`hasta $${maxPrice}`);

      if (priceInfo.length > 0) {
        pageTitle += ` ${priceInfo.join(' ')}`;
        description += ` Precios ${priceInfo.join(' ')}.`;
        keywords.push('precios', 'oferta', 'descuento');
      }
    }

    // Agregar información de ubicación si existe
    if (catalog.contactAddress) {
      const addressParts = catalog.contactAddress.split(',').map(part => part.trim());
      addressParts.forEach(part => {
        if (part.length > 2) keywords.push(part);
      });
    }

    // Construir URL canónica
    const searchParams = new URLSearchParams();
    if (searchTerm) searchParams.set('search', searchTerm);
    if (categoryId) searchParams.set('categoryId', categoryId);
    if (yearId) searchParams.set('yearId', yearId);
    if (brandId) searchParams.set('brandId', brandId);
    if (modelId) searchParams.set('modelId', modelId);
    if (minPrice) searchParams.set('minPrice', minPrice);
    if (maxPrice) searchParams.set('maxPrice', maxPrice);

    const canonicalUrl = `/shop/${subdomain}/products${searchParams.toString() ? `?${searchParams.toString()}` : ''}`;

    return {
      title: pageTitle,
      description,
      keywords: keywords.join(', '),
      authors: [{ name: companyName }],
      creator: companyName,
      publisher: companyName,
      icons: {
        icon: (catalog as any).faviconUrl || '/favicon.ico',
        shortcut: (catalog as any).faviconUrl || '/favicon.ico',
        apple: (catalog as any).faviconUrl || '/favicon.ico',
      },
      robots: {
        index: true,
        follow: true,
        googleBot: {
          index: true,
          follow: true,
          'max-video-preview': -1,
          'max-image-preview': 'large',
          'max-snippet': -1,
        },
      },
      openGraph: {
        type: 'website',
        locale: 'es_MX',
        url: canonicalUrl,
        title: pageTitle,
        description,
        siteName: companyName,
        images: catalog.logoUrl ? [
          {
            url: catalog.logoUrl,
            width: 1200,
            height: 630,
            alt: `Logo de ${companyName}`,
          }
        ] : [],
      },
      twitter: {
        card: 'summary_large_image',
        title: pageTitle,
        description,
        images: catalog.logoUrl ? [catalog.logoUrl] : [],
        creator: companyName,
      },
      alternates: {
        canonical: canonicalUrl,
      },
      other: {
        'contact:phone_number': catalog.contactPhone || '',
        'contact:email': catalog.contactEmail || '',
        'contact:street_address': catalog.contactAddress || '',
      },
    };
  } catch (error) {
    console.error('Error generating metadata for products page:', error);
    return {
      title: 'Catálogo de Productos',
      description: 'Explora nuestro catálogo completo de productos en línea.'
    };
  }
}

export default function ProductsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // No necesitamos otro CartProvider aquí porque ya existe en el layout padre
  return <>{children}</>;
}
