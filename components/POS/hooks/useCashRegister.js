import { useState, useCallback, useEffect, useRef } from 'react';
import { useUser } from '../../../contexts/UserContext';
import { useSSECashbox } from '../../../hooks/useSSECashbox';
import { useMockAlert } from '../../../hooks/useMockPOS';

export const useCashRegister = () => {
  const { user } = useUser();
  const { getCurrentSession, currentCashbox, isConnected } = useSSECashbox();
  const alertHook = useMockAlert();

  // Estados de la caja
  const [cashSession, setCashSession] = useState(null);
  const [hasCashRegisterOpen, setHasCashRegisterOpen] = useState(false);
  const [checkingCashRegister, setCheckingCashRegister] = useState(true);

  // Ref para evitar bucle infinito
  const hasInitialized = useRef(false);

  // Función para verificar caja (reutilizable)
  const verificarCaja = useCallback(async (showAlert = true) => {
    try {
      setCheckingCashRegister(true);
      
      // Obtener sesión activa desde la API
      const session = await getCurrentSession();

      if (session && session.status === 'OPEN') {
        setHasCashRegisterOpen(true);

        // Calcular totales de movimientos
        const totals = session.totals || {};

        // Transformar la sesión al formato del POS
        const sessionData = {
          id: session.id,
          openedAt: new Date(session.openedAt),
          openedBy: session.user?.displayName || 'Usuario',
          openingAmount: parseFloat(session.openingAmount.toString()),
          totals: {
            salesCash: totals.VENTA_EFECTIVO || 0,
            purchasesCash: 0
          },
          movements: session.movements || [],
          tickets: [],
          backendData: session
        };

        setCashSession(sessionData);

        if (showAlert) {
          alertHook.showInfo(
            'Caja Restaurada',
            `Se restauró tu caja abierta con ${new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(sessionData.openingAmount)}`
          );
        }
      } else {
        setHasCashRegisterOpen(false);
      }
    } catch (error) {
      console.error('Error verificando caja abierta:', error);
      setHasCashRegisterOpen(false);
    } finally {
      setCheckingCashRegister(false);
    }
  }, [getCurrentSession, alertHook]);

  // Verificar si el usuario tiene una caja abierta al iniciar sesión
  useEffect(() => {
    // Solo ejecutar una vez cuando el usuario esté disponible
    if (!user?.id || hasInitialized.current) {
      if (!user?.id) {
        setCheckingCashRegister(false);
        setHasCashRegisterOpen(false);
      }
      return;
    }

    hasInitialized.current = true;
    verificarCaja(true);
  }, [user?.id, verificarCaja]); // Solo dependemos del ID del usuario

  // Actualizar estado cuando cambia currentCashbox (vía SSE)
  useEffect(() => {
    if (currentCashbox?.activeSession) {
      const session = currentCashbox.activeSession;
      if (session.status === 'OPEN') {
        setHasCashRegisterOpen(true);

        const totals = session.totals || {};
        const sessionData = {
          id: session.id,
          openedAt: new Date(session.openedAt),
          openedBy: session.user?.displayName || 'Usuario',
          openingAmount: parseFloat(session.openingAmount.toString()),
          totals: {
            salesCash: totals.VENTA_EFECTIVO || 0,
            purchasesCash: 0
          },
          movements: session.movements || [],
          tickets: [],
          backendData: session
        };

        setCashSession(sessionData);
      } else {
        setHasCashRegisterOpen(false);
        setCashSession(null);
      }
    } else {
      setHasCashRegisterOpen(false);
      setCashSession(null);
    }
    setCheckingCashRegister(false);
  }, [currentCashbox]);

  // Función para actualizar cashSession con datos frescos del backend
  const refreshCashSession = useCallback(async () => {
    if (!user?.id) return;

    try {
      const session = await getCurrentSession();
      if (session && session.status === 'OPEN') {
        const totals = session.totals || {};
        
        setCashSession(prev => ({
          ...prev,
          backendData: session,
          totals: {
            salesCash: totals.VENTA_EFECTIVO || 0,
            purchasesCash: 0
          },
          movements: session.movements || []
        }));
      }
    } catch (error) {
      console.error('Error refrescando cashSession:', error);
    }
  }, [user?.id, getCurrentSession]);

  // Función para abrir sesión de caja
  const openCashSession = useCallback((openingAmount, backendData = null, openedBy = 'Usuario') => {
    const newSession = {
      id: `session-${Date.now()}`,
      openedAt: new Date(),
      openedBy,
      openingAmount: parseFloat(openingAmount) || 0,
      totals: { salesCash: 0, purchasesCash: 0 },
      movements: [],
      tickets: [],
      backendData: backendData
    };
    setCashSession(newSession);
    setHasCashRegisterOpen(true);
    alertHook.showSuccess('Caja Abierta', `Caja abierta con ${new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(openingAmount)}`);

    // Refrescar datos después de abrir
    setTimeout(() => refreshCashSession(), 1000);
  }, [alertHook, refreshCashSession]);

  // Función para agregar movimiento de caja
  const addCashMovement = useCallback((type, amount, note = '') => {
    if (!cashSession) return;

    const movement = {
      id: `mov-${Date.now()}`,
      type, // 'ingreso' | 'retiro'
      amount: parseFloat(amount),
      note,
      at: new Date()
    };

    setCashSession(prev => ({
      ...prev,
      movements: [...prev.movements, movement]
    }));

    const actionText = type === 'ingreso' ? 'Ingreso' : 'Retiro';
    alertHook.showSuccess(`${actionText} Registrado`, `${actionText} de $${amount} registrado`);

    // Refrescar datos después del movimiento
    setTimeout(() => refreshCashSession(), 500);
  }, [cashSession, alertHook, refreshCashSession]);

  // Función para cerrar sesión de caja
  const closeCashSession = useCallback((backendData = null) => {
    setCashSession(null);
    setHasCashRegisterOpen(false);
    alertHook.showSuccess('Corte Guardado', 'El corte de caja se guardó correctamente');
  }, [alertHook]);

  // Función para actualizar totales de caja después de una venta
  const updateCashSessionAfterSale = useCallback((operationType, total) => {
    if (!cashSession) return;

    setCashSession(prev => {
      const newTotals = { ...prev.totals };
      if (operationType === 'sale') {
        newTotals.salesCash += total;
      } else {
        newTotals.purchasesCash += total;
      }

      return {
        ...prev,
        totals: newTotals,
        tickets: [...prev.tickets, `ticket-${Date.now()}`]
      };
    });
  }, [cashSession]);

  return {
    // Estados
    cashSession,
    hasCashRegisterOpen,
    checkingCashRegister,
    isSSEConnected: isConnected,

    // Acciones
    openCashSession,
    addCashMovement,
    closeCashSession,
    refreshCashSession,
    updateCashSessionAfterSale
  };
};
