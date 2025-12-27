'use client';

import { useState, useCallback } from 'react';
import { MOCK_PRODUCTS_EXTENDED, MOCK_CUSTOMERS_EXTENDED, MOCK_CASH_SESSIONS, MOCK_PRINTER_CONFIG, MOCK_TRANSACTIONS, POINTS_CONFIG } from '../lib/mocks/pos';

// Hook mock para ventas (reemplazo de useCreateVenta)
export const useMockVentas = () => {
  const [loading, setLoading] = useState(false);
  const [transactions, setTransactions] = useState(MOCK_TRANSACTIONS);

  const crearVenta = useCallback(async (saleData) => {
    setLoading(true);

    try {
      // Simular delay de API
      await new Promise(resolve => setTimeout(resolve, 1000));

      // Crear nueva transacción
      const newTransaction = {
        id: `TXN${Date.now()}`,
        id_temporal: `temp_txn_${Date.now()}`,
        ...saleData,
        createdAt: new Date().toISOString(),
        status: 'completed'
      };

      setTransactions(prev => [...prev, newTransaction]);

      // Simular impresión
      console.log('🖨️ Simulando impresión de ticket:', newTransaction);

      return { success: true, data: newTransaction };
    } catch (error) {
      console.error('Error creando venta:', error);
      return { success: false, error: error.message };
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    crearVenta,
    loading,
    transactions
  };
};

// Hook mock para cajas (reemplazo de useCajas)
export const useMockCajas = () => {
  const [cashSessions, setCashSessions] = useState(MOCK_CASH_SESSIONS);
  const [loading, setLoading] = useState(false);

  const openCashSession = useCallback(async (initialAmount = 0) => {
    setLoading(true);

    try {
      await new Promise(resolve => setTimeout(resolve, 500));

      const newSession = {
        id: Date.now(),
        startTime: new Date().toISOString(),
        endTime: null,
        initialAmount,
        finalAmount: null,
        movements: [],
        isOpen: true
      };

      setCashSessions(prev => [...prev, newSession]);
      return { success: true, data: newSession };
    } catch (error) {
      return { success: false, error: error.message };
    } finally {
      setLoading(false);
    }
  }, []);

  const closeCashSession = useCallback(async (sessionId, finalAmount) => {
    setLoading(true);

    try {
      await new Promise(resolve => setTimeout(resolve, 500));

      setCashSessions(prev => prev.map(session =>
        session.id === sessionId
          ? { ...session, endTime: new Date().toISOString(), finalAmount, isOpen: false }
          : session
      ));

      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    } finally {
      setLoading(false);
    }
  }, []);

  const addCashMovement = useCallback(async (sessionId, movement) => {
    try {
      await new Promise(resolve => setTimeout(resolve, 200));

      const newMovement = {
        id: Date.now(),
        ...movement,
        timestamp: new Date().toISOString()
      };

      setCashSessions(prev => prev.map(session =>
        session.id === sessionId
          ? { ...session, movements: [...session.movements, newMovement] }
          : session
      ));

      return { success: true, data: newMovement };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }, []);

  const currentSession = cashSessions.find(session => session.isOpen);

  return {
    cashSessions,
    currentSession,
    openCashSession,
    closeCashSession,
    addCashMovement,
    loading
  };
};

// Hook mock para impresión
export const useMockPrint = () => {
  const [printerConfig, setPrinterConfig] = useState(MOCK_PRINTER_CONFIG);

  const printSaleTicket = useCallback(async (ticketData) => {
    try {
      console.log('🖨️ [MOCK PRINT] Imprimiendo ticket de venta:', ticketData);

      // Simular delay de impresión
      await new Promise(resolve => setTimeout(resolve, 1000));

      // En un entorno real, aquí se enviaría el comando a la impresora
      alert(`📄 Ticket impreso:\n\nCliente: ${ticketData.customer?.name || 'Cliente General'}\nTotal: $${ticketData.total}\nFecha: ${new Date().toLocaleString()}`);

      return { success: true };
    } catch (error) {
      console.error('Error en impresión:', error);
      return { success: false, error: error.message };
    }
  }, []);

  const printCashClosureTicket = useCallback(async (closureData) => {
    try {
      console.log('🖨️ [MOCK PRINT] Imprimiendo ticket de corte de caja:', closureData);

      await new Promise(resolve => setTimeout(resolve, 1000));

      alert(`📄 Corte de caja impreso:\n\nSesión: ${closureData.sessionId}\nInicial: $${closureData.initialAmount}\nFinal: $${closureData.finalAmount}\nFecha: ${new Date().toLocaleString()}`);

      return { success: true };
    } catch (error) {
      console.error('Error en impresión de corte:', error);
      return { success: false, error: error.message };
    }
  }, []);

  const getPrinterConfig = useCallback(() => {
    return printerConfig;
  }, [printerConfig]);

  return {
    printSaleTicket,
    printCashClosureTicket,
    getPrinterConfig,
    printerConfig
  };
};

// Hook mock para alertas (reemplazo de useAlert)
export const useMockAlert = () => {
  const [alert, setAlert] = useState({
    open: false,
    type: 'info',
    title: '',
    message: '',
    autoClose: false,
    autoCloseMs: 0
  });
  const [confirmation, setConfirmation] = useState({
    open: false,
    title: '',
    message: '',
    onConfirm: null,
    onCancel: null
  });

  const showAlert = useCallback((type, title, message, options = {}) => {
    const { autoClose = false, autoCloseMs = 0 } = options;
    setAlert({
      open: true,
      type,
      title,
      message,
      autoClose,
      autoCloseMs
    });
  }, []);

  const closeAlert = useCallback(() => {
    setAlert(prev => ({
      ...prev,
      open: false,
      autoClose: false,
      autoCloseMs: 0
    }));
  }, []);

  const showConfirmation = useCallback((title, message, onConfirm, onCancel) => {
    setConfirmation({ open: true, title, message, onConfirm, onCancel });
  }, []);

  const closeConfirmation = useCallback(() => {
    setConfirmation({ open: false, title: '', message: '', onConfirm: null, onCancel: null });
  }, []);

  const showError = useCallback((titleOrMessage, message, options) => {
    if (typeof message === 'undefined') {
      showAlert('error', 'Error', titleOrMessage, { autoClose: false, autoCloseMs: 0, ...options });
      return;
    }
    showAlert('error', titleOrMessage || 'Error', message, { autoClose: false, autoCloseMs: 0, ...options });
  }, [showAlert]);

  const showSuccess = useCallback((titleOrMessage, message, autoClose = true, autoCloseMs = 3000) => {
    if (typeof message === 'undefined') {
      showAlert('success', 'Éxito', titleOrMessage, { autoClose, autoCloseMs });
      return;
    }
    showAlert('success', titleOrMessage || 'Éxito', message, { autoClose, autoCloseMs });
  }, [showAlert]);

  const showWarning = useCallback((titleOrMessage, message, options) => {
    if (typeof message === 'undefined') {
      showAlert('warning', 'Advertencia', titleOrMessage, { autoClose: false, autoCloseMs: 0, ...options });
      return;
    }
    showAlert('warning', titleOrMessage || 'Advertencia', message, { autoClose: false, autoCloseMs: 0, ...options });
  }, [showAlert]);

  const showInfo = useCallback((titleOrMessage, message, options) => {
    if (typeof message === 'undefined') {
      showAlert('info', 'Información', titleOrMessage, { autoClose: false, autoCloseMs: 0, ...options });
      return;
    }
    showAlert('info', titleOrMessage || 'Información', message, { autoClose: false, autoCloseMs: 0, ...options });
  }, [showAlert]);

  return {
    alert,
    confirmation,
    showAlert,
    closeAlert,
    showConfirmation,
    closeConfirmation,
    showError,
    showSuccess,
    showWarning,
    showInfo
  };
};

// Hook mock para datos de usuario (reemplazo de useUser)
export const useMockUserPOS = () => {
  const [user] = useState({
    id: 1,
    name: 'Admin POS',
    email: 'admin@pos.com',
    role: 'Administrador',
    permissions: ['pos_access', 'cash_register', 'sales', 'products']
  });

  const [isLoading] = useState(false);

  return {
    eurekaUser: user,
    user,
    isLoading
  };
};

// Hook mock para permisos (reemplazo de usePermissions)
export const useMockPermissionsPOS = () => {
  const hasPermission = useCallback((permission) => {
    // Para demo, todos los permisos están habilitados
    return true;
  }, []);

  const hasAnyPermission = useCallback((permissions) => {
    return permissions.some(permission => hasPermission(permission));
  }, [hasPermission]);

  const hasAllPermissions = useCallback((permissions) => {
    return permissions.every(permission => hasPermission(permission));
  }, [hasPermission]);

  return {
    hasPermission,
    hasAnyPermission,
    hasAllPermissions
  };
};
