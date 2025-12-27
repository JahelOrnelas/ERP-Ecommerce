import { useState, useEffect, useCallback } from 'react';

/**
 * Hook para gestionar productos desde la API
 * @param {Object} options - Opciones de configuración
 * @param {string} options.search - Término de búsqueda
 * @param {string} options.categoryId - ID de categoría para filtrar
 * @param {boolean} options.isActive - Filtrar por estado activo/inactivo
 * @param {number} options.page - Página actual
 * @param {number} options.limit - Límite de productos por página
 * @param {boolean} options.autoFetch - Si debe cargar automáticamente al montar
 */
export const useProducts = (options = {}) => {
  const {
    search = '',
    categoryId = null,
    isActive = null,
    page = 1,
    limit = 50,
    autoFetch = true,
  } = options;

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  // Función para construir la URL con parámetros
  const buildUrl = useCallback((params = {}) => {
    const queryParams = new URLSearchParams();

    if (params.search) queryParams.append('search', params.search);
    if (params.categoryId) queryParams.append('categoryId', params.categoryId);
    if (params.isActive !== null && params.isActive !== undefined) {
      queryParams.append('isActive', params.isActive.toString());
    }
    if (params.page) queryParams.append('page', params.page.toString());
    if (params.limit) queryParams.append('limit', params.limit.toString());

    return `/api/products?${queryParams.toString()}`;
  }, []);

  // Función para obtener productos
  const fetchProducts = useCallback(async (customParams = {}) => {
    try {
      setLoading(true);
      setError(null);

      const params = {
        search: customParams.search ?? search,
        categoryId: customParams.categoryId ?? categoryId,
        isActive: customParams.isActive ?? isActive,
        page: customParams.page ?? page,
        limit: customParams.limit ?? limit,
      };

      const url = buildUrl(params);
      const response = await fetch(url);

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al obtener productos');
      }

      const data = await response.json();
      setProducts(data.products || []);
      setTotal(data.total || 0);
      setTotalPages(data.totalPages || 0);

      return data;
    } catch (err) {
      console.error('Error fetching products:', err);
      setError(err.message);
      return null;
    } finally {
      setLoading(false);
    }
  }, [search, categoryId, isActive, page, limit, buildUrl]);

  // Función para obtener un producto específico
  const getProduct = useCallback(async (productId) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/products/${productId}`);

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al obtener producto');
      }

      const data = await response.json();
      return data.product;
    } catch (err) {
      console.error('Error fetching product:', err);
      setError(err.message);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  // Función para crear un producto
  const createProduct = useCallback(async (productData) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch('/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(productData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al crear producto');
      }

      const data = await response.json();

      // Recargar la lista de productos
      await fetchProducts();

      return data.product;
    } catch (err) {
      console.error('Error creating product:', err);
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [fetchProducts]);

  // Función para actualizar un producto
  const updateProduct = useCallback(async (productId, productData) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/products/${productId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(productData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al actualizar producto');
      }

      const data = await response.json();

      // Actualizar el producto en la lista local
      setProducts((prev) =>
        prev.map((p) => (p.id === productId ? data.product : p))
      );

      return data.product;
    } catch (err) {
      console.error('Error updating product:', err);
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  // Función para eliminar un producto
  const deleteProduct = useCallback(async (productId) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/products/${productId}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al eliminar producto');
      }

      // Remover el producto de la lista local
      setProducts((prev) => prev.filter((p) => p.id !== productId));
      setTotal((prev) => prev - 1);

      return true;
    } catch (err) {
      console.error('Error deleting product:', err);
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  // Función para eliminación masiva de productos
  const bulkDeleteProducts = useCallback(async (productIds) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch('/api/products/bulk-delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productIds }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al eliminar productos');
      }

      const data = await response.json();

      // Remover productos exitosos de la lista local
      const successfulIds = data.results.success.map(p => p.id);
      setProducts((prev) => prev.filter((p) => !successfulIds.includes(p.id)));
      setTotal((prev) => prev - successfulIds.length);

      return data;
    } catch (err) {
      console.error('Error bulk deleting products:', err);
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  // Cargar productos automáticamente cuando cambian los parámetros
  useEffect(() => {
    if (autoFetch) {
      fetchProducts();
    }
  }, [autoFetch, fetchProducts]);

  // Escuchar cambios de sucursal para actualizar productos automáticamente
  useEffect(() => {
    const handleBranchChange = () => {
      if (autoFetch) {
        console.log('🔄 Sucursal cambiada, actualizando productos...');
        fetchProducts();
      }
    };

    // Escuchar el evento de cambio de sucursal
    window.addEventListener('branchChanged', handleBranchChange);

    // Limpiar el listener al desmontar
    return () => {
      window.removeEventListener('branchChanged', handleBranchChange);
    };
  }, [autoFetch, fetchProducts]);

  return {
    products,
    loading,
    error,
    total,
    totalPages,
    fetchProducts,
    getProduct,
    createProduct,
    updateProduct,
    deleteProduct,
    bulkDeleteProducts,
    refetch: fetchProducts,
  };
};

export default useProducts;

