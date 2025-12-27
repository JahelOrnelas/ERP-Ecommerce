import { useState, useEffect, useCallback } from 'react';

const useCharacteristics = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Estados para cada característica
  const [years, setYears] = useState([]);
  const [brands, setBrands] = useState([]);
  const [models, setModels] = useState([]);
  const [colors, setColors] = useState([]);
  const [sizes, setSizes] = useState([]);

  // Función genérica para hacer requests
  const makeRequest = async (url, options = {}) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(url, {
        headers: {
          'Content-Type': 'application/json',
        },
        ...options,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error en la petición');
      }

      return data;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // ========== YEARS ==========
  const fetchYears = useCallback(async () => {
    try {
      const data = await makeRequest('/api/characteristics/years');
      setYears(data.years || []);
      return data.years || [];
    } catch (err) {
      console.error('Error fetching years:', err);
      return [];
    }
  }, []);

  const createYear = useCallback(async (yearData) => {
    try {
      const data = await makeRequest('/api/characteristics/years', {
        method: 'POST',
        body: JSON.stringify(yearData),
      });
      await fetchYears(); // Refrescar lista
      return data;
    } catch (err) {
      console.error('Error creating year:', err);
      throw err;
    }
  }, [fetchYears]);

  const updateYear = useCallback(async (id, yearData) => {
    try {
      const data = await makeRequest(`/api/characteristics/years/${id}`, {
        method: 'PUT',
        body: JSON.stringify(yearData),
      });
      await fetchYears(); // Refrescar lista
      return data;
    } catch (err) {
      console.error('Error updating year:', err);
      throw err;
    }
  }, [fetchYears]);

  // ========== UTILITY FUNCTIONS ==========
  const fetchAll = useCallback(async () => {
    try {
      setLoading(true);
      // Hacer fetch directo sin dependencias circulares
      const [yearsData, brandsData, modelsData, colorsData, sizesData] = await Promise.all([
        makeRequest('/api/characteristics/years'),
        makeRequest('/api/characteristics/brands'),
        makeRequest('/api/characteristics/models'),
        makeRequest('/api/characteristics/colors'),
        makeRequest('/api/characteristics/sizes'),
      ]);

      setYears(yearsData.years || []);
      setBrands(brandsData.brands || []);
      setModels(modelsData.models || []);
      setColors(colorsData.colors || []);
      setSizes(sizesData.sizes || []);
    } catch (err) {
      console.error('Error fetching all characteristics:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const deleteYear = useCallback(async (id) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/characteristics/years/${id}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error en la petición');
      }

      // Refrescar todas las listas relacionadas
      await fetchAll();
      return data;
    } catch (err) {
      console.error('Error deleting year:', err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [fetchAll]);

  // ========== BRANDS ==========
  const fetchBrands = useCallback(async () => {
    try {
      const data = await makeRequest('/api/characteristics/brands');
      setBrands(data.brands || []);
      return data.brands || [];
    } catch (err) {
      console.error('Error fetching brands:', err);
      return [];
    }
  }, []);

  const createBrand = useCallback(async (brandData) => {
    try {
      const data = await makeRequest('/api/characteristics/brands', {
        method: 'POST',
        body: JSON.stringify(brandData),
      });
      await fetchBrands(); // Refrescar lista
      return data;
    } catch (err) {
      console.error('Error creating brand:', err);
      throw err;
    }
  }, [fetchBrands]);

  const updateBrand = useCallback(async (id, brandData) => {
    try {
      const data = await makeRequest(`/api/characteristics/brands/${id}`, {
        method: 'PUT',
        body: JSON.stringify(brandData),
      });
      await fetchBrands(); // Refrescar lista
      return data;
    } catch (err) {
      console.error('Error updating brand:', err);
      throw err;
    }
  }, [fetchBrands]);

  const deleteBrand = useCallback(async (id) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/characteristics/brands/${id}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error en la petición');
      }

      // Refrescar todas las listas relacionadas
      await fetchAll();
      return data;
    } catch (err) {
      console.error('Error deleting brand:', err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [fetchAll]);

  // ========== MODELS ==========
  const fetchModels = useCallback(async () => {
    try {
      const data = await makeRequest('/api/characteristics/models');
      setModels(data.models || []);
      return data.models || [];
    } catch (err) {
      console.error('Error fetching models:', err);
      return [];
    }
  }, []);

  const createModel = useCallback(async (modelData) => {
    try {
      const data = await makeRequest('/api/characteristics/models', {
        method: 'POST',
        body: JSON.stringify(modelData),
      });
      await fetchModels(); // Refrescar lista
      return data;
    } catch (err) {
      console.error('Error creating model:', err);
      throw err;
    }
  }, [fetchModels]);

  const updateModel = useCallback(async (id, modelData) => {
    try {
      const data = await makeRequest(`/api/characteristics/models/${id}`, {
        method: 'PUT',
        body: JSON.stringify(modelData),
      });
      await fetchModels(); // Refrescar lista
      return data;
    } catch (err) {
      console.error('Error updating model:', err);
      throw err;
    }
  }, [fetchModels]);

  const deleteModel = useCallback(async (id) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/characteristics/models/${id}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error en la petición');
      }

      // Refrescar todas las listas relacionadas
      await fetchAll();
      return data;
    } catch (err) {
      console.error('Error deleting model:', err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [fetchAll]);

  // ========== COLORS ==========
  const fetchColors = useCallback(async () => {
    try {
      const data = await makeRequest('/api/characteristics/colors');
      setColors(data.colors || []);
      return data.colors || [];
    } catch (err) {
      console.error('Error fetching colors:', err);
      return [];
    }
  }, []);

  const createColor = useCallback(async (colorData) => {
    try {
      const data = await makeRequest('/api/characteristics/colors', {
        method: 'POST',
        body: JSON.stringify(colorData),
      });
      await fetchColors(); // Refrescar lista
      return data;
    } catch (err) {
      console.error('Error creating color:', err);
      throw err;
    }
  }, [fetchColors]);

  const updateColor = useCallback(async (id, colorData) => {
    try {
      const data = await makeRequest(`/api/characteristics/colors/${id}`, {
        method: 'PUT',
        body: JSON.stringify(colorData),
      });
      await fetchColors(); // Refrescar lista
      return data;
    } catch (err) {
      console.error('Error updating color:', err);
      throw err;
    }
  }, [fetchColors]);

  const deleteColor = useCallback(async (id) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/characteristics/colors/${id}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error en la petición');
      }

      // Refrescar todas las listas para actualizar contadores
      await fetchAll();
      return data;
    } catch (err) {
      console.error('Error deleting color:', err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [fetchAll]);

  // ========== SIZES ==========
  const fetchSizes = useCallback(async () => {
    try {
      const data = await makeRequest('/api/characteristics/sizes');
      setSizes(data.sizes || []);
      return data.sizes || [];
    } catch (err) {
      console.error('Error fetching sizes:', err);
      return [];
    }
  }, []);

  const createSize = useCallback(async (sizeData) => {
    try {
      const data = await makeRequest('/api/characteristics/sizes', {
        method: 'POST',
        body: JSON.stringify(sizeData),
      });
      await fetchSizes(); // Refrescar lista
      return data;
    } catch (err) {
      console.error('Error creating size:', err);
      throw err;
    }
  }, [fetchSizes]);

  const updateSize = useCallback(async (id, sizeData) => {
    try {
      const data = await makeRequest(`/api/characteristics/sizes/${id}`, {
        method: 'PUT',
        body: JSON.stringify(sizeData),
      });
      await fetchSizes(); // Refrescar lista
      return data;
    } catch (err) {
      console.error('Error updating size:', err);
      throw err;
    }
  }, [fetchSizes]);

  const deleteSize = useCallback(async (id) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/characteristics/sizes/${id}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error en la petición');
      }

      // Refrescar todas las listas para actualizar contadores
      await fetchAll();
      return data;
    } catch (err) {
      console.error('Error deleting size:', err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [fetchAll]);

  // ========== RELATIONSHIPS ==========
  const manageYearRelations = useCallback(async (yearId, type, relatedId, action = 'add') => {
    try {
      const url = `/api/characteristics/years/${yearId}/relations`;
      const method = action === 'add' ? 'POST' : 'DELETE';
      const body = action === 'add'
        ? JSON.stringify({ type, relatedId })
        : undefined;
      const searchParams = action === 'remove'
        ? `?type=${type}&relatedId=${relatedId}`
        : '';

      const data = await makeRequest(`${url}${searchParams}`, {
        method,
        body,
      });
      await fetchYears(); // Refrescar lista
      return data;
    } catch (err) {
      console.error('Error managing year relations:', err);
      throw err;
    }
  }, [fetchYears]);

  const manageBrandRelations = useCallback(async (brandId, type, relatedId, action = 'add') => {
    try {
      const url = `/api/characteristics/brands/${brandId}/relations`;
      const method = action === 'add' ? 'POST' : 'DELETE';
      const body = action === 'add'
        ? JSON.stringify({ type, relatedId })
        : undefined;
      const searchParams = action === 'remove'
        ? `?type=${type}&relatedId=${relatedId}`
        : '';

      const data = await makeRequest(`${url}${searchParams}`, {
        method,
        body,
      });
      await fetchBrands(); // Refrescar lista
      return data;
    } catch (err) {
      console.error('Error managing brand relations:', err);
      throw err;
    }
  }, [fetchBrands]);

  const manageModelRelations = useCallback(async (modelId, type, relatedId, action = 'add') => {
    try {
      const url = `/api/characteristics/models/${modelId}/relations`;
      const method = action === 'add' ? 'POST' : 'DELETE';
      const body = action === 'add'
        ? JSON.stringify({ type, relatedId })
        : undefined;
      const searchParams = action === 'remove'
        ? `?type=${type}&relatedId=${relatedId}`
        : '';

      const data = await makeRequest(`${url}${searchParams}`, {
        method,
        body,
      });
      await fetchModels(); // Refrescar lista
      return data;
    } catch (err) {
      console.error('Error managing model relations:', err);
      throw err;
    }
  }, [fetchModels]);


  const clearError = useCallback(() => {
    setError(null);
  }, []);

  return {
    // Estados
    loading,
    error,
    years,
    brands,
    models,
    colors,
    sizes,

    // Funciones de Years
    fetchYears,
    createYear,
    updateYear,
    deleteYear,

    // Funciones de Brands
    fetchBrands,
    createBrand,
    updateBrand,
    deleteBrand,

    // Funciones de Models
    fetchModels,
    createModel,
    updateModel,
    deleteModel,

    // Funciones de Colors
    fetchColors,
    createColor,
    updateColor,
    deleteColor,

    // Funciones de Sizes
    fetchSizes,
    createSize,
    updateSize,
    deleteSize,

    // Funciones de relaciones
    manageYearRelations,
    manageBrandRelations,
    manageModelRelations,

    // Utilidades
    fetchAll,
    clearError,
  };
};

export default useCharacteristics;
