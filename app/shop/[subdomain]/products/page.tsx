import React from 'react';
import { getProductsPageData } from '@/lib/catalog/getProductsPageData';
import { generateProductsStructuredData } from '@/lib/catalog/generateStructuredData';
import ProductsClient from './ProductsClient';
import { notFound } from 'next/navigation';

interface Props {
  params: Promise<{ subdomain: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function ProductsPage({ params, searchParams }: Props) {
  const { subdomain } = await params;
  const search = await searchParams;

  let initialData;
  try {
    initialData = await getProductsPageData(subdomain, search);
  } catch (error: any) {
    if (error.message === 'Catálogo no encontrado o no activo') {
      notFound();
    }
    throw error;
  }

  // Generar structured data
  const searchTerm = typeof search.search === 'string' ? search.search : undefined;
  const categoryName = searchTerm 
    ? undefined 
    : typeof search.categoryId === 'string'
    ? initialData.categories.find(cat => {
        const findInTree = (nodes: typeof initialData.categories): typeof nodes[0] | undefined => {
          for (const node of nodes) {
            if (node.id === search.categoryId) return node;
            if (node.children.length > 0) {
              const found = findInTree(node.children);
              if (found) return found;
            }
          }
          return undefined;
        };
        return findInTree(initialData.categories);
      })?.name
    : undefined;

  const structuredData = generateProductsStructuredData(
    initialData.catalog,
    initialData.products,
    searchTerm,
    categoryName,
    subdomain
  );

  // Inyectar colores del tenant en el HTML inicial
  const primaryColor = initialData.catalog.primaryColor || '#007bff';
  const secondaryColor = initialData.catalog.secondaryColor || '#6c757d';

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
      <ProductsClient
        initialData={initialData}
        subdomain={subdomain}
        searchParams={search}
      />
    </>
  );
}
