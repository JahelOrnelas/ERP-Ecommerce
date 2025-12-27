import React from 'react';
import { Metadata } from 'next';
import { getProductDetailData } from '@/lib/catalog/getProductDetailData';
import { generateProductStructuredData } from '@/lib/catalog/generateProductStructuredData';
import ProductDetailClient from './ProductDetailClient';
import { notFound } from 'next/navigation';

interface Props {
  params: Promise<{ subdomain: string; productId: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  try {
    const { subdomain, productId } = await params;

    // Obtener datos del producto
    let productData;
    try {
      productData = await getProductDetailData(subdomain, productId);
    } catch (error: any) {
      if (error.message === 'Producto no encontrado' || 
          error.message === 'Catálogo no encontrado' || 
          error.message === 'Catálogo no activo') {
        return {
          title: 'Producto no encontrado',
          description: 'El producto que buscas no existe o no está disponible.'
        };
      }
      throw error;
    }

    const { product, catalog } = productData;
    const companyName = catalog.welcomeTitle || 'Nuestra Empresa';

    // Obtener imagen principal
    const mainImage = product.productImages && product.productImages.length > 0
      ? product.productImages[0].imageUrl
      : product.imageUrl;

    // Construir título y descripción
    const pageTitle = `${product.name} - ${product.sku} - ${companyName}`;
    const description = product.description 
      ? `${product.description.substring(0, 155)}${product.description.length > 155 ? '...' : ''}`
      : `Producto ${product.name} (SKU: ${product.sku}) disponible en ${companyName}. Encuentra la mejor calidad y servicio.`;

    // Construir keywords
    const keywords = [
      product.name,
      product.sku,
      companyName,
      'producto',
      'catálogo en línea'
    ];

    if (product.category) {
      keywords.push(product.category.name);
    }

    if (product.characteristics.brands.length > 0) {
      keywords.push(...product.characteristics.brands.map(b => b.name));
    }

    if (product.characteristics.models.length > 0) {
      keywords.push(...product.characteristics.models.map(m => m.name));
    }

    const productUrl = `/shop/${subdomain}/products/${productId}`;

    return {
      title: pageTitle,
      description,
      keywords: keywords.join(', '),
      authors: [{ name: companyName }],
      creator: companyName,
      publisher: companyName,
      icons: {
        icon: catalog.faviconUrl || '/favicon.ico',
        shortcut: catalog.faviconUrl || '/favicon.ico',
        apple: catalog.faviconUrl || '/favicon.ico',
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
        url: productUrl,
        title: pageTitle,
        description,
        siteName: companyName,
        images: mainImage ? [
          {
            url: mainImage,
            width: 1200,
            height: 630,
            alt: product.name,
          }
        ] : catalog.logoUrl ? [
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
        images: mainImage ? [mainImage] : catalog.logoUrl ? [catalog.logoUrl] : [],
        creator: companyName,
      },
      alternates: {
        canonical: productUrl,
      },
      other: {
        'product:price:amount': product.price ? product.price.toString() : '',
        'product:price:currency': 'MXN',
        'product:availability': product.price ? 'in stock' : 'out of stock',
        'product:condition': 'new',
      },
    };
  } catch (error) {
    console.error('Error generating metadata for product page:', error);
    return {
      title: 'Producto',
      description: 'Detalle del producto'
    };
  }
}

export default async function ProductDetailPage({ params }: Props) {
  const { subdomain, productId } = await params;

  let productData;
  try {
    productData = await getProductDetailData(subdomain, productId);
  } catch (error: any) {
    if (error.message === 'Producto no encontrado' || 
        error.message === 'Catálogo no encontrado' || 
        error.message === 'Catálogo no activo') {
      notFound();
    }
    throw error;
  }

  // Generar structured data
  const structuredData = generateProductStructuredData(productData);

  // Inyectar colores del tenant en el HTML inicial
  const primaryColor = productData.catalog.primaryColor || '#007bff';
  const secondaryColor = productData.catalog.secondaryColor || '#6c757d';

  return (
    <>
      {/* Structured data JSON-LD */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />

      {/* Inyectar colores como CSS variables */}
      <style dangerouslySetInnerHTML={{
        __html: `
          :root {
            --primary-color: ${primaryColor};
            --secondary-color: ${secondaryColor};
          }
        `
      }} />

      {/* Componente Client con toda la interactividad */}
      <ProductDetailClient
        productData={productData}
        subdomain={subdomain}
      />
    </>
  );
}

