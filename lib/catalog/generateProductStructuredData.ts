import { ProductDetailData } from './getProductDetailData';

export interface ProductStructuredData {
  "@context": string;
  "@type": string;
  "name": string;
  "description": string;
  "sku": string;
  "image"?: string | string[];
  "offers"?: {
    "@type": string;
    "price": number;
    "priceCurrency": string;
    "availability": string;
  };
  "category"?: string;
  "brand"?: string;
  "url": string;
}

export function generateProductStructuredData(
  data: ProductDetailData,
  baseUrl?: string
): ProductStructuredData {
  const { product, catalog } = data;
  const companyName = catalog.welcomeTitle || 'Nuestra Empresa';
  
  // Obtener todas las imágenes del producto
  const images: string[] = [];
  if (product.productImages && product.productImages.length > 0) {
    images.push(...product.productImages.map(img => img.imageUrl));
  } else if (product.imageUrl) {
    images.push(product.imageUrl);
  }

  // Construir URL del producto
  const productUrl = baseUrl || `/shop/${catalog.subdomain}/products/${product.id}`;

  // Construir structured data
  const structuredData: ProductStructuredData = {
    "@context": "https://schema.org",
    "@type": "Product",
    "name": product.name,
    "description": product.description || `Producto ${product.name}`,
    "sku": product.sku,
    "image": images.length > 0 ? (images.length === 1 ? images[0] : images) : undefined,
    "url": productUrl
  };

  // Agregar oferta si hay precio
  if (product.price) {
    structuredData.offers = {
      "@type": "Offer",
      "price": product.price,
      "priceCurrency": "MXN",
      "availability": "https://schema.org/InStock"
    };
  }

  // Agregar categoría si existe
  if (product.category) {
    structuredData.category = product.category.name;
  }

  // Agregar marca si existe
  if (product.characteristics.brands.length > 0) {
    structuredData.brand = product.characteristics.brands[0].name;
  }

  return structuredData;
}

