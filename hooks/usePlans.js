import { useState, useEffect, useCallback } from 'react';

/**
 * Hook para gestionar planes desde la API
 * @param {Object} options - Opciones de configuración
 * @param {string} options.search - Término de búsqueda
 * @param {string} options.billingCycle - Filtrar por ciclo de facturación
 * @param {boolean} options.autoFetch - Si debe cargar automáticamente al montar
 */
export const usePlans = (options = {}) => {
  const {
    search = '',
    billingCycle = '',
    autoFetch = true,
  } = options;

  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [total, setTotal] = useState(0);

  // Función para construir la URL con parámetros
  const buildUrl = useCallback((params = {}) => {
    const queryParams = new URLSearchParams();

    if (params.search) queryParams.append('search', params.search);
    if (params.billingCycle) queryParams.append('billingCycle', params.billingCycle);

    // Usar endpoint de admin que incluye límites
    return `/api/admin/plans?${queryParams.toString()}`;
  }, []);

  // Función para obtener planes
  const fetchPlans = useCallback(async (customParams = {}) => {
    try {
      setLoading(true);
      setError(null);

      const params = {
        search: customParams.search ?? search,
        billingCycle: customParams.billingCycle ?? billingCycle,
      };

      const url = buildUrl(params);
      const response = await fetch(url);

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al obtener planes');
      }

      const data = await response.json();
      // El endpoint de admin devuelve { success: true, data: [...] }
      // El endpoint público devuelve { plans: [...] }
      const plansList = data.data || data.plans || [];
      setPlans(plansList);
      setTotal(data.total || plansList.length || 0);

      return data;
    } catch (err) {
      console.error('Error fetching plans:', err);
      setError(err.message);
      return null;
    } finally {
      setLoading(false);
    }
  }, [search, billingCycle, buildUrl]);

  // Función para obtener un plan específico
  const getPlan = useCallback(async (planId) => {
    try {
      setLoading(true);
      setError(null);

      // Usar endpoint de admin que incluye límites
      const response = await fetch(`/api/admin/plans/${planId}`);

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al obtener plan');
      }

      const data = await response.json();
      // El endpoint de admin devuelve { success: true, data: {...} }
      return data.data || data.plan;
    } catch (err) {
      console.error('Error fetching plan:', err);
      setError(err.message);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  // Función para crear un plan
  const createPlan = useCallback(async (planData) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch('/api/plans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(planData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al crear plan');
      }

      const data = await response.json();

      // Recargar la lista de planes
      await fetchPlans();

      return data.plan;
    } catch (err) {
      console.error('Error creating plan:', err);
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [fetchPlans]);

  // Función para actualizar un plan
  const updatePlan = useCallback(async (planId, planData) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/plans/${planId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(planData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al actualizar plan');
      }

      const data = await response.json();

      // Actualizar el plan en la lista local
      setPlans((prev) =>
        prev.map((p) => (p.id === planId ? data.plan : p))
      );

      return data.plan;
    } catch (err) {
      console.error('Error updating plan:', err);
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  // Función para eliminar un plan
  const deletePlan = useCallback(async (planId) => {
    try {
      setLoading(true);
      setError(null);

      // Usar endpoint de admin que incluye lógica de Stripe
      const response = await fetch(`/api/admin/plans/${planId}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || errorData.details || 'Error al eliminar plan');
      }

      const data = await response.json();

      // Recargar la lista de planes para reflejar los cambios
      await fetchPlans();

      return true;
    } catch (err) {
      console.error('Error deleting plan:', err);
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [fetchPlans]);

  // Función para sincronizar un plan con Stripe
  const syncPlanWithStripe = useCallback(async (planId) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/admin/plans/${planId}/sync-stripe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || errorData.details || 'Error al sincronizar plan con Stripe');
      }

      const data = await response.json();

      // Recargar la lista de planes para reflejar los cambios
      await fetchPlans();

      return data.data;
    } catch (err) {
      console.error('Error syncing plan with Stripe:', err);
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [fetchPlans]);

  // Función para cambiar el estado activo/inactivo de un plan
  const togglePlanActive = useCallback(async (planId, isActive) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/admin/plans/${planId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al actualizar el estado del plan');
      }

      const data = await response.json();

      // Recargar la lista de planes para reflejar los cambios
      await fetchPlans();

      return data.data;
    } catch (err) {
      console.error('Error toggling plan active:', err);
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [fetchPlans]);

  // Cargar planes automáticamente cuando cambian los parámetros
  useEffect(() => {
    if (autoFetch) {
      fetchPlans();
    }
  }, [autoFetch, fetchPlans]);

  return {
    plans,
    loading,
    error,
    total,
    fetchPlans,
    getPlan,
    createPlan,
    updatePlan,
    deletePlan,
    syncPlanWithStripe,
    togglePlanActive,
    refetch: fetchPlans,
  };
};

export default usePlans;

