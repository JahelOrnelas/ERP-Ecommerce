import React from 'react';
import { headers } from 'next/headers';
import { getCatalogData } from '@/lib/catalog/getCatalogData';
import { generateCatalogStructuredData } from '@/lib/catalog/generateStructuredData';
import CatalogClient from './CatalogClient';
import styles from './page.module.css';
import { notFound } from 'next/navigation';

interface Props {
  params: Promise<{ subdomain: string }>;
}

export default async function CatalogPage({ params }: Props) {
  const { subdomain } = await params;

  let catalogData;
  try {
    catalogData = await getCatalogData(subdomain);
  } catch (error: any) {
    if (error.message === 'Catálogo no encontrado' || error.message === 'Catálogo no activo') {
      notFound();
    }
    throw error;
  }

  // Generar structured data con URL base
  const headersList = await headers();
  const host = headersList.get('host') || '';
  const protocol = headersList.get('x-forwarded-proto') || 'https';
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || `${protocol}://${host}`;
  const fullUrl = `${baseUrl}/shop/${subdomain}`;
  const structuredData = generateCatalogStructuredData(catalogData, fullUrl);

  // Inyectar colores del tenant en el HTML inicial
  const primaryColor = catalogData.catalog.primaryColor || '#007bff';
  const secondaryColor = catalogData.catalog.secondaryColor || '#6c757d';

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
      <CatalogClient
        initialData={catalogData}
        subdomain={subdomain}
      />
    </>
  );
}
