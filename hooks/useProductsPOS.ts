import { useState, useEffect, useCallback } from 'react';

export interface ProductPOS {
  id: string;
  sku: string;
  name: string;
  description?: string;
  cost: number;
  hasTax: boolean;
  ivaRate?: number;
  iepsRate?: number;
  categoryId?: string;
  isActive: boolean;
  barcode?: string;
  imageUrl?: string;
  category?: {
    id: string;
    name: string;
    path: string;
  };
  productPrices?: Array<{
    id?: string;
    price: number | string;
    priceList: {
      id: string;
      name: string;
      isDefault: boolean;
      isActive: boolean;
    };
  }>;
  prices?: Array<{
    price: number | string;
    priceList: {
      id: string;
      name: string;
      isDefault: boolean;
      isActive: boolean;
    };
  }>;
  stocks: Array<{
    id?: string;
    branch: {
      id: string;
      name: string;
      code?: string;
    };
    stock: number | string;
    minStock?: number | string;
  }>;
}

interface UseProductsPOSOptions {
  search?: string;
  categoryId?: string;
  isActive?: boolean;
  branchId?: string;
}

export const useProductsPOS = (options: UseProductsPOSOptions = {}) => {
  const [products, setProducts] = useState<ProductPOS[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams();
      
      if (options.search) {
        params.append('search', options.search);
      }
      
      if (options.categoryId) {
        params.append('categoryId', options.categoryId);
      }
      
      if (options.isActive !== undefined) {
        params.append('isActive', options.isActive.toString());
      }

      // Obtener todos los productos activos (sin paginación para POS)
      params.append('limit', '1000');

      const response = await fetch(`/api/products?${params.toString()}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al obtener productos');
      }

      setProducts(data.products || []);
    } catch (err: any) {
      setError(err.message);
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, [options.search, options.categoryId, options.isActive]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  // Función para obtener el stock disponible de un producto en una sucursal
  // Stock disponible = stock - apartado
  const getProductStock = useCallback((product: ProductPOS, branchId?: string): number => {
    // Validar que el producto tenga stocks
    if (!product.stocks || !Array.isArray(product.stocks)) {
      return 0;
    }

    if (!branchId) {
      // Si no hay sucursal, sumar todo el stock disponible (stock - apartado)
      return product.stocks.reduce((sum, stock) => {
        if (!stock) {
          return sum;
        }
        const stockQty = typeof stock.stock === 'number' 
          ? stock.stock 
          : parseFloat(stock.stock?.toString() || '0');
        const apartadoQty = typeof stock.apartado === 'number'
          ? stock.apartado
          : parseFloat(stock.apartado?.toString() || '0');
        const available = stockQty - apartadoQty;
        return sum + (isNaN(available) ? 0 : Math.max(0, available));
      }, 0);
    }

    // Buscar el stock de la sucursal específica
    // El branchId está en stock.branch.id según la API
    const branchStock = product.stocks.find(stock => 
      stock && 
      stock.branch && 
      stock.branch.id === branchId
    );
    
    if (!branchStock) {
      return 0;
    }
    
    const stockQty = typeof branchStock.stock === 'number'
      ? branchStock.stock
      : parseFloat(branchStock.stock?.toString() || '0');
    const apartadoQty = typeof branchStock.apartado === 'number'
      ? branchStock.apartado
      : parseFloat(branchStock.apartado?.toString() || '0');
    
    const available = stockQty - apartadoQty;
    return isNaN(available) ? 0 : Math.max(0, available);
  }, []);

  // Función para obtener el precio de un producto según la lista de precios
  const getProductPrice = useCallback((product: ProductPOS, priceListId?: string): number => {
    // La API devuelve "prices", no "productPrices"
    const pricesList = product.prices || product.productPrices || [];
    
    // Validar que el producto tenga precios
    if (pricesList && Array.isArray(pricesList) && pricesList.length > 0) {
      if (!priceListId) {
        // Buscar el precio de la lista por defecto
        const defaultPrice = pricesList.find(p => p && p.priceList && p.priceList.isDefault);
        if (defaultPrice && defaultPrice.price !== undefined && defaultPrice.price !== null) {
          const price = typeof defaultPrice.price === 'number'
            ? defaultPrice.price
            : parseFloat(defaultPrice.price.toString() || '0');
          if (!isNaN(price) && price > 0) {
            return price;
          }
        }
      } else {
        // Buscar el precio de la lista específica
        const price = pricesList.find(p => p && p.priceList && p.priceList.id === priceListId);
        if (price && price.price !== undefined && price.price !== null) {
          const priceValue = typeof price.price === 'number'
            ? price.price
            : parseFloat(price.price.toString() || '0');
          if (!isNaN(priceValue) && priceValue > 0) {
            return priceValue;
          }
        }
      }
    }

    // Si no hay precio, usar el costo + margen (si existe)
    if (product.cost !== undefined && product.cost !== null) {
      const cost = typeof product.cost === 'number'
        ? product.cost
        : parseFloat(product.cost.toString() || '0');
      if (!isNaN(cost) && cost > 0) {
        return cost * 1.3; // 30% de margen por defecto
      }
    }

    // Valor por defecto si no hay precio ni costo
    return 0;
  }, []);

  // Función para buscar productos por código o nombre
  const searchProducts = useCallback((term: string) => {
    if (!term) {
      fetchProducts();
      return;
    }

    const filtered = products.filter(product => 
      product.name.toLowerCase().includes(term.toLowerCase()) ||
      product.sku.toLowerCase().includes(term.toLowerCase()) ||
      (product.barcode && product.barcode.toLowerCase().includes(term.toLowerCase()))
    );

    setProducts(filtered);
  }, [products, fetchProducts]);

  return {
    products,
    loading,
    error,
    refetch: fetchProducts,
    getProductStock,
    getProductPrice,
    searchProducts,
  };
};

