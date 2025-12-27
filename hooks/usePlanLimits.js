import { useState, useEffect, useCallback } from 'react';

/**
 * Hook para gestionar límites de planes
 * Proporciona funciones para obtener límites disponibles y gestionar planes con límites
 */
export const usePlanLimits = (options = {}) => {
  const { autoFetch = false } = options;

  const [limits, setLimits] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  /**
   * Obtiene todos los límites disponibles agrupados por categoría
   */
  const fetchLimits = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/admin/plan-limits');
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al obtener los límites');
      }

      setLimits(data.data || []);
      return data.data;
    } catch (err) {
      console.error('Error fetching plan limits:', err);
      setError(err.message);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Obtiene un plan específico con sus límites
   */
  const fetchPlanWithLimits = useCallback(async (planId) => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/admin/plans/${planId}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al obtener el plan');
      }

      return data.data;
    } catch (err) {
      console.error('Error fetching plan with limits:', err);
      setError(err.message);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Crea un nuevo plan con sus límites
   */
  const createPlan = useCallback(async (planData) => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/admin/plans', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(planData),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al crear el plan');
      }

      return data.data;
    } catch (err) {
      console.error('Error creating plan:', err);
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Actualiza un plan existente con sus límites
   */
  const updatePlan = useCallback(async (planId, planData) => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/admin/plans/${planId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(planData),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al actualizar el plan');
      }

      return data.data;
    } catch (err) {
      console.error('Error updating plan:', err);
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Elimina un plan
   */
  const deletePlan = useCallback(async (planId) => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/admin/plans/${planId}`, {
        method: 'DELETE',
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al eliminar el plan');
      }

      return true;
    } catch (err) {
      console.error('Error deleting plan:', err);
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Valida si un plan puede ser editado (siempre permitido, excepto precio)
   */
  const canEditPlan = useCallback((plan) => {
    if (!plan) return false;
    return true; // Siempre se puede editar, pero el precio puede estar restringido
  }, []);

  /**
   * Valida si el precio de un plan puede ser editado
   */
  const canEditPrice = useCallback((plan) => {
    if (!plan) return false;
    const hasSubscriptions = (plan._count?.subscriptions || 0) > 0;
    const isSyncedWithStripe = !!plan.stripeProductId;
    return !hasSubscriptions && !isSyncedWithStripe;
  }, []);

  /**
   * Valida si un plan puede ser eliminado
   */
  const canDeletePlan = useCallback((plan) => {
    if (!plan) return false;
    return (plan._count?.subscriptions || 0) === 0;
  }, []);

  // Auto-fetch si está habilitado
  useEffect(() => {
    if (autoFetch) {
      fetchLimits();
    }
  }, [autoFetch, fetchLimits]);

  return {
    limits,
    loading,
    error,
    fetchLimits,
    fetchPlanWithLimits,
    createPlan,
    updatePlan,
    deletePlan,
    canEditPlan,
    canEditPrice,
    canDeletePlan,
  };
};

export default usePlanLimits;

