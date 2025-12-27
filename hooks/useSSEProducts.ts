/**
 * useSSEProducts - Hook para productos con actualización en tiempo real vía SSE
 * Reemplaza el polling por eventos del servidor
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { useSSEContext } from '../contexts/SSEContext';
import type { ProductPOS } from './useProductsPOS';

interface UseSSEProductsOptions {
  search?: string;
  categoryId?: string;
  isActive?: boolean;
  branchId?: string;
}

export const useSSEProducts = (options: UseSSEProductsOptions = {}) => {
  const [products, setProducts] = useState<ProductPOS[]>([]);
  const [loading, setLoading] = useState(true); // Iniciar en true para mostrar skeleton
  const [error, setError] = useState<string | null>(null);

  // Ref para evitar refetch durante actualizaciones SSE
  const isUpdatingFromSSE = useRef(false);

  /**
   * Fetch inicial de productos
   */
  const fetchProducts = useCallback(async () => {
    if (isUpdatingFromSSE.current) return;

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

  /**
   * Cargar productos al inicio
   */
  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  /**
   * Manejar evento de cambio de stock
   */
  const handleStockChange = useCallback((eventData: any) => {
    const { productId, newStock, change, branchId: changedBranchId } = eventData;

    // Si no tenemos newStock pero sí change, refrescar productos desde la API
    if (!newStock && change !== undefined) {
      fetchProducts();
      return;
    }

    // Solo actualizar si es de nuestra sucursal o no tenemos filtro de sucursal
    if (options.branchId && changedBranchId !== options.branchId) {
      return;
    }

    isUpdatingFromSSE.current = true;

    setProducts(currentProducts => {
      return currentProducts.map(product => {
        if (product.id === productId) {
          // Actualizar el stock de la sucursal específica
          const updatedStocks = product.stocks.map(stock => {
            if (stock.branch.id === changedBranchId) {
              return {
                ...stock,
                stock: newStock,
              };
            }
            return stock;
          });

          return {
            ...product,
            stocks: updatedStocks,
          };
        }
        return product;
      });
    });

    setTimeout(() => {
      isUpdatingFromSSE.current = false;
    }, 100);
  }, [options.branchId, fetchProducts]);

  /**
   * Manejar evento de cambio de precio
   */
  const handlePriceChange = useCallback((eventData: any) => {
    const { productId, priceListId, newPrice } = eventData;

    isUpdatingFromSSE.current = true;

    setProducts(currentProducts => {
      return currentProducts.map(product => {
        if (product.id === productId) {
          // Actualizar el precio en la lista específica
          const updatedPrices = product.prices?.map(price => {
            if (price.priceList.id === priceListId) {
              return {
                ...price,
                price: newPrice,
              };
            }
            return price;
          });

          return {
            ...product,
            prices: updatedPrices,
          };
        }
        return product;
      });
    });

    setTimeout(() => {
      isUpdatingFromSSE.current = false;
    }, 100);
  }, []);

  /**
   * Manejar evento de producto actualizado
   */
  const handleProductUpdate = useCallback((eventData: any) => {
    // Refrescar el producto completo desde la API
    fetchProducts();
  }, [fetchProducts]);

  /**
   * Suscripción a eventos SSE usando el contexto compartido
   */
  const { isConnected, error: sseError, subscribe } = useSSEContext();

  useEffect(() => {
    const unsubStock = subscribe('product:stock-changed', handleStockChange);
    const unsubPrice = subscribe('product:price-changed', handlePriceChange);
    const unsubProduct = subscribe('product:updated', handleProductUpdate);
    const unsubSale = subscribe('sale:created', () => {
      fetchProducts();
    });

    return () => {
      unsubStock();
      unsubPrice();
      unsubProduct();
      unsubSale();
    };
  }, [subscribe, handleStockChange, handlePriceChange, handleProductUpdate, fetchProducts]);

  /**
   * Función para obtener el stock disponible de un producto en una sucursal
   */
  const getProductStock = useCallback((product: ProductPOS, branchId?: string): number => {
    if (!product.stocks || !Array.isArray(product.stocks)) {
      return 0;
    }

    if (!branchId) {
      return product.stocks.reduce((sum, stock) => {
        if (!stock || !stock.stock) {
          return sum;
        }
        const qty = typeof stock.stock === 'number'
          ? stock.stock
          : parseFloat(stock.stock.toString() || '0');
        return sum + (isNaN(qty) ? 0 : qty);
      }, 0);
    }

    const branchStock = product.stocks.find(stock =>
      stock &&
      stock.branch &&
      stock.branch.id === branchId
    );

    if (!branchStock || !branchStock.stock) {
      return 0;
    }

    const qty = typeof branchStock.stock === 'number'
      ? branchStock.stock
      : parseFloat(branchStock.stock.toString() || '0');
    return isNaN(qty) ? 0 : qty;
  }, []);

  /**
   * Función para obtener el precio de un producto según la lista de precios
   */
  const getProductPrice = useCallback((product: ProductPOS, priceListId?: string): number => {
    const pricesList = product.prices || product.productPrices || [];

    if (pricesList && Array.isArray(pricesList) && pricesList.length > 0) {
      if (!priceListId) {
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

    if (product.cost !== undefined && product.cost !== null) {
      const costValue = typeof product.cost === 'number' ? product.cost : parseFloat(String(product.cost) || '0');
      if (!isNaN(costValue) && costValue > 0) {
        return costValue * 1.3;
      }
    }

    return 0;
  }, []);

  return {
    products,
    loading,
    error: error || (sseError ? sseError.message : null),
    refetch: fetchProducts,
    getProductStock,
    getProductPrice,
    isConnected,
  };
};

