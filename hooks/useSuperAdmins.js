import { useState, useEffect, useCallback } from 'react';

/**
 * Hook para gestionar superadmins desde la API
 * @param {Object} options - Opciones de configuración
 * @param {string} options.search - Término de búsqueda
 * @param {string} options.status - Filtrar por estado
 * @param {boolean} options.autoFetch - Si debe cargar automáticamente al montar
 */
export const useSuperAdmins = (options = {}) => {
  const {
    search = '',
    status = '',
    autoFetch = true,
  } = options;

  const [superAdmins, setSuperAdmins] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [total, setTotal] = useState(0);

  // Función para construir la URL con parámetros
  const buildUrl = useCallback((params = {}) => {
    const queryParams = new URLSearchParams();

    if (params.search) queryParams.append('search', params.search);
    if (params.status) queryParams.append('status', params.status);

    const queryString = queryParams.toString();
    return `/api/admin/users${queryString ? `?${queryString}` : ''}`;
  }, []);

  // Función para obtener superadmins
  const fetchSuperAdmins = useCallback(async (customParams = {}) => {
    try {
      setLoading(true);
      setError(null);

      const params = {
        search: customParams.search ?? search,
        status: customParams.status ?? status,
      };

      const url = buildUrl(params);
      const response = await fetch(url);

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al obtener superadmins');
      }

      const data = await response.json();
      setSuperAdmins(data.users || []);
      setTotal(data.total || data.users?.length || 0);

      return data;
    } catch (err) {
      console.error('Error fetching superadmins:', err);
      setError(err.message);
      return null;
    } finally {
      setLoading(false);
    }
  }, [search, status, buildUrl]);

  // Función para obtener un superadmin específico
  const getSuperAdmin = useCallback(async (userId) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/admin/users/${userId}`);

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al obtener superadmin');
      }

      const data = await response.json();
      return data.user;
    } catch (err) {
      console.error('Error fetching superadmin:', err);
      setError(err.message);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  // Función para crear un superadmin
  const createSuperAdmin = useCallback(async (userData) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al crear superadmin');
      }

      const data = await response.json();

      // Recargar la lista de superadmins
      await fetchSuperAdmins();

      return data.user;
    } catch (err) {
      console.error('Error creating superadmin:', err);
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [fetchSuperAdmins]);

  // Función para actualizar un superadmin
  const updateSuperAdmin = useCallback(async (userId, userData) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/admin/users/${userId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al actualizar superadmin');
      }

      const data = await response.json();

      // Actualizar el superadmin en la lista local
      setSuperAdmins((prev) =>
        prev.map((u) => (u.id === userId ? data.user : u))
      );

      return data.user;
    } catch (err) {
      console.error('Error updating superadmin:', err);
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  // Función para eliminar un superadmin
  const deleteSuperAdmin = useCallback(async (userId) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/admin/users/${userId}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al eliminar superadmin');
      }

      // Remover el superadmin de la lista local
      setSuperAdmins((prev) => prev.filter((u) => u.id !== userId));
      setTotal((prev) => prev - 1);

      return true;
    } catch (err) {
      console.error('Error deleting superadmin:', err);
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  // Función para cambiar el estado de un superadmin
  const toggleSuperAdminStatus = useCallback(async (userId, newStatus) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/admin/users/${userId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al actualizar estado del superadmin');
      }

      const data = await response.json();

      // Actualizar el superadmin en la lista local
      setSuperAdmins((prev) =>
        prev.map((u) => (u.id === userId ? data.user : u))
      );

      return data.user;
    } catch (err) {
      console.error('Error toggling superadmin status:', err);
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  // Cargar superadmins automáticamente cuando cambian los parámetros
  useEffect(() => {
    if (autoFetch) {
      fetchSuperAdmins();
    }
  }, [autoFetch, fetchSuperAdmins]);

  return {
    superAdmins,
    loading,
    error,
    total,
    fetchSuperAdmins,
    getSuperAdmin,
    createSuperAdmin,
    updateSuperAdmin,
    deleteSuperAdmin,
    toggleSuperAdminStatus,
    refetch: fetchSuperAdmins,
  };
};

export default useSuperAdmins;

