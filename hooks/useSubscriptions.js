import { useState, useEffect, useCallback } from 'react';

/**
 * Hook para gestionar suscripciones/membresías desde la API
 * @param {Object} options - Opciones de configuración
 * @param {string} options.search - Término de búsqueda
 * @param {string} options.status - Filtrar por estado
 * @param {string} options.planId - Filtrar por plan
 * @param {string} options.tenantId - Filtrar por tenant
 * @param {boolean} options.autoFetch - Si debe cargar automáticamente al montar
 */
export const useSubscriptions = (options = {}) => {
  const {
    search = '',
    status = '',
    planId = '',
    tenantId = '',
    autoFetch = true,
  } = options;

  const [subscriptions, setSubscriptions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [total, setTotal] = useState(0);

  // Función para construir la URL con parámetros
  const buildUrl = useCallback((params = {}) => {
    const queryParams = new URLSearchParams();

    if (params.search) queryParams.append('search', params.search);
    if (params.status) queryParams.append('status', params.status);
    if (params.planId) queryParams.append('planId', params.planId);
    if (params.tenantId) queryParams.append('tenantId', params.tenantId);

    return `/api/admin/subscriptions?${queryParams.toString()}`;
  }, []);

  // Función para obtener suscripciones
  const fetchSubscriptions = useCallback(async (customParams = {}) => {
    try {
      setLoading(true);
      setError(null);

      const params = {
        search: customParams.search ?? search,
        status: customParams.status ?? status,
        planId: customParams.planId ?? planId,
        tenantId: customParams.tenantId ?? tenantId,
      };

      const url = buildUrl(params);
      const response = await fetch(url);

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al obtener suscripciones');
      }

      const data = await response.json();
      setSubscriptions(data.subscriptions || []);
      setTotal(data.total || data.subscriptions?.length || 0);

      return data;
    } catch (err) {
      console.error('Error fetching subscriptions:', err);
      setError(err.message);
      return null;
    } finally {
      setLoading(false);
    }
  }, [search, status, planId, tenantId, buildUrl]);

  // Función para obtener una suscripción específica
  const getSubscription = useCallback(async (subscriptionId) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/admin/subscriptions/${subscriptionId}`);

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al obtener suscripción');
      }

      const data = await response.json();
      return data.subscription;
    } catch (err) {
      console.error('Error fetching subscription:', err);
      setError(err.message);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  // Cargar suscripciones automáticamente cuando cambian los parámetros
  useEffect(() => {
    if (autoFetch) {
      fetchSubscriptions();
    }
  }, [autoFetch, fetchSubscriptions]);

  return {
    subscriptions,
    loading,
    error,
    total,
    fetchSubscriptions,
    getSubscription,
    refetch: fetchSubscriptions,
  };
};

export default useSubscriptions;

