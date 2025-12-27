import { Metadata } from 'next';
import { prisma } from '@/lib/prisma';
import { CartProvider } from '@/contexts/CartContext';
import { CustomerAuthProvider } from '@/contexts/CustomerAuthContext';
import { Inter } from 'next/font/google';

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
});

interface Props {
  params: Promise<{ subdomain: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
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
      return {
        title: 'Catálogo no encontrado',
        description: 'El catálogo que buscas no existe o no está disponible.'
      };
    }

    const companyName = catalog.welcomeTitle || catalog.tenant.name || 'Nuestra Empresa';
    const description = catalog.welcomeMessage || `Explora nuestro catálogo de productos ${companyName}. Encuentra lo que necesitas con la mejor calidad y servicio.`;
    const pageTitle = (catalog as any).pageTitle || `${companyName} - Catálogo en Línea`;

    // Generar keywords automáticamente
    const keywords = [
      companyName,
      'catálogo en línea',
      'productos',
      'tienda online',
      'comprar'
    ];

    // Agregar información de ubicación si existe
    if (catalog.contactAddress) {
      const addressParts = catalog.contactAddress.split(',').map(part => part.trim());
      addressParts.forEach(part => {
        if (part.length > 2) keywords.push(part);
      });
    }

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
        url: `/shop/${subdomain}`,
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
        canonical: `/shop/${subdomain}`,
      },
      other: {
        'contact:phone_number': catalog.contactPhone || '',
        'contact:email': catalog.contactEmail || '',
        'contact:street_address': catalog.contactAddress || '',
      },
    };
  } catch (error) {
    console.error('Error generating metadata:', error);
    return {
      title: 'Catálogo en Línea',
      description: 'Explora nuestro catálogo de productos en línea.'
    };
  }
}

export default function CatalogLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={inter.variable} data-theme="light">
      <CustomerAuthProvider>
        <CartProvider>
          {children}
        </CartProvider>
      </CustomerAuthProvider>
    </div>
  );
}
