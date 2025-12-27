import { useState, useCallback } from 'react';

/**
 * Hook para gestionar el estado del árbol de categorías
 */
export function useCategoryTree() {
  const [categories, setCategories] = useState([]); // Array plano normalizado
  const [rootCategories, setRootCategories] = useState([]); // Solo raíces
  const [expandedIds, setExpandedIds] = useState(new Set());
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  /**
   * Cargar categorías raíz
   */
  const loadRootCategories = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch('/api/categories?rootOnly=true');
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al cargar categorías');
      }

      setRootCategories(data.categories || []);

      // Actualizar el array normalizado
      setCategories(prev => {
        const newCategories = [...prev];
        data.categories.forEach(cat => {
          const index = newCategories.findIndex(c => c.id === cat.id);
          if (index >= 0) {
            newCategories[index] = cat;
          } else {
            newCategories.push(cat);
          }
        });
        return newCategories;
      });

      return data.categories;
    } catch (err) {
      console.error('Error al cargar categorías raíz:', err);
      setError(err.message);
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Cargar hijos de una categoría (lazy load)
   */
  const loadChildren = useCallback(async (categoryId) => {
    try {
      setError(null);

      const response = await fetch(`/api/categories/${categoryId}/children`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al cargar hijos');
      }

      // Actualizar el array normalizado
      setCategories(prev => {
        const newCategories = [...prev];
        data.children.forEach(cat => {
          const index = newCategories.findIndex(c => c.id === cat.id);
          if (index >= 0) {
            newCategories[index] = cat;
          } else {
            newCategories.push(cat);
          }
        });
        return newCategories;
      });

      return data.children;
    } catch (err) {
      console.error('Error al cargar hijos:', err);
      setError(err.message);
      return [];
    }
  }, []);

  /**
   * Expandir una categoría
   */
  const expandCategory = useCallback((categoryId) => {
    setExpandedIds(prev => {
      const newSet = new Set(prev);
      newSet.add(categoryId);
      return newSet;
    });
  }, []);

  /**
   * Colapsar una categoría
   */
  const collapseCategory = useCallback((categoryId) => {
    setExpandedIds(prev => {
      const newSet = new Set(prev);
      newSet.delete(categoryId);
      return newSet;
    });
  }, []);

  /**
   * Toggle expand/collapse
   */
  const toggleExpand = useCallback((categoryId) => {
    setExpandedIds(prev => {
      const newSet = new Set(prev);
      if (newSet.has(categoryId)) {
        newSet.delete(categoryId);
      } else {
        newSet.add(categoryId);
      }
      return newSet;
    });
  }, []);

  /**
   * Seleccionar una categoría
   */
  const selectCategory = useCallback((categoryId) => {
    setSelectedId(categoryId);
  }, []);

  /**
   * Crear nueva categoría
   */
  const createCategory = useCallback(async (data) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch('/api/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Error al crear categoría');
      }

      // Agregar al array normalizado
      setCategories(prev => [...prev, result.category]);

      // Si es raíz, agregar a rootCategories
      if (!data.parentId) {
        setRootCategories(prev => [...prev, result.category]);
      } else {
        // Si es una categoría anidada, refrescar la categoría padre
        // para que se actualice su lista de hijos
        setTimeout(() => {
          refreshCategory(data.parentId);
        }, 100);
      }

      return result;
    } catch (err) {
      console.error('Error al crear categoría:', err);
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Actualizar categoría
   */
  const updateCategory = useCallback(async (id, data) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/categories/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Error al actualizar categoría');
      }

      // Actualizar en el array normalizado
      setCategories(prev =>
        prev.map(cat => (cat.id === id ? result.category : cat))
      );

      // Actualizar en rootCategories si es raíz
      setRootCategories(prev =>
        prev.map(cat => (cat.id === id ? result.category : cat))
      );

      return result;
    } catch (err) {
      console.error('Error al actualizar categoría:', err);
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Eliminar categoría
   */
  const deleteCategory = useCallback(async (id) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/categories/${id}`, {
        method: 'DELETE',
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Error al eliminar categoría');
      }

      // Obtener la categoría antes de eliminarla para saber su parentId
      const categoryToDelete = categories.find(cat => cat.id === id);
      const parentId = categoryToDelete?.parentId;

      // Eliminar del array normalizado
      setCategories(prev => prev.filter(cat => cat.id !== id));

      // Eliminar de rootCategories si es raíz
      setRootCategories(prev => prev.filter(cat => cat.id !== id));

      // Deseleccionar si estaba seleccionada
      if (selectedId === id) {
        setSelectedId(null);
      }

      // Si tenía padre, refrescar la categoría padre para actualizar su estado de nodo/hoja
      if (parentId) {
        setTimeout(() => {
          refreshCategory(parentId);
        }, 100);
      }

      return result;
    } catch (err) {
      console.error('Error al eliminar categoría:', err);
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  /**
   * Mover categoría
   */
  const moveCategory = useCallback(async (id, newParentId) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/categories/${id}/move`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newParentId }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Error al mover categoría');
      }

      // Recargar para reflejar cambios en paths y depths
      await loadRootCategories();

      return result;
    } catch (err) {
      console.error('Error al mover categoría:', err);
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [loadRootCategories]);

  /**
   * Reordenar categorías hermanas
   */
  const reorderCategories = useCallback(async (parentId, orderedIds) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch('/api/categories/reorder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ parentId, categoryIds: orderedIds }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Error al reordenar categorías');
      }

      return result;
    } catch (err) {
      console.error('Error al reordenar categorías:', err);
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Buscar categorías
   */
  const searchCategories = useCallback(async (query) => {
    try {
      setError(null);

      const response = await fetch(`/api/categories/search?q=${encodeURIComponent(query)}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al buscar categorías');
      }

      return data.results || [];
    } catch (err) {
      console.error('Error al buscar categorías:', err);
      setError(err.message);
      return [];
    }
  }, []);

  /**
   * Obtener hijos de una categoría del estado local
   */
  const getChildren = useCallback((parentId) => {
    return categories.filter(cat => cat.parentId === parentId);
  }, [categories]);

  /**
   * Obtener una categoría por ID
   */
  const getCategoryById = useCallback((id) => {
    return categories.find(cat => cat.id === id);
  }, [categories]);

  /**
   * Refrescar una categoría específica
   */
  const refreshCategory = useCallback(async (id) => {
    try {
      const response = await fetch(`/api/categories/${id}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al refrescar categoría');
      }

      // Actualizar en el array normalizado
      setCategories(prev =>
        prev.map(cat => (cat.id === id ? data.category : cat))
      );

      // Actualizar en rootCategories si es raíz
      if (!data.category.parentId) {
        setRootCategories(prev =>
          prev.map(cat => (cat.id === id ? data.category : cat))
        );
      }

      return data.category;
    } catch (err) {
      console.error('Error al refrescar categoría:', err);
      return null;
    }
  }, []);

  return {
    categories,
    rootCategories,
    expandedIds,
    selectedId,
    loading,
    error,
    loadRootCategories,
    loadChildren,
    expandCategory,
    collapseCategory,
    toggleExpand,
    selectCategory,
    createCategory,
    updateCategory,
    deleteCategory,
    moveCategory,
    reorderCategories,
    searchCategories,
    getChildren,
    getCategoryById,
    refreshCategory,
  };
}

