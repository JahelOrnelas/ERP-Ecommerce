import { useState, useEffect, useCallback } from 'react';

/**
 * Hook para gestionar proveedores desde la API
 * @param {Object} options - Opciones de configuración
 * @param {string} options.search - Término de búsqueda
 * @param {number} options.page - Página actual
 * @param {number} options.limit - Límite de proveedores por página
 * @param {boolean} options.autoFetch - Si debe cargar automáticamente al montar
 */
export const useSuppliers = (options = {}) => {
  const {
    search = '',
    page = 1,
    limit = 50,
    autoFetch = true,
  } = options;

  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  // Función para construir la URL con parámetros
  const buildUrl = useCallback((params = {}) => {
    const queryParams = new URLSearchParams();

    if (params.search) queryParams.append('search', params.search);
    if (params.status) queryParams.append('status', params.status);
    if (params.page) queryParams.append('page', params.page.toString());
    if (params.limit) queryParams.append('limit', params.limit.toString());

    return `/api/suppliers?${queryParams.toString()}`;
  }, []);

  // Función para obtener proveedores
  const fetchSuppliers = useCallback(async (customParams = {}) => {
    try {
      setLoading(true);
      setError(null);

      const params = {
        search: customParams.search ?? search,
        status: customParams.status,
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
        throw new Error(errorData.error || 'Error al obtener proveedores');
      }

      const data = await response.json();
      setSuppliers(data.suppliers || []);
      setTotal(data.total || 0);
      setTotalPages(data.totalPages || 0);

      return data;
    } catch (err) {
      console.error('Error fetching suppliers:', err);
      setError(err.message);
      return null;
    } finally {
      setLoading(false);
    }
  }, [search, page, limit, buildUrl]);

  // Función para obtener un proveedor específico
  const getSupplier = useCallback(async (supplierId) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/suppliers/${supplierId}`);

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al obtener proveedor');
      }

      const data = await response.json();
      return data.supplier;
    } catch (err) {
      console.error('Error fetching supplier:', err);
      setError(err.message);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  // Función para crear un proveedor
  const createSupplier = useCallback(async (supplierData) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch('/api/suppliers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(supplierData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al crear proveedor');
      }

      const data = await response.json();

      // Recargar la lista de proveedores
      await fetchSuppliers();

      return data.supplier;
    } catch (err) {
      console.error('Error creating supplier:', err);
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [fetchSuppliers]);

  // Función para actualizar un proveedor
  const updateSupplier = useCallback(async (supplierId, supplierData) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/suppliers/${supplierId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(supplierData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al actualizar proveedor');
      }

      const data = await response.json();

      // Actualizar el proveedor en la lista local
      setSuppliers((prev) =>
        prev.map((s) => (s.id === supplierId ? data.supplier : s))
      );

      return data.supplier;
    } catch (err) {
      console.error('Error updating supplier:', err);
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  // Función para eliminar un proveedor
  const deleteSupplier = useCallback(async (supplierId) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/suppliers/${supplierId}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al eliminar proveedor');
      }

      // Remover el proveedor de la lista local
      setSuppliers((prev) => prev.filter((s) => s.id !== supplierId));
      setTotal((prev) => prev - 1);

      return true;
    } catch (err) {
      console.error('Error deleting supplier:', err);
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  // Función para eliminación masiva de proveedores
  const bulkDeleteSuppliers = useCallback(async (supplierIds) => {
    try {
      setLoading(true);
      setError(null);

      // Eliminar proveedores uno por uno (ya que no hay endpoint bulk-delete)
      const results = {
        success: [],
        failed: [],
      };

      for (const supplierId of supplierIds) {
        try {
          await deleteSupplier(supplierId);
          const supplier = suppliers.find((s) => s.id === supplierId);
          results.success.push(supplier || { id: supplierId });
        } catch (err) {
          const supplier = suppliers.find((s) => s.id === supplierId);
          results.failed.push(supplier || { id: supplierId });
        }
      }

      return { results };
    } catch (err) {
      console.error('Error bulk deleting suppliers:', err);
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [suppliers, deleteSupplier]);

  // Cargar proveedores automáticamente cuando cambian los parámetros
  useEffect(() => {
    if (autoFetch) {
      fetchSuppliers();
    }
  }, [autoFetch, fetchSuppliers]);

  return {
    suppliers,
    loading,
    error,
    total,
    totalPages,
    fetchSuppliers,
    getSupplier,
    createSupplier,
    updateSupplier,
    deleteSupplier,
    bulkDeleteSuppliers,
    refetch: fetchSuppliers,
  };
};

export default useSuppliers;

