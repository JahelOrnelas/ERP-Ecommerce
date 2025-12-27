import { useEffect, useRef, useCallback, useState } from 'react';

interface UseAutoSaveOptions<T> {
  data: T;
  onSave: (data: T) => Promise<void>;
  delay?: number; // milliseconds
  enabled?: boolean;
  storageKey?: string; // Para guardar draft en localStorage
}

interface UseAutoSaveReturn {
  isSaving: boolean;
  lastSaved: Date | null;
  hasUnsavedChanges: boolean;
  saveDraft: () => void;
  clearDraft: () => void;
  loadDraft: () => any | null;
}

export const useAutoSave = <T extends Record<string, any>>({
  data,
  onSave,
  delay = 30000, // 30 segundos por defecto
  enabled = true,
  storageKey,
}: UseAutoSaveOptions<T>): UseAutoSaveReturn => {
  const [isSaving, setIsSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const previousDataRef = useRef<T>(data);
  const isMountedRef = useRef(true);

  // Detectar cambios en los datos
  useEffect(() => {
    const hasChanged = JSON.stringify(data) !== JSON.stringify(previousDataRef.current);
    if (hasChanged) {
      setHasUnsavedChanges(true);
      previousDataRef.current = data;
    }
  }, [data]);

  // Función para guardar draft en localStorage
  const saveDraft = useCallback(() => {
    if (storageKey && typeof window !== 'undefined') {
      try {
        localStorage.setItem(storageKey, JSON.stringify({
          data,
          timestamp: new Date().toISOString(),
        }));
      } catch (error) {
        console.error('Error saving draft to localStorage:', error);
      }
    }
  }, [data, storageKey]);

  // Función para cargar draft desde localStorage
  const loadDraft = useCallback(() => {
    if (storageKey && typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem(storageKey);
        if (stored) {
          const parsed = JSON.parse(stored);
          return parsed.data;
        }
      } catch (error) {
        console.error('Error loading draft from localStorage:', error);
      }
    }
    return null;
  }, [storageKey]);

  // Función para limpiar draft
  const clearDraft = useCallback(() => {
    if (storageKey && typeof window !== 'undefined') {
      try {
        localStorage.removeItem(storageKey);
      } catch (error) {
        console.error('Error clearing draft from localStorage:', error);
      }
    }
  }, [storageKey]);

  // Auto-guardado
  useEffect(() => {
    if (!enabled || !hasUnsavedChanges) {
      return;
    }

    // Limpiar timeout anterior
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    // Configurar nuevo timeout
    timeoutRef.current = setTimeout(async () => {
      if (!isMountedRef.current) return;

      try {
        setIsSaving(true);

        // Guardar draft en localStorage primero
        saveDraft();

        // Intentar guardar en el servidor (sin validación estricta)
        await onSave(data);

        if (isMountedRef.current) {
          setLastSaved(new Date());
          setHasUnsavedChanges(false);
        }
      } catch (error) {
        console.error('Auto-save error:', error);
        // No mostrar error al usuario, solo mantener como cambios sin guardar
      } finally {
        if (isMountedRef.current) {
          setIsSaving(false);
        }
      }
    }, delay);

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [data, enabled, hasUnsavedChanges, delay, onSave, saveDraft]);

  // Cleanup al desmontar
  useEffect(() => {
    return () => {
      isMountedRef.current = false;
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  return {
    isSaving,
    lastSaved,
    hasUnsavedChanges,
    saveDraft,
    clearDraft,
    loadDraft,
  };
};

// Helper para formatear el tiempo desde el último guardado
export const formatTimeSince = (date: Date | null): string => {
  if (!date) return 'Nunca';

  const seconds = Math.floor((new Date().getTime() - date.getTime()) / 1000);

  if (seconds < 60) return 'Hace unos segundos';
  if (seconds < 120) return 'Hace 1 minuto';
  if (seconds < 3600) return `Hace ${Math.floor(seconds / 60)} minutos`;
  if (seconds < 7200) return 'Hace 1 hora';
  return `Hace ${Math.floor(seconds / 3600)} horas`;
};
