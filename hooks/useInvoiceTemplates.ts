import { useState, useCallback } from 'react';

/**
 * Hook personalizado para gestionar plantillas de factura
 */
export function useInvoiceTemplates() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /**
   * Listar todas las plantillas del tenant
   */
  const getTemplates = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch('/api/billing/invoice-templates');
      
      if (!response.ok) {
        throw new Error('Error al obtener las plantillas');
      }
      
      const data = await response.json();
      return data.data || [];
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Error desconocido';
      setError(errorMessage);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Obtener una plantilla específica por ID
   */
  const getTemplate = useCallback(async (id: string) => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch(`/api/billing/invoice-templates/${id}`);
      
      if (!response.ok) {
        throw new Error('Error al obtener la plantilla');
      }
      
      const data = await response.json();
      return data.data;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Error desconocido';
      setError(errorMessage);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Obtener la plantilla por defecto del tenant
   */
  const getDefaultTemplate = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const templates = await getTemplates();
      const defaultTemplate = templates.find((t: any) => t.isDefault);
      
      // Si no hay plantilla por defecto, retornar la primera o null
      return defaultTemplate || templates[0] || null;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Error desconocido';
      setError(errorMessage);
      return null;
    } finally {
      setLoading(false);
    }
  }, [getTemplates]);

  /**
   * Crear una nueva plantilla
   */
  const createTemplate = useCallback(async (templateData: any) => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch('/api/billing/invoice-templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(templateData),
      });
      
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Error al crear la plantilla');
      }
      
      const data = await response.json();
      return data.data;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Error desconocido';
      setError(errorMessage);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Actualizar una plantilla existente
   */
  const updateTemplate = useCallback(async (id: string, templateData: any) => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch(`/api/billing/invoice-templates/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(templateData),
      });
      
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Error al actualizar la plantilla');
      }
      
      const data = await response.json();
      return data.data;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Error desconocido';
      setError(errorMessage);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Eliminar una plantilla
   */
  const deleteTemplate = useCallback(async (id: string) => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch(`/api/billing/invoice-templates/${id}`, {
        method: 'DELETE',
      });
      
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Error al eliminar la plantilla');
      }
      
      return true;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Error desconocido';
      setError(errorMessage);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Establecer una plantilla como predeterminada
   */
  const setDefaultTemplate = useCallback(async (id: string) => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch(`/api/billing/invoice-templates/${id}/set-default`, {
        method: 'POST',
      });
      
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Error al establecer la plantilla por defecto');
      }
      
      const data = await response.json();
      return data.data;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Error desconocido';
      setError(errorMessage);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    loading,
    error,
    getTemplates,
    getTemplate,
    getDefaultTemplate,
    createTemplate,
    updateTemplate,
    deleteTemplate,
    setDefaultTemplate,
  };
}

