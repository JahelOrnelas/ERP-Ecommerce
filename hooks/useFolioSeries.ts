import { useState, useCallback } from 'react';
import { useToast } from './useToast';

export type FolioModule = 'SALES' | 'INVOICES' | 'PURCHASES' | 'ORDERS';

export interface FolioSeries {
  id: string;
  tenantId: string;
  branchId: string | null;
  module: FolioModule;
  serie: string;
  currentNumber: number;
  isPreferred: boolean;
  isActive: boolean;
  description: string | null;
  createdAt: string;
  updatedAt: string;
  branch?: {
    id: string;
    name: string;
    code: string;
  } | null;
}

export interface CreateSerieData {
  branchId: string;
  module: FolioModule;
  serie: string;
  description?: string;
  currentNumber?: number;
  isPreferred?: boolean;
  isActive?: boolean;
}

export interface UpdateSerieData {
  description?: string;
  isPreferred?: boolean;
  isActive?: boolean;
}

export function useFolioSeries(module?: FolioModule, branchId?: string) {
  const [series, setSeries] = useState<FolioSeries[]>([]);
  const [loading, setLoading] = useState(false);
  const { showToast } = useToast();

  /**
   * Listar series
   */
  const fetchSeries = useCallback(async () => {
    if (!branchId) {
      setSeries([]);
      return;
    }

    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (branchId) params.append('branchId', branchId);
      if (module) params.append('module', module);

      const response = await fetch(`/api/folio-series?${params.toString()}`);
      const data = await response.json();

      if (data.success) {
        setSeries(data.series || []);
      } else {
        showToast(data.error || 'Error al cargar series', 'error');
        setSeries([]);
      }
    } catch (error) {
      console.error('Error al cargar series:', error);
      showToast('Error al cargar series', 'error');
      setSeries([]);
    } finally {
      setLoading(false);
    }
  }, [branchId, module, showToast]);

  /**
   * Crear nueva serie
   */
  const createSerie = useCallback(async (data: CreateSerieData) => {
    setLoading(true);
    try {
      const response = await fetch('/api/folio-series', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });

      const result = await response.json();

      if (result.success) {
        showToast('Serie creada correctamente', 'success');
        await fetchSeries(); // Recargar lista
        return result.serie;
      } else {
        showToast(result.error || 'Error al crear serie', 'error');
        return null;
      }
    } catch (error) {
      console.error('Error al crear serie:', error);
      showToast('Error al crear serie', 'error');
      return null;
    } finally {
      setLoading(false);
    }
  }, [fetchSeries, showToast]);

  /**
   * Actualizar serie existente
   */
  const updateSerie = useCallback(async (serieId: string, data: UpdateSerieData) => {
    setLoading(true);
    try {
      const response = await fetch('/api/folio-series', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ serieId, ...data })
      });

      const result = await response.json();

      if (result.success) {
        showToast('Serie actualizada correctamente', 'success');
        await fetchSeries(); // Recargar lista
        return result.serie;
      } else {
        showToast(result.error || 'Error al actualizar serie', 'error');
        return null;
      }
    } catch (error) {
      console.error('Error al actualizar serie:', error);
      showToast('Error al actualizar serie', 'error');
      return null;
    } finally {
      setLoading(false);
    }
  }, [fetchSeries, showToast]);

  /**
   * Eliminar serie
   */
  const deleteSerie = useCallback(async (serieId: string) => {
    setLoading(true);
    try {
      const response = await fetch(`/api/folio-series?serieId=${serieId}`, {
        method: 'DELETE'
      });

      const result = await response.json();

      if (result.success) {
        showToast('Serie eliminada correctamente', 'success');
        await fetchSeries(); // Recargar lista
        return true;
      } else {
        showToast(result.error || 'Error al eliminar serie', 'error');
        return false;
      }
    } catch (error) {
      console.error('Error al eliminar serie:', error);
      showToast('Error al eliminar serie', 'error');
      return false;
    } finally {
      setLoading(false);
    }
  }, [fetchSeries, showToast]);

  /**
   * Reiniciar consecutivo de una serie
   */
  const resetConsecutive = useCallback(async (serieId: string, newStartNumber: number = 0) => {
    setLoading(true);
    try {
      const response = await fetch(`/api/folio-series/${serieId}/reset`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newStartNumber })
      });

      const result = await response.json();

      if (result.success) {
        showToast('Consecutivo reiniciado correctamente', 'success');
        await fetchSeries(); // Recargar lista
        return true;
      } else {
        showToast(result.error || 'Error al reiniciar consecutivo', 'error');
        return false;
      }
    } catch (error) {
      console.error('Error al reiniciar consecutivo:', error);
      showToast('Error al reiniciar consecutivo', 'error');
      return false;
    } finally {
      setLoading(false);
    }
  }, [fetchSeries, showToast]);

  /**
   * Marcar serie como preferida
   */
  const setPreferred = useCallback(async (serieId: string) => {
    return await updateSerie(serieId, { isPreferred: true });
  }, [updateSerie]);

  /**
   * Activar/desactivar serie
   */
  const toggleActive = useCallback(async (serieId: string, isActive: boolean) => {
    return await updateSerie(serieId, { isActive });
  }, [updateSerie]);

  return {
    series,
    loading,
    fetchSeries,
    createSerie,
    updateSerie,
    deleteSerie,
    resetConsecutive,
    setPreferred,
    toggleActive
  };
}

