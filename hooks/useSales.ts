import { useState, useCallback, useEffect } from 'react';

export interface SaleItem {
  productId: string;
  qty: number;
  price: number;
}

export interface Payment {
  method: 'CASH' | 'CARD' | 'TRANSFER' | 'OTHER';
  amount: number;
}

export interface CreateSaleData {
  branchId: string;
  customerId?: string;
  items: SaleItem[];
  payments: Payment[];
  status?: 'DRAFT' | 'OPEN' | 'CLOSED' | 'CANCELED';
}

export interface SalesFilters {
  branchId?: string;
  status?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  limit?: number;
}

export interface SaleHistoryEntry {
  id: string;
  action: string;
  timestamp: string;
  actorName?: string;
  description: string;
  meta?: any;
}

interface UseSaleReturn {
  sale: any | null;
  loading: boolean;
  error: string | null;
  fetchSale: (id: string) => Promise<void>;
}

interface UseSaleHistoryReturn {
  history: SaleHistoryEntry[];
  loading: boolean;
  error: string | null;
  fetchHistory: (id: string) => Promise<void>;
}

export const useSales = (options: { autoFetch?: boolean; initialFilters?: SalesFilters } = {}) => {
  const { autoFetch = false, initialFilters = {} } = options;

  const [sales, setSales] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 50,
  });

  const fetchSales = useCallback(async (filters: SalesFilters = {}) => {
    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams();

      if (filters.branchId) {
        params.append('branchId', filters.branchId);
      }

      if (filters.status) {
        params.append('status', filters.status);
      }

      if (filters.dateFrom) {
        params.append('dateFrom', filters.dateFrom);
      }

      if (filters.dateTo) {
        params.append('dateTo', filters.dateTo);
      }

      if (filters.page) {
        params.append('page', filters.page.toString());
      }

      if (filters.limit) {
        params.append('limit', filters.limit.toString());
      }

      const response = await fetch(`/api/sales?${params.toString()}`);

      if (response.status === 403) {
        const errorData = await response.json().catch(() => ({}));
        const error = new Error(errorData.error || 'El módulo de punto de venta no está disponible en tu plan actual');
        error.status = 403;
        throw error;
      }

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al obtener ventas');
      }

      setSales(data.sales || []);
      setTotal(data.pagination?.total || 0);
      setTotalPages(data.pagination?.totalPages || 0);
      setPagination({
        page: data.pagination?.page || 1,
        limit: data.pagination?.limit || 50,
      });

      return { success: true, sales: data.sales, pagination: data.pagination };
    } catch (err: any) {
      setError(err.message);
      return { success: false, error: err.message };
    } finally {
      setLoading(false);
    }
  }, []);

  // Función para refetch con los mismos filtros
  const refetch = useCallback(() => {
    return fetchSales(initialFilters);
  }, [fetchSales, initialFilters]);

  // Mantener compatibilidad con getSales existente
  const getSales = useCallback(async (filters: {
    branchId?: string;
    status?: string;
    page?: number;
    limit?: number;
  } = {}) => {
    return fetchSales(filters);
  }, [fetchSales]);

  const createSale = useCallback(async (saleData: CreateSaleData) => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/sales', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(saleData),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al crear la venta');
      }

      // Disparar evento para actualizar uso del plan
      window.dispatchEvent(new CustomEvent('salesUpdated'));
      window.dispatchEvent(new CustomEvent('planUsageUpdate'));

      // Refetch después de crear
      await refetch();

      return { success: true, sale: data.sale };
    } catch (err: any) {
      setError(err.message);
      return { success: false, error: err.message };
    } finally {
      setLoading(false);
    }
  }, [refetch]);

  // Auto-fetch al montar si autoFetch es true
  useEffect(() => {
    if (autoFetch) {
      fetchSales(initialFilters);
    }
  }, [autoFetch, fetchSales, initialFilters]);

  return {
    sales,
    loading,
    error,
    total,
    totalPages,
    pagination,
    fetchSales,
    getSales,
    createSale,
    refetch,
  };
};

/**
 * Hook para obtener una venta específica
 */
export function useSale(): UseSaleReturn {
  const [sale, setSale] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchSale = useCallback(async (id: string) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/sales/${id}`);
      const data = await response.json();

      if (data.success) {
        setSale(data.sale);
      } else {
        setError(data.error || 'Error al cargar venta');
      }
    } catch (err) {
      setError('Error al cargar venta');
      console.error('Error fetching sale:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    sale,
    loading,
    error,
    fetchSale,
  };
}

/**
 * Hook para obtener historial de una venta
 */
export function useSaleHistory(): UseSaleHistoryReturn {
  const [history, setHistory] = useState<SaleHistoryEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchHistory = useCallback(async (id: string) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/sales/${id}/history`);
      const data = await response.json();

      if (data.success) {
        setHistory(data.history || []);
      } else {
        setError(data.error || 'Error al cargar historial');
      }
    } catch (err) {
      setError('Error al cargar historial');
      console.error('Error fetching sale history:', err);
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

