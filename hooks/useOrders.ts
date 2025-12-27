'use client';

import { useState, useEffect, useCallback } from 'react';
import { Order, OrderFilters, OrderHistoryEntry, ReservedStockItem, ReservedStockResponse } from '@/types/order';

interface UseOrdersReturn {
  orders: Order[];
  loading: boolean;
  error: string | null;
  total: number;
  page: number;
  totalPages: number;
  fetchOrders: (filters?: OrderFilters) => Promise<void>;
  refresh: () => Promise<void>;
}

interface UseOrderReturn {
  order: Order | null;
  loading: boolean;
  error: string | null;
  fetchOrder: (id: string) => Promise<void>;
}

interface UseOrderHistoryReturn {
  history: OrderHistoryEntry[];
  loading: boolean;
  error: string | null;
  fetchHistory: (id: string) => Promise<void>;
}

interface UseUpdateOrderReturn {
  updateOrder: (id: string, data: Partial<Order>) => Promise<{ success: boolean; order?: Order; error?: string }>;
  loading: boolean;
  error: string | null;
}

interface UseDeleteOrderReturn {
  deleteOrder: (id: string) => Promise<{ success: boolean; error?: string }>;
  loading: boolean;
  error: string | null;
}

interface UseReservedStockReturn {
  reservedStock: ReservedStockItem[];
  loading: boolean;
  error: string | null;
  fetchReservedStock: (orderId: string) => Promise<void>;
}

/**
 * Hook para obtener lista de pedidos con filtros
 */
export function useOrders(initialFilters?: OrderFilters): UseOrdersReturn {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(initialFilters?.page || 1);
  const [totalPages, setTotalPages] = useState(0);
  const [currentFilters, setCurrentFilters] = useState<OrderFilters | undefined>(initialFilters);

  const fetchOrders = useCallback(async (filters?: OrderFilters) => {
    try {
      setLoading(true);
      setError(null);

      const queryParams = new URLSearchParams();
      
      if (filters) {
        Object.entries(filters).forEach(([key, value]) => {
          if (value !== undefined && value !== null && value !== '') {
            queryParams.append(key, String(value));
          }
        });
      }

      const response = await fetch(`/api/orders?${queryParams.toString()}`);
      const data = await response.json();

      if (data.success) {
        setOrders(data.orders);
        setTotal(data.total);
        setPage(data.page);
        setTotalPages(data.totalPages);
        if (filters) {
          setCurrentFilters(filters);
        }
      } else {
        setError(data.error || 'Error al cargar pedidos');
      }
    } catch (err) {
      setError('Error al cargar pedidos');
      console.error('Error fetching orders:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const refresh = useCallback(async () => {
    await fetchOrders(currentFilters);
  }, [fetchOrders, currentFilters]);

  useEffect(() => {
    fetchOrders(initialFilters);
  }, []);

  return {
    orders,
    loading,
    error,
    total,
    page,
    totalPages,
    fetchOrders,
    refresh,
  };
}

/**
 * Hook para obtener un pedido específico
 */
export function useOrder(): UseOrderReturn {
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchOrder = useCallback(async (id: string) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/orders/${id}`);
      const data = await response.json();

      if (data.success) {
        setOrder(data.order);
      } else {
        setError(data.error || 'Error al cargar pedido');
      }
    } catch (err) {
      setError('Error al cargar pedido');
      console.error('Error fetching order:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    order,
    loading,
    error,
    fetchOrder,
  };
}

/**
 * Hook para obtener historial de un pedido
 */
export function useOrderHistory(): UseOrderHistoryReturn {
  const [history, setHistory] = useState<OrderHistoryEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchHistory = useCallback(async (id: string) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/orders/${id}/history`);
      const data = await response.json();

      if (data.success) {
        setHistory(data.history);
      } else {
        setError(data.error || 'Error al cargar historial');
      }
    } catch (err) {
      setError('Error al cargar historial');
      console.error('Error fetching order history:', err);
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
 * Hook para actualizar un pedido
 */
export function useUpdateOrder(): UseUpdateOrderReturn {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const updateOrder = useCallback(async (id: string, data: Partial<Order>) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/orders/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });

      const result = await response.json();

      if (result.success) {
        return { success: true, order: result.order };
      } else {
        setError(result.error || 'Error al actualizar pedido');
        return { success: false, error: result.error };
      }
    } catch (err) {
      const errorMsg = 'Error al actualizar pedido';
      setError(errorMsg);
      console.error('Error updating order:', err);
      return { success: false, error: errorMsg };
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    updateOrder,
    loading,
    error,
  };
}

/**
 * Hook para eliminar/cancelar un pedido
 */
export function useDeleteOrder(): UseDeleteOrderReturn {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const deleteOrder = useCallback(async (id: string) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/orders/${id}`, {
        method: 'DELETE',
      });

      const result = await response.json();

      if (result.success) {
        return { success: true };
      } else {
        setError(result.error || 'Error al cancelar pedido');
        return { success: false, error: result.error };
      }
    } catch (err) {
      const errorMsg = 'Error al cancelar pedido';
      setError(errorMsg);
      console.error('Error deleting order:', err);
      return { success: false, error: errorMsg };
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    deleteOrder,
    loading,
    error,
  };
}

/**
 * Hook para obtener productos en apartado relacionados con un pedido
 */
export function useReservedStock(): UseReservedStockReturn {
  const [reservedStock, setReservedStock] = useState<ReservedStockItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchReservedStock = useCallback(async (orderId: string) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/orders/${orderId}/reserved-stock`);
      const data: ReservedStockResponse = await response.json();

      if (data.success) {
        setReservedStock(data.items);
      } else {
        setError(data.error || 'Error al cargar productos en apartado');
      }
    } catch (err) {
      setError('Error al cargar productos en apartado');
      console.error('Error fetching reserved stock:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    reservedStock,
    loading,
    error,
    fetchReservedStock,
  };
}
