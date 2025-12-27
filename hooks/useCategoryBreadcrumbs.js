import { useState, useCallback, useEffect } from 'react';

/**
 * Hook para gestionar breadcrumbs de categorías
 */
export function useCategoryBreadcrumbs(categoryId) {
  const [breadcrumbs, setBreadcrumbs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  /**
   * Cargar breadcrumbs de una categoría
   */
  const loadBreadcrumbs = useCallback(async (id) => {
    if (!id) {
      setBreadcrumbs([]);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/categories/${id}/breadcrumbs`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al cargar breadcrumbs');
      }

      setBreadcrumbs(data.breadcrumbs || []);
      return data.breadcrumbs;
    } catch (err) {
      console.error('Error al cargar breadcrumbs:', err);
      setError(err.message);
      setBreadcrumbs([]);
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  // Cargar automáticamente cuando cambia categoryId
  useEffect(() => {
    if (categoryId) {
      loadBreadcrumbs(categoryId);
    } else {
      setBreadcrumbs([]);
    }
  }, [categoryId, loadBreadcrumbs]);

  return {
    breadcrumbs,
    loading,
    error,
    loadBreadcrumbs,
  };
}

