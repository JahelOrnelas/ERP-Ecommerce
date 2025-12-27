import { useState, useCallback, useEffect } from 'react';
import { mockCustomers } from './mockData';
import { useUser } from '../../contexts/UserContext';
import { useSales } from '../../hooks/useSales';
// import { printSaleTicket, getPrinterConfig } from '../../tools/print'; // Temporalmente comentado
import { useMockAlert } from '../../hooks/useMockPOS';

// Hooks especializados
import { useCashRegister } from './hooks/useCashRegister';
import { useTicketManager } from './hooks/useTicketManager';
import { useProductManager } from './hooks/useProductManager';
import { usePointsManager } from './hooks/usePointsManager';

// Utilidades
import {
  formatCurrency,
  calculateTotals,
  prepareSaleData,
  prepareTicketDataForPrint,
  validateCashRegisterOpen,
  handlePrintError,
  focusOnTicketsTable,
  buildSaleTicketBase64,
  getSelectedPrinter,
  getLineWidthForPaper
} from './utils/helpers';
import { TIMEOUTS } from './utils/constants';

const PRINT_ENDPOINT = 'http://127.0.0.1:8765/print';
const PRINT_AUTH_TOKEN = 'd36d6dcb-d7e4-429c-88d1-30c770594cc4';
const DEFAULT_PRINT_OPTIONS = {
  copies: 1,
  paperSize: 'ThermalReceipt58',
  orientation: 'portrait',
  lineWidth: getLineWidthForPaper('ThermalReceipt58')
};

const mapPaymentMethodToBackend = (method, methodId) => {
  const value = method || methodId || '';
  switch (value) {
    case 'cash':
      return 'CASH';
    case 'card':
    case 'card_credit':
    case 'card_debit':
      return 'CARD';
    case 'transfer':
      return 'TRANSFER';
    case 'multiple':
      return 'MULTIPLE';
    default:
      return 'OTHER';
  }
};

const normalizeTicketConfiguration = (config) => {
  if (!config) {
    return {
      paperSize: DEFAULT_PRINT_OPTIONS.paperSize,
      lineWidth: DEFAULT_PRINT_OPTIONS.lineWidth,
      logoUrl: null,
      businessName: null,
      businessAddress: null,
      businessPhone: null,
      businessEmail: null,
      footerMessage: null
    };
  }

  const paperSize = config.paperSize && getLineWidthForPaper(config.paperSize)
    ? config.paperSize
    : DEFAULT_PRINT_OPTIONS.paperSize;

  return {
    paperSize,
    lineWidth: getLineWidthForPaper(paperSize),
    logoUrl: config.logoUrl || null,
    businessName: config.businessName || null,
    businessAddress: config.businessAddress || null,
    businessPhone: config.businessPhone || null,
    businessEmail: config.businessEmail || null,
    footerMessage: config.footerMessage || null
  };
};

export const usePOS = () => {
  // Hooks reales para backend
  const { user, activeBranch, tenant } = useUser();
  const { createSale, loading: loadingVenta } = useSales();

  // Hooks especializados
  const cashRegister = useCashRegister();
  const ticketManager = useTicketManager();
  const productManager = useProductManager();
  const pointsManager = usePointsManager();

  // Estado local para toasts
  const [toasts, setToasts] = useState([]);

  // Hook para alertas personalizadas (mock)
  const alertHook = useMockAlert();
  const [ticketConfiguration, setTicketConfiguration] = useState(() => normalizeTicketConfiguration(null));

  useEffect(() => {
    let isMounted = true;

    const loadTicketConfiguration = async () => {
      if (!tenant?.id) {
        if (isMounted) {
          setTicketConfiguration(normalizeTicketConfiguration(null));
        }
        return;
      }

      try {
        const response = await fetch('/api/settings/ticket');
        if (!response.ok) {
          throw new Error('No se pudo obtener la configuración de ticket.');
        }

        const data = await response.json();
        if (isMounted) {
          setTicketConfiguration(normalizeTicketConfiguration(data?.configuration));
        }
      } catch (error) {
        console.warn('No se pudo cargar la configuración de ticket:', error);
        if (isMounted) {
          setTicketConfiguration(normalizeTicketConfiguration(null));
        }
      }
    };

    loadTicketConfiguration();

    return () => {
      isMounted = false;
    };
  }, [tenant?.id]);
  const sendSaleTicketToPrinter = useCallback(async (ticketData) => {
    if (!ticketData) {
      return { success: false, error: 'No hay datos del ticket para imprimir.' };
    }

    const selectedPrinter = getSelectedPrinter();

    if (!selectedPrinter?.id) {
      handlePrintError('No se ha seleccionado una impresora para la impresión automática.', alertHook);
      return { success: false, error: 'Impresora no configurada' };
    }

    const effectivePaperSize = ticketConfiguration?.paperSize || DEFAULT_PRINT_OPTIONS.paperSize;
    const effectiveLineWidth = ticketConfiguration?.lineWidth || getLineWidthForPaper(effectivePaperSize);

    let ticketBase64;
    try {
      ticketBase64 = buildSaleTicketBase64(ticketData, {
        paperSize: effectivePaperSize,
        lineWidth: effectiveLineWidth
      });
    } catch (error) {
      console.error('Error al generar el ticket ESC/POS:', error);
      handlePrintError('No se pudo generar el ticket para impresión.', alertHook);
      return { success: false, error: error?.message || 'Error generando ticket' };
    }

    const payload = {
      printer_name: selectedPrinter.id,
      content_type: 'raw',
      data: ticketBase64,
      copies: DEFAULT_PRINT_OPTIONS.copies,
      paper_size: effectivePaperSize,
      orientation: DEFAULT_PRINT_OPTIONS.orientation
    };

    try {
      const response = await fetch(PRINT_ENDPOINT, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${PRINT_AUTH_TOKEN}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        let message = `El servicio de impresión devolvió el estado ${response.status}`;
        try {
          const errorData = await response.json();
          if (errorData?.error) {
            message = errorData.error;
          }
        } catch {
          // Ignorar error al parsear JSON
        }
        handlePrintError(message, alertHook);
        return { success: false, error: message };
      }

      return { success: true };
    } catch (error) {
      console.error('Error al enviar ticket a impresión:', error);
      handlePrintError('No se pudo conectar con el servicio de impresión local.', alertHook);
      return { success: false, error: error?.message || 'Error de red' };
    }
  }, [alertHook, ticketConfiguration]);

  // Función centralizada para mostrar toasts
  const showToast = useCallback((message, type = 'success') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(toast => toast.id !== id));
    }, 3000);
  }, []);

  const dismissToast = useCallback((toastId) => {
    setToasts(prev => prev.filter(toast => toast.id !== toastId));
  }, []);

  // Función centralizada para finalizar ticket
  const finalizeTicket = useCallback(async (paymentData) => {
    // Validar que hay caja abierta antes de permitir ventas
    if (!validateCashRegisterOpen(cashRegister.hasCashRegisterOpen, ticketManager.currentTicket.operationType, alertHook)) {
      return;
    }

    const closingTicketId = ticketManager.currentTicket.id;

    // Validación de conceptos libres deshabilitada temporalmente

    const totals = calculateTotals(ticketManager.currentTicket.items);
    const manualDiscountInfo = paymentData.manualDiscount;
    const rawManualDiscountAmount = (() => {
      if (!manualDiscountInfo) return 0;
      if (typeof manualDiscountInfo.amount === 'number') {
        return manualDiscountInfo.amount;
      }
      if (manualDiscountInfo.type === 'amount') {
        return Number(manualDiscountInfo.value) || 0;
      }
      if (manualDiscountInfo.type === 'percentage') {
        const pct = Number(manualDiscountInfo.value) || 0;
        return ((totals.total || 0) * pct) / 100;
      }
      return 0;
    })();

    const normalizedManualDiscountAmount = Number(
      Math.min(Math.max(rawManualDiscountAmount, 0), totals.total || 0).toFixed(2)
    );

    const rawPointsDiscountAmount = paymentData.pointsRedemption?.discountAmount
      ? Number(paymentData.pointsRedemption.discountAmount)
      : 0;
    const normalizedPointsDiscountAmount = Number(
      Math.min(Math.max(rawPointsDiscountAmount, 0), totals.total || 0).toFixed(2)
    );

    const totalDiscountAmount = Number(
      Math.min(normalizedManualDiscountAmount + normalizedPointsDiscountAmount, totals.total || 0).toFixed(2)
    );

    const netTotal = Number(
      Math.max((totals.total || 0) - totalDiscountAmount, 0).toFixed(2)
    );

    const operationText = ticketManager.currentTicket.operationType === 'sale' ? 'Venta' : 'Compra';
    let ticketDataToPrint = null;

    try {
      // Preparar datos de la venta
      const ventaData = prepareSaleData(
        ticketManager.currentTicket,
        totals,
        paymentData,
        user,
        productManager.productos
      );

      // Calcular puntos para la venta (NO otorgar si hay canje de puntos)
      const hasPointsRedemption = !!paymentData.pointsRedemption;
      const { puntosData, mensajePuntos } = pointsManager.calculatePointsForSale(
        ticketManager.currentTicket.operationType,
        netTotal,
        ticketManager.currentTicket.customer,
        hasPointsRedemption
      );

      // Preparar datos para la API
      // Usar la sucursal activa del usuario
      const branchId = activeBranch?.id || ventaData.sucursal;
      if (!branchId) {
        alertHook.showError(
          'Error de Configuración',
          'No se ha seleccionado una sucursal activa. Por favor, selecciona una sucursal antes de realizar ventas.'
        );
        return;
      }

      const backendPaymentMethod = mapPaymentMethodToBackend(paymentData.method, paymentData.methodId);

      const splitPaymentsPayload = (paymentData.method === 'multiple' && Array.isArray(paymentData.splitPayments))
        ? paymentData.splitPayments
          .filter(entry => entry.amount > 0)
          .map(entry => ({
            method: mapPaymentMethodToBackend(entry.backendMethod || entry.methodId, entry.methodId),
            amount: Number(entry.amount.toFixed(2))
          }))
        : null;

      const itemsPayload = ventaData.items.map(item => ({
        productId: item.productId || null,
        sku: item.sku || null,
        name: item.name || null,
        qty: item.quantity,
        price: item.unitPrice,
      }));

      if (normalizedManualDiscountAmount > 0) {
        itemsPayload.push({
          productId: null,
          sku: null,
          name: manualDiscountInfo?.reason
            ? `Descuento: ${manualDiscountInfo.reason}`
            : 'Descuento manual',
          qty: 1,
          price: -normalizedManualDiscountAmount,
        });
      }

      if (normalizedPointsDiscountAmount > 0) {
        itemsPayload.push({
          productId: null,
          sku: null,
          name: 'Canje de puntos',
          qty: 1,
          price: -normalizedPointsDiscountAmount,
        });
      }

      const saleData = {
        branchId: branchId,
        customerId: ventaData.customer?.id || null,
        items: itemsPayload,
        payments: splitPaymentsPayload && splitPaymentsPayload.length > 0
          ? splitPaymentsPayload
          : [{
            method: backendPaymentMethod,
            amount: netTotal,
          }],
        status: 'CLOSED',
        manualDiscount: manualDiscountInfo
          ? {
            ...manualDiscountInfo,
            amount: normalizedManualDiscountAmount
          }
          : null,
        pointsRedemption: paymentData.pointsRedemption || null,
        discountAmount: totalDiscountAmount,
        grossTotals: {
          subtotal: Number((totals.subtotal || 0).toFixed(2)),
          tax: Number((totals.iva || 0).toFixed(2)),
          total: Number((totals.total || 0).toFixed(2))
        },
        netTotal
      };

      // Crear venta
      const result = await createSale(saleData);
      
      if (!result.success) {
        throw new Error(result.error || 'Error al crear la venta');
      }
      
      const ventaCreada = result.sale;

      // Mostrar mensaje de puntos si hay alguno
      if (mensajePuntos) {
        alertHook.showSuccess('Puntos Otorgados', mensajePuntos);
      }

      // Mostrar alerta de éxito
      alertHook.showSuccess(
        `${operationText} Finalizada`,
        `${operationText} por ${formatCurrency(totals.total)} guardada correctamente`
      );

      // Refrescar datos de caja después de la venta
      setTimeout(() => cashRegister.refreshCashSession(), TIMEOUTS.REFRESH_AFTER_MOVEMENT);

      // Refrescar catálogo de productos para actualizar stock
      productManager.refetchProducts();

      if (closingTicketId) {
        ticketManager.removePendingTicket(closingTicketId);
      }

      // Preparar datos del ticket ANTES de limpiar el estado
      const customerPoints = pointsManager.getCustomerPointsInfo(ticketManager.currentTicket.customer, puntosData);
      ticketDataToPrint = prepareTicketDataForPrint(
        ventaCreada,
        ticketManager.currentTicket,
        totals,
        paymentData,
        customerPoints,
        user,
        activeBranch,
        tenant,
        ticketConfiguration
      );

    } catch (error) {
      // En caso de error, mostrar alerta pero continuar
      alertHook.showError(
        'Error al guardar',
        'La venta no se pudo guardar en el servidor, pero se procesó localmente'
      );
      console.error('Error al guardar venta:', error);
    }

    // Actualizar caja si es pago en efectivo
    let cashPortion = 0;
    if (paymentData.method === 'cash') {
      cashPortion = netTotal;
    } else if (paymentData.method === 'multiple' && Array.isArray(paymentData.splitPayments)) {
      cashPortion = paymentData.splitPayments.reduce((sum, entry) => {
        return entry.backendMethod === 'cash' ? sum + entry.amount : sum;
      }, 0);
    }

    if (cashPortion > 0) {
      cashRegister.updateCashSessionAfterSale(ticketManager.currentTicket.operationType, cashPortion);
    }

    // Limpiar ticket actual
    ticketManager.clearCurrentTicket();

    // Auto-focus en la tabla de conceptos después de finalizar
    focusOnTicketsTable();

    // Lanzar la impresión después de limpiar UI para no bloquear el reset
    if (ticketDataToPrint) {
      setTimeout(() => {
        sendSaleTicketToPrinter(ticketDataToPrint);
      }, TIMEOUTS.PRINT_DELAY);
    }
  }, [ticketManager, cashRegister, alertHook, createSale, user, productManager, pointsManager, activeBranch, tenant, sendSaleTicketToPrinter]);

  // Funciones wrapper para mantener compatibilidad con la API existente
  const addToTicket = useCallback((product, priceId = 'retail', quantity = 1) => {
    ticketManager.addToTicket(product, priceId, quantity);
    showToast(`${product.name} agregado al ticket`);
  }, [ticketManager]);

  const updateItemQuantity = useCallback((itemId, newQuantity) => {
    ticketManager.updateItemQuantity(itemId, newQuantity, productManager.filteredProducts);
  }, [ticketManager, productManager]);

  const updateItemPrice = useCallback((itemId, newPriceId) => {
    ticketManager.updateItemPrice(itemId, newPriceId, productManager.filteredProducts);
  }, [ticketManager, productManager]);

  return {
    // Estado - delegado a hooks especializados
    currentTicket: ticketManager.currentTicket,
    pendingTickets: ticketManager.pendingTickets,
    activePendingTicketId: ticketManager.activeTicketId,
    searchTerm: productManager.searchTerm,
    toasts,
    filteredProducts: productManager.filteredProducts,
    cashSession: cashRegister.cashSession,
    clearTable: ticketManager.clearTable,
    loadingProducts: productManager.loadingProducts,
    errorProducts: productManager.errorProducts,
    loadingVenta,
    loadingPuntajes: pointsManager.loadingPuntajes,
    isLoadingTicket: ticketManager.isLoadingDefault,
    puntajes: pointsManager.puntajes,
    hasCashRegisterOpen: cashRegister.hasCashRegisterOpen,
    checkingCashRegister: cashRegister.checkingCashRegister,

    // Alertas
    alert: alertHook.alert,
    confirmation: alertHook.confirmation,
    showAlert: alertHook.showAlert,
    showSuccess: alertHook.showSuccess,
    showError: alertHook.showError,
    showWarning: alertHook.showWarning,
    showInfo: alertHook.showInfo,
    showConfirmation: alertHook.showConfirmation,
    closeAlert: alertHook.closeAlert,
    closeConfirmation: alertHook.closeConfirmation,

    // Acciones de ticket
    setCurrentTicket: ticketManager.setCurrentTicket,
    changeOperationType: ticketManager.changeOperationType,
    setSearchTerm: productManager.setSearchTerm,
    addToTicket,
    updateItemQuantity,
    updateItemPrice,
    removeFromTicket: ticketManager.removeFromTicket,
    finalizeTicket,
    savePendingTicket: ticketManager.savePendingTicket,
    resumePendingTicket: ticketManager.resumePendingTicket,
    newTicket: ticketManager.newTicket,
    removePendingTicket: ticketManager.removePendingTicket,
    calculateTotals: ticketManager.calculateTotals,
    clearTicketsTable: ticketManager.clearTicketsTable,
    onTableCleared: ticketManager.onTableCleared,

    // Acciones de caja
    openCashSession: cashRegister.openCashSession,
    addCashMovement: cashRegister.addCashMovement,
    closeCashSession: cashRegister.closeCashSession,
    refreshCashSession: cashRegister.refreshCashSession,

    // Funciones de puntos
    calcularPuntos: pointsManager.calcularPuntos,
    refetchBilleteraVendedor: pointsManager.refetchBilleteraVendedor,

    // Funciones de productos
    refetchProducts: productManager.refetchProducts,

    // Datos
    mockCustomers,

    // Toasts
    dismissToast
  };
};

/*
INTEGRACIÓN PENDIENTE:
- Implementar sistema de impresión real (printSaleTicket)
- Integrar sistema de alertas real (reemplazar useMockAlert)
- Implementar sistema de puntos completo
*/