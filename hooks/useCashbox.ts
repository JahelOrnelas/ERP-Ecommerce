import { useState, useCallback } from 'react';
import { useUser } from '../contexts/UserContext';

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

export const useCashbox = () => {
  const { user } = useUser();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /**
   * Obtener caja actual del usuario según sucursal activa
   */
  const getCurrentCashbox = useCallback(async (): Promise<CurrentCashboxResponse | null> => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/cashboxes/current');
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al obtener caja actual');
      }

      return data;
    } catch (err: any) {
      setError(err.message);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Obtener sesión activa
   */
  const getCurrentSession = useCallback(async (): Promise<CashboxSession | null> => {
    const currentCashbox = await getCurrentCashbox();
    return currentCashbox?.activeSession || null;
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

      // Enviar denominaciones o monto según el formato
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
        throw new Error(result.error || 'Error al abrir sesión');
      }

      return result.session;
    } catch (err: any) {
      setError(err.message);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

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

      // Enviar denominaciones o monto según el formato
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

      return result.session;
    } catch (err: any) {
      setError(err.message);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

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

      return result.movement;
    } catch (err: any) {
      setError(err.message);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    getCurrentCashbox,
    getCurrentSession,
    openCashSession,
    closeCashSession,
    getSessionDetails,
    addMovement,
    loading,
    error
  };
};

