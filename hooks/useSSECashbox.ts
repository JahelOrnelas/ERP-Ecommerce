/**
 * useSSECashbox - Hook para caja con actualización en tiempo real vía SSE
 * Reemplaza el polling por eventos del servidor
 */

import { useState, useCallback, useEffect, useRef } from 'react';
import { useUser } from '../contexts/UserContext';
import { useSSEContext } from '../contexts/SSEContext';

interface Cashbox {
  id: string;
  name: string;
  code: string;
  description?: string;
  branch: {
    id: string;
    name: string;
    code: string;
  };
  isDefault: boolean;
}

interface CashboxSession {
  id: string;
  cashboxId: string;
  userId: string;
  status: 'OPEN' | 'CLOSED';
  openedAt: string;
  closedAt?: string;
  openingAmount: number;
  closingAmount?: number;
  expectedAmount?: number;
  difference?: number;
  observations?: string;
  user: {
    id: string;
    displayName: string;
    email: string;
  };
  movements?: CashMovement[];
  totals?: Record<string, number>;
}

interface CashMovement {
  id: string;
  type: string;
  amount: number;
  concept?: string;
  note?: string;
  createdAt: string;
  user?: {
    id: string;
    displayName: string;
  };
}

interface CurrentCashboxResponse {
  cashbox: Cashbox;
  isAssigned: boolean;
  activeSession: CashboxSession | null;
}

export const useSSECashbox = () => {
  const { user } = useUser();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentCashbox, setCurrentCashbox] = useState<CurrentCashboxResponse | null>(null);
  const [isInitialLoad, setIsInitialLoad] = useState(true);
  const loadingRef = useRef(false);

  /**
   * Obtener caja actual del usuario según sucursal activa
   */
  const getCurrentCashbox = useCallback(async (showLoading = true): Promise<CurrentCashboxResponse | null> => {
    // Evitar múltiples llamadas simultáneas
    if (loadingRef.current) {
      // Si ya hay una llamada en curso, simplemente retornar null
      // para evitar esperas innecesarias
      return null;
    }

    loadingRef.current = true;
    if (showLoading) {
      setLoading(true);
    }
    setError(null);
    try {
      const response = await fetch('/api/cashboxes/current');
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al obtener caja actual');
      }

      setCurrentCashbox(data);
      setIsInitialLoad(false);
      return data;
    } catch (err: any) {
      setError(err.message);
      setCurrentCashbox(null);
      return null;
    } finally {
      setLoading(false);
      loadingRef.current = false;
    }
  }, []);

  /**
   * Obtener sesión activa
   */
  const getCurrentSession = useCallback(async (): Promise<CashboxSession | null> => {
    const cashbox = await getCurrentCashbox();
    return cashbox?.activeSession || null;
  }, [getCurrentCashbox]);

  /**
   * Abrir sesión de caja
   */
  const openCashSession = useCallback(async (
    cashboxId: string,
    data: { 
      openingAmount?: number; 
      denominations?: any[];
      observations?: string 
    }
  ): Promise<CashboxSession | null> => {
    setLoading(true);
    setError(null);
    try {
      const body: any = {
        observations: data.observations
      };

      if (data.denominations && Array.isArray(data.denominations)) {
        body.denominations = data.denominations;
      } else {
        body.openingAmount = data.openingAmount;
      }

      const response = await fetch(`/api/cashboxes/${cashboxId}/sessions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
      });

      const result = await response.json();

      if (!response.ok) {
        // Si hay una sesión existente, actualizar el estado con ella
        if (result.existingSession) {
          // Forzar actualización de la caja actual para incluir la sesión existente
          const updatedCashbox = await getCurrentCashbox();
          
          // Si la actualización no trajo la sesión, actualizar manualmente el estado
          if (updatedCashbox && !updatedCashbox.activeSession && result.existingSession) {
            // Actualizar el estado con la sesión existente
            setCurrentCashbox({
              ...updatedCashbox,
              activeSession: result.existingSession
            });
          }
          
          // Lanzar un error especial que incluye la sesión existente
          const error = new Error(result.error || 'Ya tienes una sesión abierta en esta caja') as any;
          error.existingSession = result.existingSession;
          error.sessionId = result.sessionId;
          throw error;
        }
        throw new Error(result.error || 'Error al abrir sesión');
      }

      // Actualizar la caja actual
      await getCurrentCashbox();

      return result.session;
    } catch (err: any) {
      setError(err.message);
      return null;
    } finally {
      setLoading(false);
    }
  }, [getCurrentCashbox]);

  /**
   * Cerrar sesión de caja (hacer corte)
   */
  const closeCashSession = useCallback(async (
    sessionId: string,
    data: { 
      closingAmount?: number; 
      denominations?: any[];
      observations?: string 
    }
  ): Promise<CashboxSession | null> => {
    setLoading(true);
    setError(null);
    try {
      const body: any = {
        observations: data.observations
      };

      if (data.denominations && Array.isArray(data.denominations)) {
        body.denominations = data.denominations;
      } else {
        body.closingAmount = data.closingAmount;
      }

      const response = await fetch(`/api/cashboxes/sessions/${sessionId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Error al cerrar sesión');
      }

      // Actualizar la caja actual
      await getCurrentCashbox();

      return result.session;
    } catch (err: any) {
      setError(err.message);
      return null;
    } finally {
      setLoading(false);
    }
  }, [getCurrentCashbox]);

  /**
   * Obtener sesión con detalles completos
   */
  const getSessionDetails = useCallback(async (sessionId: string): Promise<CashboxSession | null> => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/cashboxes/sessions/${sessionId}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al obtener sesión');
      }

      return data.session;
    } catch (err: any) {
      setError(err.message);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Agregar movimiento a una sesión
   */
  const addMovement = useCallback(async (
    sessionId: string,
    movement: {
      type: 'INGRESO' | 'RETIRO' | 'GASTO';
      amount: number;
      concept: string;
      note?: string;
    }
  ): Promise<CashMovement | null> => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/cashboxes/sessions/${sessionId}/movements`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(movement)
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Error al crear movimiento');
      }

      // Refrescar la sesión actual
      await getCurrentCashbox();

      return result.movement;
    } catch (err: any) {
      setError(err.message);
      return null;
    } finally {
      setLoading(false);
    }
  }, [getCurrentCashbox]);

  /**
   * Manejar evento de caja abierta
   */
  const handleCashboxOpened = useCallback((eventData: any) => {
    // Si el evento es de nuestra sesión, refrescar la caja sin mostrar loading
    if (eventData.userId === user?.id) {
      getCurrentCashbox(false);
    }
  }, [user?.id, getCurrentCashbox]);

  /**
   * Manejar evento de caja cerrada
   */
  const handleCashboxClosed = useCallback((eventData: any) => {
    // Si el evento es de nuestra sesión, refrescar la caja sin mostrar loading
    if (eventData.userId === user?.id) {
      getCurrentCashbox(false);
    }
  }, [user?.id, getCurrentCashbox]);

  /**
   * Manejar evento de movimiento agregado
   */
  const handleMovementAdded = useCallback((eventData: any) => {
    // Si tenemos una sesión activa, refrescar sin mostrar loading
    if (currentCashbox?.activeSession) {
      getCurrentCashbox(false);
    }
  }, [currentCashbox?.activeSession, getCurrentCashbox]);

  /**
   * Suscripción a eventos SSE usando el contexto compartido
   */
  const { isConnected, error: sseError, subscribe } = useSSEContext();
  
  useEffect(() => {
    const unsubOpened = subscribe('cashbox:opened', handleCashboxOpened);
    const unsubClosed = subscribe('cashbox:closed', handleCashboxClosed);
    const unsubMovement = subscribe('cashbox:movement-added', handleMovementAdded);
    const unsubSession = subscribe('cashbox:session-updated', () => getCurrentCashbox(false));

    return () => {
      unsubOpened();
      unsubClosed();
      unsubMovement();
      unsubSession();
    };
  }, [subscribe, handleCashboxOpened, handleCashboxClosed, handleMovementAdded, getCurrentCashbox]);

  useEffect(() => {
    if (isConnected && !isInitialLoad) {
      // Solo refrescar si ya se cargó inicialmente y SSE se conecta
      getCurrentCashbox(false);
    }
  }, [isConnected, isInitialLoad, getCurrentCashbox]);

  /**
   * Cargar caja al inicio (solo una vez)
   */
  useEffect(() => {
    if (user?.id && isInitialLoad) {
      getCurrentCashbox(true);
    }
  }, [user?.id, isInitialLoad, getCurrentCashbox]);

  return {
    getCurrentCashbox,
    getCurrentSession,
    openCashSession,
    closeCashSession,
    getSessionDetails,
    addMovement,
    currentCashbox,
    loading,
    error: error || (sseError ? sseError.message : null),
    isConnected,
  };
};

