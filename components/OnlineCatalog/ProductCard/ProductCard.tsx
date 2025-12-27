import React from 'react';
import { ShoppingBag, Plus, Eye } from 'lucide-react';
import { useRouter, usePathname } from 'next/navigation';
import { useCart } from '@/contexts/CartContext';
import styles from './ProductCard.module.css';

interface Product {
  id: string;
  sku: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  productImages?: Array<{
    id: string;
    imageUrl: string;
    position: number;
  }>;
  category: {
    id: string;
    name: string;
  } | null;
  price: number | null;
  availableStock?: number;
  isLowStock?: boolean;
  isOutOfStock?: boolean;
  characteristics?: {
    years: Array<{ id: string; value: string }>;
    brands: Array<{ id: string; name: string }>;
    models: Array<{ id: string; name: string }>;
    colors: Array<{ id: string; name: string }>;
    sizes: Array<{ id: string; name: string }>;
  };
}

interface ProductCardProps {
  product: Product;
  primaryColor?: string;
  subdomain?: string;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  primaryColor = '#007bff',
  subdomain
}) => {
  const router = useRouter();
  const pathname = usePathname();
  const { addToCart, isInCart, getItemQuantity } = useCart();
  const [currentImage, setCurrentImage] = React.useState<string | null>(null);

  // Obtener subdomain de la ruta si no se proporciona
  const getSubdomainFromPath = () => {
    if (subdomain) return subdomain;
    const match = pathname?.match(/\/shop\/([^/]+)/);
    return match ? match[1] : '';
  };

  const currentSubdomain = getSubdomainFromPath();

  const handleViewProduct = () => {
    if (currentSubdomain) {
      router.push(`/shop/${currentSubdomain}/products/${product.id}`);
    }
  };

  // Obtener la primera y segunda imagen del producto
  const firstImage = product.productImages && product.productImages.length > 0
    ? product.productImages[0].imageUrl
    : product.imageUrl;
  const secondImage = product.productImages && product.productImages.length > 1
    ? product.productImages[1].imageUrl
    : null;

  const productImage = currentImage || firstImage;

  const handleMouseEnter = () => {
    if (secondImage) {
      setCurrentImage(secondImage);
    }
  };

  const handleMouseLeave = () => {
    setCurrentImage(null);
  };

  return (
    <div
      className={styles.card}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <div
        className={styles.imageContainer}
        onClick={handleViewProduct}
      >
        {productImage ? (
          <img
            src={productImage}
            alt={`${product.name} - ${product.category?.name || 'Producto'}`}
            className={styles.image}
            loading="lazy"
          />
        ) : (
          <div className={styles.noImage}>
            <ShoppingBag size={48} />
          </div>
        )}
        {product.category && (
          <span className={styles.categoryBadge}>
            {product.category.name}
          </span>
        )}
        {/* Ribbon de stock */}
        {product.isOutOfStock && (
          <span className={`${styles.stockRibbon} ${styles.stockRibbonOutOfStock}`}>
            SIN EXISTENCIAS
          </span>
        )}
        {!product.isOutOfStock && product.isLowStock && (
          <span className={`${styles.stockRibbon} ${styles.stockRibbonLowStock}`}>
            ÚLTIMAS {product.availableStock || 0} UNIDADES
          </span>
        )}
      </div>

      <div className={styles.content}>
        <h3 className={styles.name}>{product.name}</h3>

        {product.price && (
          <span className={styles.price}>
            ${parseFloat(product.price.toString()).toFixed(2)}
          </span>
        )}

        <div className={styles.buttonGroup}>
          <button
            className={styles.viewButton}
            onClick={handleViewProduct}
            disabled={!currentSubdomain}
          >
            Ver detalles
          </button>
          <button
            className={`${styles.addButton} ${isInCart(product.id) ? styles.inCart : ''}`}
            onClick={() => addToCart(product)}
            disabled={!product.price || product.isOutOfStock}
            title={product.isOutOfStock ? 'Producto sin existencias disponibles' : undefined}
          >
            {product.isOutOfStock ? (
              <>Sin existencias</>
            ) : isInCart(product.id) ? (
              <>+ Agregar ({getItemQuantity(product.id)})</>
            ) : (
              <>Agregar al carrito</>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

