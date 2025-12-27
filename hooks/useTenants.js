import { useState, useEffect, useCallback } from 'react';

/**
 * Hook para gestionar tenants desde la API
 * @param {Object} options - Opciones de configuración
 * @param {string} options.search - Término de búsqueda
 * @param {number} options.page - Página actual
 * @param {number} options.limit - Límite de tenants por página
 * @param {boolean} options.autoFetch - Si debe cargar automáticamente al montar
 */
export const useTenants = (options = {}) => {
  const {
    search = '',
    page = 1,
    limit = 50,
    autoFetch = true,
  } = options;

  const [tenants, setTenants] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  // Función para construir la URL con parámetros
  const buildUrl = useCallback((params = {}) => {
    const queryParams = new URLSearchParams();

    if (params.search) queryParams.append('search', params.search);
    if (params.page) queryParams.append('page', params.page.toString());
    if (params.limit) queryParams.append('limit', params.limit.toString());

    return `/api/tenants?${queryParams.toString()}`;
  }, []);

  // Función para obtener tenants
  const fetchTenants = useCallback(async (customParams = {}) => {
    try {
      setLoading(true);
      setError(null);

      const params = {
        search: customParams.search ?? search,
        page: customParams.page ?? page,
        limit: customParams.limit ?? limit,
      };

      const url = buildUrl(params);
      const response = await fetch(url);

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al obtener tenants');
      }

      const data = await response.json();
      setTenants(data.tenants || []);
      setTotal(data.total || data.tenants?.length || 0);
      setTotalPages(data.totalPages || 1);

      return data;
    } catch (err) {
      console.error('Error fetching tenants:', err);
      setError(err.message);
      return null;
    } finally {
      setLoading(false);
    }
  }, [search, page, limit, buildUrl]);

  // Función para obtener un tenant específico
  const getTenant = useCallback(async (tenantId) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/tenants/${tenantId}`);

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al obtener tenant');
      }

      const data = await response.json();
      return data.tenant;
    } catch (err) {
      console.error('Error fetching tenant:', err);
      setError(err.message);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  // Función para crear un tenant
  const createTenant = useCallback(async (tenantData) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch('/api/tenants', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(tenantData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al crear tenant');
      }

      const data = await response.json();

      // Recargar la lista de tenants
      await fetchTenants();

      return data.tenant;
    } catch (err) {
      console.error('Error creating tenant:', err);
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [fetchTenants]);

  // Función para actualizar un tenant
  const updateTenant = useCallback(async (tenantId, tenantData) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/tenants/${tenantId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(tenantData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al actualizar tenant');
      }

      const data = await response.json();

      // Actualizar el tenant en la lista local
      setTenants((prev) =>
        prev.map((t) => (t.id === tenantId ? data.tenant : t))
      );

      return data.tenant;
    } catch (err) {
      console.error('Error updating tenant:', err);
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  // Función para eliminar un tenant
  const deleteTenant = useCallback(async (tenantId) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/tenants/${tenantId}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al eliminar tenant');
      }

      // Remover el tenant de la lista local
      setTenants((prev) => prev.filter((t) => t.id !== tenantId));
      setTotal((prev) => prev - 1);

      return true;
    } catch (err) {
      console.error('Error deleting tenant:', err);
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  // Función para cambiar el estado de un tenant (activar/desactivar)
  const toggleTenantStatus = useCallback(async (tenantId, newStatus) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/tenants/${tenantId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al actualizar estado del tenant');
      }

      const data = await response.json();

      // Actualizar el tenant en la lista local
      setTenants((prev) =>
        prev.map((t) => (t.id === tenantId ? data.tenant : t))
      );

      return data.tenant;
    } catch (err) {
      console.error('Error toggling tenant status:', err);
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  // Función para eliminación masiva de tenants
  const bulkDeleteTenants = useCallback(async (tenantIds) => {
    try {
      setLoading(true);
      setError(null);

      // Eliminar tenants uno por uno (ya que no hay endpoint bulk-delete)
      const results = {
        success: [],
        failed: [],
      };

      for (const tenantId of tenantIds) {
        try {
          await deleteTenant(tenantId);
          const tenant = tenants.find((t) => t.id === tenantId);
          results.success.push(tenant || { id: tenantId });
        } catch (err) {
          const tenant = tenants.find((t) => t.id === tenantId);
          results.failed.push(tenant || { id: tenantId });
        }
      }

      return { results };
    } catch (err) {
      console.error('Error bulk deleting tenants:', err);
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [tenants, deleteTenant]);

  // Cargar tenants automáticamente cuando cambian los parámetros
  useEffect(() => {
    if (autoFetch) {
      fetchTenants();
    }
  }, [autoFetch, fetchTenants]);

  return {
    tenants,
    loading,
    error,
    total,
    totalPages,
    fetchTenants,
    getTenant,
    createTenant,
    updateTenant,
    deleteTenant,
    toggleTenantStatus,
    bulkDeleteTenants,
    refetch: fetchTenants,
  };
};

export default useTenants;

