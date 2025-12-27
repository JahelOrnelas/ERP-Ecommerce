import { useState, useEffect, useCallback } from 'react';

/**
 * Hook para gestionar clientes desde la API
 * @param {Object} options - Opciones de configuración
 * @param {string} options.search - Término de búsqueda
 * @param {number} options.page - Página actual
 * @param {number} options.limit - Límite de clientes por página
 * @param {boolean} options.autoFetch - Si debe cargar automáticamente al montar
 */
export const useCustomers = (options = {}) => {
  const {
    search = '',
    page = 1,
    limit = 50,
    autoFetch = true,
  } = options;

  const [customers, setCustomers] = useState([]);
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

    return `/api/customers?${queryParams.toString()}`;
  }, []);

  // Función para obtener clientes
  const fetchCustomers = useCallback(async (customParams = {}) => {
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
        throw new Error(errorData.error || 'Error al obtener clientes');
      }

      const data = await response.json();
      setCustomers(data.customers || []);
      setTotal(data.total || 0);
      setTotalPages(data.totalPages || 0);

      return data;
    } catch (err) {
      console.error('Error fetching customers:', err);
      setError(err.message);
      return null;
    } finally {
      setLoading(false);
    }
  }, [search, page, limit, buildUrl]);

  // Función para obtener un cliente específico
  const getCustomer = useCallback(async (customerId) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/customers/${customerId}`);

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al obtener cliente');
      }

      const data = await response.json();
      return data.customer;
    } catch (err) {
      console.error('Error fetching customer:', err);
      setError(err.message);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  // Función para crear un cliente
  const createCustomer = useCallback(async (customerData) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch('/api/customers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(customerData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al crear cliente');
      }

      const data = await response.json();

      // Recargar la lista de clientes
      await fetchCustomers();

      return data.customer;
    } catch (err) {
      console.error('Error creating customer:', err);
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [fetchCustomers]);

  // Función para actualizar un cliente
  const updateCustomer = useCallback(async (customerId, customerData) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/customers/${customerId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(customerData),
      });

      if (!response.ok) {
        let errorMessage = 'Error al actualizar cliente';
        try {
          const contentType = response.headers.get('content-type');
          if (contentType && contentType.includes('application/json')) {
            const errorData = await response.json();
            errorMessage = errorData.error || errorMessage;
          } else {
            const text = await response.text();
            errorMessage = text || errorMessage;
          }
        } catch (parseError) {
          // Si no se puede parsear la respuesta, usar el mensaje por defecto
          errorMessage = `Error ${response.status}: ${response.statusText || 'Error al actualizar cliente'}`;
        }
        throw new Error(errorMessage);
      }

      const data = await response.json();

      // Actualizar el cliente en la lista local
      setCustomers((prev) =>
        prev.map((c) => (c.id === customerId ? data.customer : c))
      );

      return data.customer;
    } catch (err) {
      console.error('Error updating customer:', err);
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  // Función para eliminar un cliente
  const deleteCustomer = useCallback(async (customerId) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/customers/${customerId}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al eliminar cliente');
      }

      // Remover el cliente de la lista local
      setCustomers((prev) => prev.filter((c) => c.id !== customerId));
      setTotal((prev) => prev - 1);

      return true;
    } catch (err) {
      console.error('Error deleting customer:', err);
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  // Función para reactivar un cliente eliminado
  const reactivateCustomer = useCallback(async (customerId) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/customers/${customerId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reactivate' }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al reactivar cliente');
      }

      const data = await response.json();

      // Actualizar el cliente en la lista local
      setCustomers((prev) =>
        prev.map((c) => (c.id === customerId ? data.customer : c))
      );

      return data.customer;
    } catch (err) {
      console.error('Error reactivating customer:', err);
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  // Función para eliminación masiva de clientes
  const bulkDeleteCustomers = useCallback(async (customerIds) => {
    try {
      setLoading(true);
      setError(null);

      // Eliminar clientes uno por uno (ya que no hay endpoint bulk-delete)
      const results = {
        success: [],
        failed: [],
      };

      for (const customerId of customerIds) {
        try {
          await deleteCustomer(customerId);
          const customer = customers.find((c) => c.id === customerId);
          results.success.push(customer || { id: customerId });
        } catch (err) {
          const customer = customers.find((c) => c.id === customerId);
          results.failed.push(customer || { id: customerId });
        }
      }

      return { results };
    } catch (err) {
      console.error('Error bulk deleting customers:', err);
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [customers, deleteCustomer]);

  // Cargar clientes automáticamente cuando cambian los parámetros
  useEffect(() => {
    if (autoFetch) {
      fetchCustomers();
    }
  }, [autoFetch, fetchCustomers]);

  return {
    customers,
    loading,
    error,
    total,
    totalPages,
    fetchCustomers,
    getCustomer,
    createCustomer,
    updateCustomer,
    deleteCustomer,
    reactivateCustomer,
    bulkDeleteCustomers,
    refetch: fetchCustomers,
  };
};

export default useCustomers;

