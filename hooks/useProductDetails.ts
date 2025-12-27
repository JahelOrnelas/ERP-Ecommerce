'use client';

import { useState, useEffect, useCallback } from 'react';
import { ProductDetails, ProductHistoryEntry, ProductMetrics, ProductSale, ProductPurchase, ProductOrder, ProductFilters } from '@/types/product';

interface UseProductDetailsReturn {
  product: ProductDetails | null;
  loading: boolean;
  error: string | null;
  fetchProduct: (id: string) => Promise<void>;
}

interface UseProductHistoryReturn {
  history: ProductHistoryEntry[];
  loading: boolean;
  error: string | null;
  fetchHistory: (id: string) => Promise<void>;
}

interface UseProductMetricsReturn {
  metrics: ProductMetrics | null;
  loading: boolean;
  error: string | null;
  fetchMetrics: (id: string) => Promise<void>;
}

interface UseProductSalesReturn {
  sales: ProductSale[];
  loading: boolean;
  error: string | null;
  total: number;
  fetchSales: (id: string, page?: number, limit?: number) => Promise<void>;
}

interface UseProductPurchasesReturn {
  purchases: ProductPurchase[];
  loading: boolean;
  error: string | null;
  total: number;
  fetchPurchases: (id: string, page?: number, limit?: number) => Promise<void>;
}

interface UseProductOrdersReturn {
  orders: ProductOrder[];
  loading: boolean;
  error: string | null;
  total: number;
  fetchOrders: (id: string, page?: number, limit?: number) => Promise<void>;
}

/**
 * Hook para obtener un producto específico
 */
export function useProduct(): UseProductDetailsReturn {
  const [product, setProduct] = useState<ProductDetails | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchProduct = useCallback(async (id: string) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/products/${id}`);
      const data = await response.json();

      if (data.product) {
        setProduct(data.product);
      } else {
        setError(data.error || 'Error al cargar producto');
      }
    } catch (err) {
      setError('Error al cargar producto');
      console.error('Error fetching product:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    product,
    loading,
    error,
    fetchProduct,
  };
}

/**
 * Hook para obtener historial de un producto
 */
export function useProductHistory(): UseProductHistoryReturn {
  const [history, setHistory] = useState<ProductHistoryEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchHistory = useCallback(async (id: string) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/products/${id}/history`);
      const data = await response.json();

      if (data.success) {
        setHistory(data.history);
      } else {
        setError(data.error || 'Error al cargar historial');
      }
    } catch (err) {
      setError('Error al cargar historial');
      console.error('Error fetching product history:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    history,
    loading,
    error,
    fetchHistory,
  };
}

/**
 * Hook para obtener métricas de un producto
 */
export function useProductMetrics(): UseProductMetricsReturn {
  const [metrics, setMetrics] = useState<ProductMetrics | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchMetrics = useCallback(async (id: string) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/products/${id}/metrics`);
      const data = await response.json();

      if (data.success) {
        setMetrics(data.metrics);
      } else {
        setError(data.error || 'Error al cargar métricas');
      }
    } catch (err) {
      setError('Error al cargar métricas');
      console.error('Error fetching product metrics:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    metrics,
    loading,
    error,
    fetchMetrics,
  };
}

/**
 * Hook para obtener ventas de un producto
 */
export function useProductSales(): UseProductSalesReturn {
  const [sales, setSales] = useState<ProductSale[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [total, setTotal] = useState(0);

  const fetchSales = useCallback(async (id: string, page: number = 1, limit: number = 20) => {
    try {
      setLoading(true);
      setError(null);

      const queryParams = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
      });

      const response = await fetch(`/api/products/${id}/sales?${queryParams.toString()}`);
      const data = await response.json();

      if (data.success) {
        setSales(data.sales);
        setTotal(data.total);
      } else {
        setError(data.error || 'Error al cargar ventas');
      }
    } catch (err) {
      setError('Error al cargar ventas');
      console.error('Error fetching product sales:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    sales,
    loading,
    error,
    total,
    fetchSales,
  };
}

/**
 * Hook para obtener compras de un producto
 */
export function useProductPurchases(): UseProductPurchasesReturn {
  const [purchases, setPurchases] = useState<ProductPurchase[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [total, setTotal] = useState(0);

  const fetchPurchases = useCallback(async (id: string, page: number = 1, limit: number = 20) => {
    try {
      setLoading(true);
      setError(null);

      const queryParams = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
      });

      const response = await fetch(`/api/products/${id}/purchases?${queryParams.toString()}`);
      const data = await response.json();

      if (data.success) {
        setPurchases(data.purchases);
        setTotal(data.total);
      } else {
        setError(data.error || 'Error al cargar compras');
      }
    } catch (err) {
      setError('Error al cargar compras');
      console.error('Error fetching product purchases:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    purchases,
    loading,
    error,
    total,
    fetchPurchases,
  };
}

/**
 * Hook para obtener pedidos de un producto
 */
export function useProductOrders(): UseProductOrdersReturn {
  const [orders, setOrders] = useState<ProductOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [total, setTotal] = useState(0);

  const fetchOrders = useCallback(async (id: string, page: number = 1, limit: number = 20) => {
    try {
      setLoading(true);
      setError(null);

      const queryParams = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
      });

      const response = await fetch(`/api/products/${id}/orders?${queryParams.toString()}`);
      const data = await response.json();

      if (data.success) {
        setOrders(data.orders);
        setTotal(data.total);
      } else {
        setError(data.error || 'Error al cargar pedidos');
      }
    } catch (err) {
      setError('Error al cargar pedidos');
      console.error('Error fetching product orders:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    orders,
    loading,
    error,
    total,
    fetchOrders,
  };
}

/**
 * Hook combinado para obtener todos los datos de un producto
 */
export function useProductDetails(productId: string) {
  const product = useProduct();
  const history = useProductHistory();
  const metrics = useProductMetrics();
  const sales = useProductSales();
  const purchases = useProductPurchases();
  const orders = useProductOrders();

  const fetchAll = useCallback(async () => {
    if (!productId) return;

    await Promise.all([
      product.fetchProduct(productId),
      history.fetchHistory(productId),
      metrics.fetchMetrics(productId),
      sales.fetchSales(productId),
      purchases.fetchPurchases(productId),
      orders.fetchOrders(productId),
    ]);
  }, [productId, product.fetchProduct, history.fetchHistory, metrics.fetchMetrics, sales.fetchSales, purchases.fetchPurchases, orders.fetchOrders]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  return {
    product: product.product,
    history: history.history,
    metrics: metrics.metrics,
    sales: sales.sales,
    purchases: purchases.purchases,
    orders: orders.orders,
    loading: product.loading || history.loading || metrics.loading || sales.loading || purchases.loading || orders.loading,
    error: product.error || history.error || metrics.error || sales.error || purchases.error || orders.error,
    refetch: fetchAll,
  };
}
