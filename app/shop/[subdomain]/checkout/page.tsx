import React from 'react';
import { getCatalogConfig } from '@/lib/catalog/getCatalogConfig';
import CheckoutClient from './CheckoutClient';
import { notFound } from 'next/navigation';

interface Props {
  params: Promise<{ subdomain: string }>;
}

export default async function CheckoutPage({ params }: Props) {
  const { subdomain } = await params;

  let catalogConfig;
  try {
    catalogConfig = await getCatalogConfig(subdomain);
  } catch (error: any) {
    if (error.message === 'Catálogo no encontrado' || error.message === 'Catálogo no activo') {
      notFound();
    }
    throw error;
  }

  // Inyectar colores del tenant en el HTML inicial
  const primaryColor = catalogConfig.primaryColor || '#007bff';
  const secondaryColor = catalogConfig.secondaryColor || '#6c757d';

  return (
    <>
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
      <CheckoutClient
        subdomain={subdomain}
        catalogConfig={catalogConfig}
      />
    </>
  );
}
