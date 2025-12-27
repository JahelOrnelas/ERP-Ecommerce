import { useState, useCallback, useEffect } from 'react';

export interface CashboxClosureFilters {
  dateFrom?: string;
  dateTo?: string;
  cashboxId?: string;
}

export const useCashboxClosures = (options: { autoFetch?: boolean; initialFilters?: CashboxClosureFilters } = {}) => {
  const { autoFetch = false, initialFilters = {} } = options;

  const [closures, setClosures] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchClosures = useCallback(async (filters: CashboxClosureFilters = {}) => {
    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams();
      
      // Siempre filtrar por sesiones cerradas
      params.append('status', 'CLOSED');

      if (filters.cashboxId) {
        params.append('cashboxId', filters.cashboxId);
      }

      if (filters.dateFrom) {
        params.append('dateFrom', filters.dateFrom);
      }

      if (filters.dateTo) {
        params.append('dateTo', filters.dateTo);
      }

      const response = await fetch(`/api/cashboxes/sessions?${params.toString()}`);

      if (response.status === 403) {
        const errorData = await response.json().catch(() => ({}));
        const error = new Error(errorData.error || 'No tienes permiso para ver el historial de cortes');
        (error as any).status = 403;
        throw error;
      }

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al obtener cortes de caja');
      }

      setClosures(data.sessions || []);

      return { success: true, closures: data.sessions };
    } catch (err: any) {
      setError(err.message);
      return { success: false, error: err.message };
    } finally {
      setLoading(false);
    }
  }, []);

  // Función para refetch con los mismos filtros
  const refetch = useCallback(() => {
    return fetchClosures(initialFilters);
  }, [fetchClosures, initialFilters]);

  // Auto-fetch al montar si autoFetch es true
  useEffect(() => {
    if (autoFetch) {
      fetchClosures(initialFilters);
    }
  }, [autoFetch, fetchClosures, initialFilters]);

  return {
    closures,
    loading,
    error,
    fetchClosures,
    refetch,
  };
};

