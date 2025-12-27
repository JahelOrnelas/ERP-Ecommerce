import { CatalogData, CatalogConfig, Product } from './getCatalogData';

export interface StructuredData {
  '@context': string;
  '@graph': Array<any>;
}

export function generateCatalogStructuredData(
  catalogData: CatalogData,
  baseUrl?: string
): StructuredData {
  const { catalog, featuredProducts } = catalogData;
  const companyName = catalog.welcomeTitle || 'Nuestra Empresa';
  const description = catalog.welcomeMessage || `Catálogo en línea de ${companyName}`;
  const url = baseUrl || '';

  // Structured data para la organización
  const organizationData: any = {
    "@context": "https://schema.org",
    "@type": "Organization",
    "name": companyName,
    "url": url,
    "description": description,
    "logo": catalog.logoUrl || undefined,
  };

  if (catalog.contactPhone) {
    organizationData.contactPoint = {
      "@type": "ContactPoint",
      "telephone": catalog.contactPhone,
      "contactType": "customer service"
    };
  }

  if (catalog.contactAddress) {
    organizationData.address = {
      "@type": "PostalAddress",
      "streetAddress": catalog.contactAddress
    };
  }

  const sameAs: string[] = [];
  if (catalog.socialFacebook) sameAs.push(catalog.socialFacebook);
  if (catalog.socialInstagram) sameAs.push(catalog.socialInstagram);
  if (catalog.socialWhatsapp) {
    sameAs.push(`https://wa.me/${catalog.socialWhatsapp.replace(/\D/g, '')}`);
  }
  if (sameAs.length > 0) {
    organizationData.sameAs = sameAs;
  }

  // Structured data para WebSite con search action
  const websiteData: any = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "name": companyName,
    "url": url,
    "description": description,
    "potentialAction": {
      "@type": "SearchAction",
      "target": {
        "@type": "EntryPoint",
        "urlTemplate": `${url}/products?search={search_term_string}`
      },
      "query-input": "required name=search_term_string"
    }
  };

  // Structured data para productos con URLs completas
  const productsData = featuredProducts.map(product => {
    const productImage = product.productImages && product.productImages.length > 0
      ? product.productImages[0].imageUrl
      : product.imageUrl;
    
    const productData: any = {
      "@type": "Product",
      "name": product.name,
      "description": product.description || `Producto ${product.name}`,
      "sku": product.sku,
      "url": `${url}/products/${product.id}`
    };

    if (productImage) {
      productData.image = productImage;
    }

    if (product.price) {
      productData.offers = {
        "@type": "Offer",
        "price": product.price,
        "priceCurrency": "MXN",
        "availability": "https://schema.org/InStock",
        "url": `${url}/products/${product.id}`
      };
    }

    if (product.category) {
      productData.category = product.category.name;
    }

    return productData;
  });

  // Breadcrumbs structured data
  const breadcrumbData = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      {
        "@type": "ListItem",
        "position": 1,
        "name": "Inicio",
        "item": url
      }
    ]
  };

  // Combinar datos
  return {
    "@context": "https://schema.org",
    "@graph": [
      organizationData,
      websiteData,
      breadcrumbData,
      ...productsData
    ]
  };
}

export interface ProductsPageStructuredData {
  "@context": string;
  "@type": string;
  "name": string;
  "description": string;
  "url": string;
  "mainEntity": {
    "@type": string;
    "name": string;
    "numberOfItems": number;
    "itemListElement": Array<any>;
  };
  "breadcrumb": {
    "@type": string;
    "itemListElement": Array<any>;
  };
}

export function generateProductsStructuredData(
  catalog: CatalogConfig,
  products: Product[],
  searchTerm?: string,
  categoryName?: string,
  subdomain: string = '',
  baseUrl?: string
): ProductsPageStructuredData {
  const companyName = catalog.welcomeTitle || 'Nuestra Empresa';
  const url = baseUrl || '';

  let pageName: string;
  let pageDescription: string;

  if (searchTerm) {
    pageName = `Buscando "${searchTerm}" - ${companyName}`;
    pageDescription = `Resultados de búsqueda para "${searchTerm}" en ${companyName}`;
  } else if (categoryName) {
    pageName = `${categoryName} - ${companyName}`;
    pageDescription = `Productos de ${categoryName} en ${companyName}`;
  } else {
    pageName = `Catálogo de Productos - ${companyName}`;
    pageDescription = `Explora nuestro catálogo completo de productos ${companyName}`;
  }

  const structuredData: ProductsPageStructuredData = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "name": pageName,
    "description": pageDescription,
    "url": url,
    "mainEntity": {
      "@type": "ItemList",
      "name": "Productos",
      "numberOfItems": products.length,
      "itemListElement": products.map((product, index) => {
        const productImage = product.productImages && product.productImages.length > 0
          ? product.productImages[0].imageUrl
          : product.imageUrl;

        const item: any = {
          "@type": "ListItem",
          "position": index + 1,
          "item": {
            "@type": "Product",
            "name": product.name,
            "description": product.description || `Producto ${product.name}`,
            "sku": product.sku,
          }
        };

        if (productImage) {
          item.item.image = productImage;
        }

        if (product.price) {
          item.item.offers = {
            "@type": "Offer",
            "price": product.price,
            "priceCurrency": "MXN",
            "availability": "https://schema.org/InStock"
          };
        }

        if (product.category) {
          item.item.category = product.category.name;
        }

        return item;
      })
    },
    "breadcrumb": {
      "@type": "BreadcrumbList",
      "itemListElement": [
        {
          "@type": "ListItem",
          "position": 1,
          "name": "Inicio",
          "item": `/shop/${subdomain}`
        },
        {
          "@type": "ListItem",
          "position": 2,
          "name": "Productos",
          "item": `/shop/${subdomain}/products`
        }
      ]
    }
  };

  // Agregar breadcrumb de categoría si está filtrada
  if (categoryName) {
    structuredData.breadcrumb.itemListElement.push({
      "@type": "ListItem",
      "position": 3,
      "name": categoryName,
      "item": `/shop/${subdomain}/products?categoryId=${products[0]?.category?.id || ''}`
    });
  }

  return structuredData;
}

