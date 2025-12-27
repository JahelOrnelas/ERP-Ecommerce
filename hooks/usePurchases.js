import { useState, useEffect, useCallback } from 'react';

/**
 * Hook para gestionar compras desde la API
 * @param {Object} options - Opciones de configuración
 * @param {string} options.search - Término de búsqueda
 * @param {string} options.status - Filtro por estatus
 * @param {string} options.supplierId - Filtro por proveedor
 * @param {string} options.branchId - Filtro por sucursal
 * @param {string} options.dateFrom - Filtro desde fecha
 * @param {string} options.dateTo - Filtro hasta fecha
 * @param {number} options.page - Página actual
 * @param {number} options.limit - Límite de compras por página
 * @param {boolean} options.autoFetch - Si debe cargar automáticamente al montar
 */
export const usePurchases = (options = {}) => {
  const {
    search = '',
    status = '',
    supplierId = '',
    branchId = '',
    dateFrom = '',
    dateTo = '',
    page = 1,
    limit = 50,
    autoFetch = true,
  } = options;

  const [purchases, setPurchases] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  // Función para construir la URL con parámetros
  const buildUrl = useCallback((params = {}) => {
    const queryParams = new URLSearchParams();

    if (params.status) queryParams.append('status', params.status);
    if (params.supplierId) queryParams.append('supplierId', params.supplierId);
    if (params.branchId) queryParams.append('branchId', params.branchId);
    if (params.dateFrom) queryParams.append('dateFrom', params.dateFrom);
    if (params.dateTo) queryParams.append('dateTo', params.dateTo);
    if (params.page) queryParams.append('page', params.page.toString());
    if (params.limit) queryParams.append('limit', params.limit.toString());

    const queryString = queryParams.toString();
    return `/api/purchases${queryString ? `?${queryString}` : ''}`;
  }, []);

  // Función para obtener compras
  const fetchPurchases = useCallback(async (customParams = {}) => {
    try {
      setLoading(true);
      setError(null);

      const params = {
        status: customParams.status ?? status,
        supplierId: customParams.supplierId ?? supplierId,
        branchId: customParams.branchId ?? branchId,
        dateFrom: customParams.dateFrom ?? dateFrom,
        dateTo: customParams.dateTo ?? dateTo,
        page: customParams.page ?? page,
        limit: customParams.limit ?? limit,
      };

      const url = buildUrl(params);
      const response = await fetch(url);

      if (response.status === 403) {
        const errorData = await response.json().catch(() => ({}));
        const error = new Error(errorData.error || 'El módulo de compras no está disponible en tu plan actual');
        error.status = 403;
        throw error;
      }

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al obtener compras');
      }

      const data = await response.json();
      setPurchases(data.purchases || []);
      setTotal(data.total || 0);
      setTotalPages(data.totalPages || 0);

      return data;
    } catch (err) {
      console.error('Error fetching purchases:', err);
      setError(err.message);
      return null;
    } finally {
      setLoading(false);
    }
  }, [status, supplierId, branchId, dateFrom, dateTo, page, limit, buildUrl]);

  // Función para obtener una compra específica
  const getPurchase = useCallback(async (purchaseId) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/purchases/${purchaseId}`);

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al obtener compra');
      }

      const data = await response.json();
      return data.purchase;
    } catch (err) {
      console.error('Error fetching purchase:', err);
      setError(err.message);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  // Función para crear una compra
  const createPurchase = useCallback(async (purchaseData) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch('/api/purchases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(purchaseData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al crear compra');
      }

      const data = await response.json();

      // Recargar la lista de compras
      await fetchPurchases();

      return data.purchase;
    } catch (err) {
      console.error('Error creating purchase:', err);
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [fetchPurchases]);

  // Función para actualizar una compra
  const updatePurchase = useCallback(async (purchaseId, purchaseData) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/purchases/${purchaseId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(purchaseData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al actualizar compra');
      }

      const data = await response.json();

      // Actualizar la compra en la lista local
      setPurchases((prev) =>
        prev.map((p) => (p.id === purchaseId ? data.purchase : p))
      );

      return data.purchase;
    } catch (err) {
      console.error('Error updating purchase:', err);
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  // Función para cancelar una compra (cambia estatus a CANCELED y devuelve stock)
  const deletePurchase = useCallback(async (purchaseId) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/purchases/${purchaseId}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al cancelar compra');
      }

      const data = await response.json();

      // Actualizar la compra en la lista local (cambiar estatus a CANCELED)
      setPurchases((prev) =>
        prev.map((p) => (p.id === purchaseId ? data.purchase : p))
      );

      return data.purchase;
    } catch (err) {
      console.error('Error canceling purchase:', err);
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  // Función para cancelación masiva de compras
  const bulkDeletePurchases = useCallback(async (purchaseIds) => {
    try {
      setLoading(true);
      setError(null);

      // Cancelar compras una por una (ya que no hay endpoint bulk-delete)
      const results = {
        success: [],
        failed: [],
      };

      for (const purchaseId of purchaseIds) {
        try {
          await deletePurchase(purchaseId);
          const purchase = purchases.find((p) => p.id === purchaseId);
          results.success.push(purchase || { id: purchaseId });
        } catch (err) {
          const purchase = purchases.find((p) => p.id === purchaseId);
          results.failed.push(purchase || { id: purchaseId });
        }
      }

      return { results };
    } catch (err) {
      console.error('Error bulk canceling purchases:', err);
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [purchases, deletePurchase]);

  // Cargar compras automáticamente cuando cambian los parámetros
  useEffect(() => {
    if (autoFetch) {
      fetchPurchases();
    }
  }, [autoFetch, fetchPurchases]);

  return {
    purchases,
    loading,
    error,
    total,
    totalPages,
    fetchPurchases,
    getPurchase,
    createPurchase,
    updatePurchase,
    deletePurchase,
    bulkDeletePurchases,
    refetch: fetchPurchases,
  };
};

export default usePurchases;

