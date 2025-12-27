import { useState, useCallback } from 'react';

/**
 * Hook personalizado para gestionar la facturación electrónica CFDI 4.0
 */
export function useBilling() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  /**
   * Obtener la configuración de facturación del tenant
   */
  const getBillingConfig = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch('/api/billing/config');
      
      if (!response.ok) {
        throw new Error('Error al obtener la configuración');
      }
      
      const data = await response.json();
      return data.data;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Actualizar la configuración de facturación
   */
  const updateBillingConfig = useCallback(async (config) => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch('/api/billing/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      });
      
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Error al actualizar la configuración');
      }
      
      const data = await response.json();
      return data.data;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Listar todos los emisores del tenant
   */
  const getEmitters = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch('/api/billing/emitters');
      
      if (!response.ok) {
        throw new Error('Error al obtener los emisores');
      }
      
      const data = await response.json();
      return data.data || [];
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Obtener un emisor específico
   */
  const getEmitter = useCallback(async (id) => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch(`/api/billing/emitters/${id}`);
      
      if (!response.ok) {
        throw new Error('Error al obtener el emisor');
      }
      
      const data = await response.json();
      return data.data;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Crear un nuevo emisor
   */
  const createEmitter = useCallback(async (emitterData) => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch('/api/billing/emitters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(emitterData),
      });
      
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Error al crear el emisor');
      }
      
      const data = await response.json();
      return data.data;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Actualizar un emisor existente
   */
  const updateEmitter = useCallback(async (id, emitterData) => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch(`/api/billing/emitters/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(emitterData),
      });
      
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Error al actualizar el emisor');
      }
      
      const data = await response.json();
      return data.data;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Eliminar un emisor
   */
  const deleteEmitter = useCallback(async (id) => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch(`/api/billing/emitters/${id}`, {
        method: 'DELETE',
      });
      
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Error al eliminar el emisor');
      }
      
      return true;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Activar un emisor (marcarlo como activo)
   */
  const activateEmitter = useCallback(async (id) => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch(`/api/billing/emitters/${id}/activate`, {
        method: 'POST',
      });
      
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Error al activar el emisor');
      }
      
      const data = await response.json();
      return data.data;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Subir certificados CER/KEY para un emisor
   */
  const uploadCertificates = useCallback(async (emitterId, cerFile, keyFile, password) => {
    try {
      setLoading(true);
      setError(null);
      
      const formData = new FormData();
      formData.append('cerFile', cerFile);
      formData.append('keyFile', keyFile);
      formData.append('password', password);
      
      const response = await fetch(`/api/billing/emitters/${emitterId}/certificates`, {
        method: 'POST',
        body: formData,
      });
      
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Error al subir los certificados');
      }
      
      const data = await response.json();
      return data.data;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Validar certificados sin guardarlos
   * @param emitterId - Opcional: ID del emisor si se quiere validar con un emisor específico
   * @param cerFile - Archivo .cer
   * @param keyFile - Archivo .key
   * @param password - Contraseña del .key
   */
  const validateCertificates = useCallback(async (cerFile, keyFile, password, emitterId = null) => {
    try {
      setLoading(true);
      setError(null);
      
      const formData = new FormData();
      formData.append('cerFile', cerFile);
      formData.append('keyFile', keyFile);
      formData.append('password', password);
      
      // Usar endpoint con ID si se proporciona, sino usar el endpoint sin ID
      const endpoint = emitterId 
        ? `/api/billing/emitters/${emitterId}/validate-certificates`
        : '/api/billing/emitters/validate-certificates';
      
      const response = await fetch(endpoint, {
        method: 'POST',
        body: formData,
      });
      
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Error al validar los certificados');
      }
      
      const data = await response.json();
      return data.data;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Eliminar certificados de un emisor
   */
  const deleteCertificates = useCallback(async (emitterId) => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch(`/api/billing/emitters/${emitterId}/certificates`, {
        method: 'DELETE',
      });
      
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Error al eliminar los certificados');
      }
      
      const data = await response.json();
      return data.data;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Obtener el estado general de facturación
   */
  const getBillingStatus = useCallback(async () => {
    try {
      const [config, emitters] = await Promise.all([
        getBillingConfig(),
        getEmitters(),
      ]);
      
      const activeEmitter = emitters.find(e => e.isActive);
      
      return {
        isEnabled: config?.isEnabled || false,
        hasEmitter: emitters.length > 0,
        hasActiveEmitter: !!activeEmitter,
        hasCertificates: activeEmitter?.hasCertificates || false,
        certificateExpiry: activeEmitter?.certValidTo || null,
        isReady: config?.isEnabled && activeEmitter?.hasCertificates && 
                 (!activeEmitter?.certValidTo || new Date(activeEmitter.certValidTo) > new Date()),
        config,
        emitters,
        activeEmitter,
      };
    } catch (err) {
      setError(err.message);
      return {
        isEnabled: false,
        hasEmitter: false,
        hasActiveEmitter: false,
        hasCertificates: false,
        certificateExpiry: null,
        isReady: false,
        config: null,
        emitters: [],
        activeEmitter: null,
      };
    }
  }, [getBillingConfig, getEmitters]);

  return {
    loading,
    error,
    getBillingConfig,
    updateBillingConfig,
    getEmitters,
    getEmitter,
    createEmitter,
    updateEmitter,
    deleteEmitter,
    activateEmitter,
    uploadCertificates,
    validateCertificates,
    deleteCertificates,
    getBillingStatus,
  };
}

