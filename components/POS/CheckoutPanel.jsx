'use client';

import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { CreditCard, Save, Check, DollarSign, TrendingUp, TrendingDown, Calculator, Printer, ChevronLeft, ChevronRight, Coins, X, User, ChevronDown, ChevronUp, Landmark, Layers, ArrowLeftRight, Wallet, BadgePercent } from 'lucide-react';
import CustomerSearchInput from '../UI/CustomerSearchInput/CustomerSearchInput';
import CurrencyInput from '../UI/CurrencyInput/CurrencyInput';
import TextArea from '../UI/TextArea/TextArea';
// import { useCajas } from '../../hooks/useCajas'; // Temporalmente comentado
// import { useUser } from '../../contexts/UserContext'; // Temporalmente comentado
// import { useAlert } from '../../hooks/useAlert'; // Temporalmente comentado
import { useMockCajas, useMockUserPOS, useMockAlert, useMockPrint } from '../../hooks/useMockPOS';
import { usePointsRedemption } from './hooks/usePointsRedemption';
import PointsRedemptionModal from './PointsRedemptionModal';
import Alert from '../UI/Alert/Alert';
import DiscountModal from './DiscountModal';
import { usePermissions } from '../../hooks/usePermissions';
import { SkeletonCard, SkeletonLine, SkeletonBox } from '../UI/Skeleton/Skeleton';
// import { printCashClosureTicket } from '../../tools/print'; // Temporalmente comentado
import styles from './CheckoutPanel.module.css';

const CheckoutPanel = ({
  ticket,
  totals,
  cashSession,
  hasCashRegisterOpen,
  checkingCashRegister,
  onOperationTypeChange,
  onCustomerChange,
  onFinalize,
  onSavePending,
  onOpenCashSession,
  onAddCashMovement,
  onCloseCashSession,
  loading = false
}) => {
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [receivedAmount, setReceivedAmount] = useState('');
  const [liveReceivedAmount, setLiveReceivedAmount] = useState(''); // Para mostrar cambio en tiempo real
  const [multiplePayments, setMultiplePayments] = useState({});
  const [multipleOverrides, setMultipleOverrides] = useState(null);
  const [manualDiscount, setManualDiscount] = useState(null);

  // Estados para canje de puntos
  const [showPointsModal, setShowPointsModal] = useState(false);
  const [pointsRedemption, setPointsRedemption] = useState(null);
  const [showDiscountModal, setShowDiscountModal] = useState(false);

  const { hasPermission } = usePermissions();
  const canApplyDiscount = hasPermission('POS_APPLY_DISCOUNT');

  // Refs para manejo de focus
  const customerSearchRef = useRef(null);
  const customerSearchModalRef = useRef(null);
  const openCustomerSearchModal = useCallback(() => {
    if (customerSearchModalRef.current) {
      customerSearchModalRef.current();
      return;
    }
    if (window.openCustomerSearch) {
      window.openCustomerSearch();
      return;
    }
    customerSearchRef.current?.focus();
  }, []);

  const amountInputRef = useRef(null);

  // Estado para panel de caja expandible
  const [showCashPanel, setShowCashPanel] = useState(false);

  // Estados para proceso de cierre de caja y acciones de caja
  const [closeStep, setCloseStep] = useState(0); // 0 = normal, 1 = resumen, 2 = conteo, 3 = confirmación
  const [cashAction, setCashAction] = useState(null); // null, 'open', 'income', 'withdrawal'
  const [countedCash, setCountedCash] = useState({});
  const [observations, setObservations] = useState('');
  const [cashActionData, setCashActionData] = useState({ amount: '', note: '' });

  // Estados para denominaciones
  const [denominacionesInicio, setDenominacionesInicio] = useState([]);
  const [denominacionesCorte, setDenominacionesCorte] = useState([]);

  // Estado para mostrar todos los movimientos
  const [showAllMovements, setShowAllMovements] = useState(false);

  // Estado para colapsar/expandir el desglose de totales
  const [isTotalsCollapsed, setIsTotalsCollapsed] = useState(false);

  // Hooks mock para backend
  const { eurekaUser: user } = useMockUserPOS();
  const { openCashSession: abrirCaja, closeCashSession: cerrarCaja, addCashMovement: registrarIngreso, loading: loadingCaja } = useMockCajas();
  const { printCashClosureTicket } = useMockPrint();

  // Hook para alertas (mock)
  const alertHook = useMockAlert();

  // Hook para canje de puntos
  const { canRedeemPoints, getCustomerPointsInfo, processPointsRedemption } = usePointsRedemption();

  // Normalizar datos de corte (puede venir como string u objeto) que sea un useMemo
  const datosCorte = useMemo(() => {

    if (!cashSession) return {};
    const dc = cashSession?.backendData?.datos_corte;
    return typeof dc === 'string' ? JSON.parse(dc) : (dc || {});
  }, [cashSession]);


  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN'
    }).format(amount);
  };

  const formatTime = (date) => {
    return new Date(date).toLocaleTimeString('es-MX', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const paymentMethodOptions = useMemo(() => ([
    {
      id: 'cash',
      label: 'Efectivo',
      description: 'Pago directo en caja',
      icon: Wallet,
      backendMethod: 'cash',
      enabled: true
    },
    {
      id: 'card_credit',
      label: 'Tarjeta de Crédito',
      description: 'Visa, Mastercard, AMEX',
      icon: CreditCard,
      backendMethod: 'card',
      enabled: true
    },
    {
      id: 'card_debit',
      label: 'Tarjeta de Débito',
      description: 'Visa, Mastercard',
      icon: CreditCard,
      backendMethod: 'card',
      enabled: true
    },
    {
      id: 'transfer',
      label: 'Transferencia',
      description: 'SPEI, depósito bancario',
      icon: Landmark,
      backendMethod: 'transfer',
      enabled: true
    },
    {
      id: 'multiple',
      label: 'Usar múltiples métodos',
      description: 'Divide el pago entre diferentes métodos',
      icon: Layers,
      backendMethod: 'multiple',
      enabled: true
    }
  ]), []);

  const enabledPaymentMethods = useMemo(
    () => paymentMethodOptions.filter(method => method.enabled),
    [paymentMethodOptions]
  );

  const selectedPaymentMethod = useMemo(
    () => enabledPaymentMethods.find(method => method.id === paymentMethod) || enabledPaymentMethods[0],
    [enabledPaymentMethods, paymentMethod]
  );

  const isMultiplePaymentSelected = selectedPaymentMethod?.backendMethod === 'multiple';

  const activePaymentMethod = useMemo(() => {
    if (isMultiplePaymentSelected && multipleOverrides) {
      return enabledPaymentMethods.find(method => method.id === multipleOverrides) || selectedPaymentMethod;
    }
    return selectedPaymentMethod;
  }, [isMultiplePaymentSelected, multipleOverrides, enabledPaymentMethods, selectedPaymentMethod]);

  const effectiveActiveMethod = activePaymentMethod?.id || paymentMethod;
  const isMultiplePayment = isMultiplePaymentSelected;
  const isCashPayment = activePaymentMethod?.backendMethod === 'cash' && !isMultiplePayment;

  const manualDiscountAmount = useMemo(() => {
    if (!canApplyDiscount || !manualDiscount) return 0;
    const baseTotal = Math.max(totals.total || 0, 0);
    if (baseTotal === 0) return 0;

    if (manualDiscount.type === 'amount') {
      const value = Number(manualDiscount.value) || 0;
      return Math.min(Math.max(value, 0), baseTotal);
    }

    if (manualDiscount.type === 'percentage') {
      const pct = Number(manualDiscount.value) || 0;
      if (pct <= 0) return 0;
      const boundedPct = Math.min(pct, 100);
      return Math.min((baseTotal * boundedPct) / 100, baseTotal);
    }

    return 0;
  }, [canApplyDiscount, manualDiscount, totals.total]);

  const pointsDiscountAmount = useMemo(() => {
    if (!pointsRedemption) return 0;
    return pointsRedemption.pointsToRedeem / 10;
  }, [pointsRedemption]);

  const totalDue = useMemo(() => {
    return Math.max(totals.total - manualDiscountAmount - pointsDiscountAmount, 0);
  }, [totals.total, manualDiscountAmount, pointsDiscountAmount]);

  const quickAmountSuggestions = useMemo(() => {
    if (enabledPaymentMethods.length === 0) return [];
    const base = Math.max(totalDue || 0, 0);

    const addUnique = (list, value) => {
      const normalized = Number((value ?? 0).toFixed(2));
      if (!list.some(existing => Math.abs(existing - normalized) < 0.01)) {
        list.push(normalized);
      }
    };

    const nextStep = (value, step) => {
      if (step <= 0) return value;
      const rounded = Math.ceil(value / step) * step;
      return rounded <= value ? rounded + step : rounded;
    };

    const suggestions = [];

    if (base > 0) {
      addUnique(suggestions, base);
    }

    addUnique(suggestions, nextStep(base || 0, 50));
    addUnique(suggestions, nextStep(base || 0, 100));

    let fallbackStep = 50;
    while (suggestions.length < 3) {
      const next = (base || fallbackStep) + fallbackStep * suggestions.length;
      addUnique(suggestions, Math.max(next, fallbackStep));
      fallbackStep = fallbackStep === 50 ? 100 : fallbackStep;
      if (fallbackStep > 500) break;
    }

    return suggestions.slice(0, 3);
  }, [totalDue, enabledPaymentMethods]);

  const handleMultiplePaymentChange = useCallback((methodId, value) => {
    const sanitizedValue = typeof value === 'string'
      ? value.replace(',', '.')
      : value;

    setMultiplePayments(prev => ({
      ...prev,
      [methodId]: sanitizedValue
    }));
    if (isMultiplePayment) {
      setMultipleOverrides(methodId);
    }
  }, [isMultiplePayment]);

  const paymentMethodCards = useMemo(() => {
    if (isMultiplePayment) {
      const multipleMethod = enabledPaymentMethods.find(method => method.id === 'multiple');
      const cashMethod = enabledPaymentMethods.find(method => method.id === 'cash');
      const others = enabledPaymentMethods.filter(method => !['cash', 'multiple'].includes(method.id));
      const ordered = [];
      if (cashMethod) ordered.push(cashMethod);
      if (multipleMethod) ordered.push(multipleMethod);
      return ordered.concat(others);
    }
    return enabledPaymentMethods.filter(method => method.id !== 'cash');
  }, [enabledPaymentMethods, isMultiplePayment]);

  const multiplePaymentEntries = useMemo(() => {
    if (!isMultiplePayment) return [];

    return enabledPaymentMethods
      .filter(method => method.id !== 'multiple')
      .map(method => {
        const raw = multiplePayments[method.id];
        const parsed = parseFloat(raw);
        const normalized = Number.isFinite(parsed) ? Math.max(parsed, 0) : 0;

        return {
          ...method,
          inputValue: raw ?? '',
          amount: Number(normalized.toFixed(2))
        };
      });
  }, [isMultiplePayment, enabledPaymentMethods, multiplePayments]);

  const totalMultipleAmount = useMemo(() => {
    if (!isMultiplePayment) return 0;
    return multiplePaymentEntries.reduce((sum, entry) => sum + entry.amount, 0);
  }, [isMultiplePayment, multiplePaymentEntries]);

  const multipleChange = isMultiplePayment ? Math.max(totalMultipleAmount - totalDue, 0) : 0;
  const multipleRemaining = isMultiplePayment ? Math.max(totalDue - totalMultipleAmount, 0) : 0;
  const cashSplitEntry = isMultiplePayment
    ? multiplePaymentEntries.find(entry => entry.backendMethod === 'cash')
    : null;
  const multipleChangeBlocked = isMultiplePayment && multipleChange > 0 && (!cashSplitEntry || cashSplitEntry.amount < multipleChange);

  const calculateChange = () => {
    // Usar el valor en tiempo real si está disponible, sino el valor confirmado
    const received = parseFloat(liveReceivedAmount || receivedAmount) || 0;
    return received - totalDue;
  };

  const calculateExpectedCash = () => {
    if (!cashSession) return 0;

    // Usar el objeto normalizado datosCorte
    const openingAmount = cashSession.openingAmount ||
      ((datosCorte?.denominacionesInicio || []).reduce((sum, denom) => sum + (Number(denom.total) || 0), 0));

    const ventas = Number(datosCorte?.ventas) || 0;
    const compras = Number(datosCorte?.compras) || 0;
    const ingresos = Number(datosCorte?.ingresos) || 0;
    const retiros = Number(datosCorte?.retiros) || 0;

    return openingAmount + ventas - compras + ingresos - retiros;
  };

  // Denominaciones para el conteo en MXN
  const denominations = [
    { label: '$1000', value: 1000, type: 'bill' },
    { label: '$500', value: 500, type: 'bill' },
    { label: '$200', value: 200, type: 'bill' },
    { label: '$100', value: 100, type: 'bill' },
    { label: '$50', value: 50, type: 'bill' },
    { label: '$20', value: 20, type: 'bill' },
    { label: '$10', value: 10, type: 'coin' },
    { label: '$5', value: 5, type: 'coin' },
    { label: '$2', value: 2, type: 'coin' },
    { label: '$1', value: 1, type: 'coin' },
    { label: '¢50', value: 0.5, type: 'coin' },
    { label: '¢20', value: 0.2, type: 'coin' },
    { label: '¢10', value: 0.1, type: 'coin' },
    { label: '¢5', value: 0.05, type: 'coin' },
    { label: 'Otros', value: 0, type: 'other' }
  ];

  const calculateCountedTotal = () => {
    return denominacionesCorte.reduce((sum, denom) => sum + denom.total, 0);
  };

  const canFinalize = () => {
    if (ticket.items.length === 0) return false;

    if (isMultiplePayment) {
      const validSplits = multiplePaymentEntries.filter(entry => entry.amount > 0);
      if (validSplits.length === 0) return false;
      if (multipleChangeBlocked) return false;
      return totalMultipleAmount >= totalDue;
    }

    if (isCashPayment) {
      // Usar el valor en tiempo real (liveReceivedAmount) si está disponible, sino usar receivedAmount
      // Esto permite que el botón se habilite mientras el usuario escribe
      const received = parseFloat(liveReceivedAmount || receivedAmount) || 0;
      return received >= totalDue;
    }
    return true;
  };

  const handleFinalize = () => {
    if (ticket.items.length === 0) {
      alertHook.showWarning(
        'Ticket vacío',
        'Agrega al menos un producto antes de finalizar la venta.'
      );
      return;
    }

    if (isMultiplePayment) {
      const validSplits = multiplePaymentEntries.filter(entry => entry.amount > 0);
      if (validSplits.length === 0) {
        alertHook.showWarning(
          'Montos requeridos',
          'Ingresa los montos a cobrar en los métodos de pago seleccionados.'
        );
        return;
      }

      if (multipleRemaining > 0) {
        alertHook.showWarning(
          'Monto pendiente',
          `Aún faltan ${formatCurrency(multipleRemaining)} para cubrir el total de la venta.`
        );
        return;
      }

      if (multipleChangeBlocked) {
        alertHook.showWarning(
          'Cambio inválido',
          'El cambio debe salir del monto capturado en efectivo. Ajusta los importes registrados.'
        );
        return;
      }
    } else if (isCashPayment) {
      const received = parseFloat(receivedAmount) || 0;
      if (received <= 0) {
        alertHook.showWarning(
          'Monto requerido',
          'Ingresa el monto recibido para finalizar la venta en efectivo.'
        );
        amountInputRef.current?.focus?.();
        return;
      }

      if (received < totalDue) {
        alertHook.showWarning(
          'Monto insuficiente',
          `Faltan ${formatCurrency(totalDue - received)} para completar el pago.`
        );
        amountInputRef.current?.focus?.();
        return;
      }
    }

    if (!canFinalize()) {
      alertHook.showWarning(
        'Revisa la información',
        'Verifica los datos de pago antes de finalizar la venta.'
      );
      return;
    }

    const methodDefinition = isMultiplePayment
      ? selectedPaymentMethod
      : (activePaymentMethod || enabledPaymentMethods[0]);
    const backendMethod = methodDefinition?.backendMethod || paymentMethod;
    const pointsPayload = pointsRedemption ? {
      pointsRedeemed: pointsRedemption.pointsToRedeem,
      discountAmount: pointsRedemption.pointsToRedeem / 10,
      customerId: ticket.customer.id
    } : null;

    const manualDiscountPayload = canApplyDiscount && manualDiscount ? {
      type: manualDiscount.type,
      value: Number(manualDiscount.value),
      amount: Number(manualDiscountAmount.toFixed(2)),
      reason: manualDiscount.reason || null
    } : null;

    let paymentData;

    if (isMultiplePayment) {
      const normalizedSplits = multiplePaymentEntries
        .filter(entry => entry.amount > 0)
        .map(entry => ({
          methodId: entry.id,
          methodLabel: entry.label,
          backendMethod: entry.backendMethod || entry.id,
          amount: Number(entry.amount.toFixed(2)),
          originalAmount: Number(entry.amount.toFixed(2))
        }));

      const totalSplitAmount = Number(
        normalizedSplits.reduce((sum, entry) => sum + entry.originalAmount, 0).toFixed(2)
      );
      const changeForSplit = Number(Math.max(totalSplitAmount - totalDue, 0).toFixed(2));
      const cashEntry = normalizedSplits.find(entry => entry.backendMethod === 'cash');

      if (changeForSplit > 0 && (!cashEntry || cashEntry.originalAmount < changeForSplit)) {
        alertHook.showError(
          'Distribución inválida',
          'El cambio solo puede entregarse desde el monto en efectivo.'
        );
        return;
      }

      const adjustedSplits = normalizedSplits.map(entry => {
        const appliedAmount = entry.backendMethod === 'cash'
          ? Number(Math.max(entry.originalAmount - changeForSplit, 0).toFixed(2))
          : entry.originalAmount;
        return {
          ...entry,
          amount: appliedAmount
        };
      });

      paymentData = {
        method: backendMethod,
        methodId: methodDefinition?.id,
        methodLabel: methodDefinition?.label,
        receivedAmount: Number((cashEntry ? cashEntry.originalAmount : totalSplitAmount).toFixed(2)),
        change: changeForSplit,
        totalReceived: totalSplitAmount,
        splitPayments: adjustedSplits,
        rawSplitPayments: normalizedSplits,
        pointsRedemption: pointsPayload,
        manualDiscount: manualDiscountPayload
      };
    } else {
      paymentData = {
        method: backendMethod,
        methodId: methodDefinition?.id,
        methodLabel: methodDefinition?.label,
        receivedAmount: parseFloat(receivedAmount) || totalDue,
        change: backendMethod === 'cash' ? calculateChange() : 0,
        pointsRedemption: pointsPayload,
        manualDiscount: manualDiscountPayload
      };
    }

    onFinalize(paymentData);
    setReceivedAmount('');
    setLiveReceivedAmount(''); // Limpiar también el valor en tiempo real
    setPointsRedemption(null); // Limpiar canje de puntos
    setManualDiscount(null);
    setMultiplePayments({});
    setMultipleOverrides(null);
  };

  const handleSavePending = () => {
    if (ticket.items.length === 0) return;
    onSavePending();
    setReceivedAmount('');
    setLiveReceivedAmount(''); // Limpiar también el valor en tiempo real
    setPointsRedemption(null); // Limpiar canje de puntos
    setManualDiscount(null);
    setMultiplePayments({});
    setMultipleOverrides(null);
  };

  // Funciones para manejo de canje de puntos
  const handlePointsRedemption = () => {
    if (!canRedeemPoints(ticket.customer, totals.total)) {
      alertHook.showError('No se pueden canjear puntos', 'El cliente no tiene suficientes puntos para canjear');
      return;
    }
    setShowPointsModal(true);
  };

  const handleConfirmPointsRedemption = async (redemptionOption) => {
    try {
      // Procesar el canje de puntos
      const result = await processPointsRedemption(
        ticket.customer.id,
        redemptionOption.pointsToRedeem,
        'canje_venta'
      );

      if (result.success) {
        setPointsRedemption(redemptionOption);
        alertHook.showSuccess(
          'Puntos canjeados',
          `Se canjearon ${redemptionOption.pointsToRedeem} puntos por $${result.pointsValue.toFixed(2)}`
        );

        // Scroll automático para mostrar el elemento de canje
        setTimeout(() => {
          const checkoutArea = document.querySelector('[data-area="checkout"]');
          if (checkoutArea) {
            checkoutArea.scrollIntoView({ behavior: 'smooth', block: 'end' });
          }
        }, 100);
      } else {
        alertHook.showError('Error al canjear puntos', result.error);
      }
    } catch (error) {
      alertHook.showError('Error inesperado', 'No se pudo procesar el canje de puntos');
    }
  };

  const handleRemovePointsRedemption = () => {
    setPointsRedemption(null);
    alertHook.showInfo('Canje removido', 'Se ha removido el canje de puntos');
  };

  // Handlers para caja
  const handleCashAction = (action) => {
    setCashAction(action);
    setCashActionData({ amount: '', note: '' });
  };

  const handleCashActionSubmit = async () => {
    if (cashAction === 'open') {
      // Para apertura de caja, validar denominaciones
      if (!denominacionesInicio || denominacionesInicio.length === 0) {
        alertHook.showError('Error de Validación', 'Debe ingresar al menos una denominación para abrir la caja');
        return;
      }

      const totalInicial = denominacionesInicio.reduce((sum, denom) => sum + denom.total, 0);
      if (totalInicial <= 0) {
        alertHook.showError('Error de Validación', 'El monto inicial debe ser mayor a cero');
        return;
      }

      try {
        const result = await abrirCaja({
          sucursal: user?.sucursal || 1, // Usar sucursal del usuario o default
          usuario: user?.id,
          denominacionesInicio: denominacionesInicio,
          observaciones: cashActionData.note
        });

        if (result.success) {
          // Llamar al callback del padre con los datos de la nueva sesión de caja
          onOpenCashSession(totalInicial, result.data);
          setCashAction(null);
          setCountedCash({});
          setDenominacionesInicio([]);
          setCashActionData({ amount: '', note: '' });
        } else {
          alertHook.showError('Error al Abrir Caja', result.error);
        }
      } catch (error) {
        console.error('Error al abrir caja:', error);
        alertHook.showError('Error Inesperado', 'Error inesperado al abrir la caja');
      }
    } else {
      // Para ingresos y retiros, usar las funciones del hook useCajas
      const amount = parseFloat(cashActionData.amount);
      if (!amount || amount <= 0) return;

      try {
        let result;
        const movementData = {
          type: cashAction,
          amount: amount,
          description: cashActionData.note || (cashAction === 'income' ? 'Ingreso de efectivo' : 'Retiro de efectivo'),
          user_id: user?.id,
          timestamp: new Date().toISOString()
        };

        if (cashAction === 'income') {
          result = await registrarIngreso(null, movementData);
        } else if (cashAction === 'withdrawal') {
          result = await registrarIngreso(null, movementData);
        }

        if (result?.success) {
          alertHook.showSuccess(
            cashAction === 'income' ? 'Ingreso Registrado' : 'Retiro Registrado',
            `Se ha registrado correctamente el ${cashAction === 'income' ? 'ingreso' : 'retiro'} de ${formatCurrency(amount)}`
          );
          setCashAction(null);
          setCashActionData({ amount: '', note: '' });

          // Actualizar la UI del padre si es necesario
          if (onAddCashMovement) {
            onAddCashMovement(cashAction === 'income' ? 'ingreso' : 'retiro', amount, cashActionData.note);
          }
        } else {
          alertHook.showError(
            cashAction === 'income' ? 'Error al Registrar Ingreso' : 'Error al Registrar Retiro',
            result?.error || 'Ha ocurrido un error inesperado'
          );
        }
      } catch (error) {
        console.error('Error en operación de caja:', error);
        alertHook.showError(
          'Error Inesperado',
          'Ha ocurrido un error inesperado al procesar la operación'
        );
      }
    }
  };

  const handleCashActionCancel = () => {
    setCashAction(null);
    setCashActionData({ amount: '', note: '' });
    setCountedCash({});
    setDenominacionesInicio([]);
    setDenominacionesCorte([]);
  };

  const handleCloseWizard = async () => {
    if (closeStep === 3) {
      if (!denominacionesCorte || denominacionesCorte.length === 0) {
        alertHook.showError('Error de Validación', 'Debe realizar el conteo de denominaciones para cerrar la caja');
        return;
      }

      try {
        const result = await cerrarCaja({
          id: cashSession?.backendData?.id,
          idTemporal: cashSession?.backendData?.id_temporal,
          denominacionesCorte: denominacionesCorte,
          ventas: cashSession?.totals?.salesCash || 0,
          compras: cashSession?.totals?.purchasesCash || 0,
          ingresos: cashSession?.movements?.filter(m => m.type === 'ingreso').reduce((sum, m) => sum + m.amount, 0) || 0,
          retiros: cashSession?.movements?.filter(m => m.type === 'retiro').reduce((sum, m) => sum + m.amount, 0) || 0,
          observaciones: observations,
          usuario: user?.id
        });

        if (result.success) {
          // Guardar corte localmente también
          onCloseCashSession(result.data);
          setCloseStep(0);
          setCountedCash({});
          setDenominacionesCorte([]);
          setObservations('');
          setShowCashPanel(false);
        } else {
          alertHook.showError('Error al Cerrar Caja', result.error);
        }
      } catch (error) {
        console.error('Error al cerrar caja:', error);
        alertHook.showError('Error Inesperado', 'Error inesperado al cerrar la caja');
      }
    }
  };

  const handleCloseStep = (step) => {
    setCloseStep(step);
  };

  const handlePrint = async () => {
    try {
      // Preparar los datos para el ticket de corte de caja
      const closureData = {
        cashSession,
        datosCorte,
        countedCash,
        denominations, // Agregar las denominaciones para el cálculo
        observations,
        user: user || {}
      };

      // Imprimir usando el sistema de impresión
      const result = await printCashClosureTicket(closureData);

      if (result.success) {
        alertHook.showAlert('Ticket de corte enviado a impresión correctamente', 'success');
      } else {
        alertHook.showAlert(`Error al imprimir: ${result.message}`, 'error');
      }
    } catch (error) {
      console.error('Error imprimiendo corte de caja:', error);
      alertHook.showAlert('Error inesperado al imprimir el corte de caja', 'error');
    }
  };

  // Sistema de atajos de teclado para el checkout
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Solo procesar atajos si no estamos en el panel de caja
      if (showCashPanel) return;

      // Evitar procesar si estamos escribiendo en un input
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
        // Permitir Enter en el input de monto para finalizar
        if (e.key === 'Enter' && e.target === amountInputRef.current) {
          e.preventDefault();
          handleFinalize();
          return;
        }
        return;
      }

      switch (e.key) {
        case 'F2':
          e.preventDefault();
          // Abrir modal de búsqueda de cliente
          openCustomerSearchModal();
          break;

        case 'F4': {
          e.preventDefault();
          // Alternar método de pago (ciclo por métodos habilitados)
          const methodIds = enabledPaymentMethods.map(method => method.id);
          const currentIndex = methodIds.indexOf(paymentMethod);
          const nextIndex = currentIndex === -1 ? 0 : (currentIndex + 1) % methodIds.length;
          setPaymentMethod(methodIds[nextIndex]);
          setMultipleOverrides(null);
          break;
        }

        case 'F6':
          e.preventDefault();
          // Focus en monto recibido (solo si es efectivo)
          if ((enabledPaymentMethods.find(method => method.id === paymentMethod)?.backendMethod || 'cash') === 'cash') {
            amountInputRef.current?.focus();
          }
          break;

        case 'Enter':
          e.preventDefault();
          // Finalizar venta
          handleFinalize();
          break;

        case 'F12':
          e.preventDefault();
          // Guardar pendiente
          handleSavePending();
          break;

        default:
          break;
      }
    };

    // Solo agregar listeners si no estamos en panel de caja
    if (!showCashPanel) {
      document.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showCashPanel, paymentMethod, enabledPaymentMethods, handleFinalize, handleSavePending]);

  // Auto-focus en monto cuando cambia a efectivo
  useEffect(() => {
    if (isCashPayment && !showCashPanel) {
      // Pequeño delay para asegurar que el input esté renderizado
      setTimeout(() => {
        amountInputRef.current?.focus();
      }, 100);
    } else if (!isMultiplePayment) {
      // Limpiar valores cuando no es efectivo
      setReceivedAmount('');
      setLiveReceivedAmount('');
    }
  }, [isCashPayment, isMultiplePayment, showCashPanel]);

  useEffect(() => {
    if (!isMultiplePayment) {
      setMultiplePayments({});
      setMultipleOverrides(null);
      return;
    }

    setMultiplePayments(prev => {
      if (Object.keys(prev).length > 0) {
        return prev;
      }

      return {};
    });
  }, [isMultiplePayment]);

  useEffect(() => {
    if (!canApplyDiscount) {
      if (manualDiscount) {
        setManualDiscount(null);
      }
      if (showDiscountModal) {
        setShowDiscountModal(false);
      }
    }
  }, [canApplyDiscount, manualDiscount, showDiscountModal]);


  const change = calculateChange();
  const expectedCash = calculateExpectedCash();
  const countedTotal = calculateCountedTotal();
  const difference = countedTotal - expectedCash;

  return (
    <div className={styles.container} data-area="checkout">
      {/* Header compacto con selector de cliente */}
      <div className={styles.header}>
        <button
          className={styles.headerCustomerButton}
          onClick={() => {
            openCustomerSearchModal();
          }}
          type="button"
          title="Seleccionar cliente (F2)"
        >
          <span className={styles.headerCustomerIcon}>
            <User size={18} />
          </span>
          <span className={styles.headerCustomerInfo}>
            <span className={styles.headerCustomerLabel}>Cliente</span>
            <span className={styles.headerCustomerName}>
              {ticket.customer?.name || 'PÚBLICO GENERAL'}
            </span>
          </span>
          <ChevronDown size={16} className={styles.headerCustomerCaret} />
        </button>

        {/* Botón de Caja - Navega a Caja Actual */}
        <button
          className={`${styles.cashToggleButton} ${checkingCashRegister ? styles.checking :
            hasCashRegisterOpen ? styles.open : styles.closed
            }`}
          onClick={() => {
            // Navegar a la pantalla de Caja Actual usando el sistema de navegación
            const event = new CustomEvent('navigateToCashier');
            window.dispatchEvent(event);
          }}
          title={
            checkingCashRegister ? 'Verificando estado de caja...' :
              hasCashRegisterOpen ? 'Caja abierta - Click para ir a Caja Actual' : 'Caja cerrada - Click para ir a Caja Actual'
          }
        >
          <DollarSign size={16} />
          Ir a Caja
          {checkingCashRegister && <div className={styles.loadingIndicator}>⏳</div>}
          {!checkingCashRegister && hasCashRegisterOpen && <div className={styles.cashIndicator}></div>}
          {!checkingCashRegister && !hasCashRegisterOpen && <div className={styles.closedIndicator}>🔒</div>}
        </button>
      </div>

      <div className={styles.content}>
        {/* Contenedor de Venta - Visible cuando showCashPanel es false */}
        {!showCashPanel && (
          <div className={styles.saleContent}>
            {/* Skeleton cuando está cargando */}
            {(loading || checkingCashRegister) && (
              <div className={styles.skeletonContainer}>
                {/* Skeleton del cliente */}
                <div style={{ marginBottom: '24px' }}>
                  <SkeletonCard showIcon={true} showSubtitle={true} />
                </div>
                
                {/* Skeleton de métodos de pago */}
                <div style={{ marginBottom: '24px' }}>
                  <SkeletonLine width="180px" height="20px" style={{ marginBottom: '16px' }} />
                  <SkeletonCard showIcon={true} showSubtitle={false} />
                  <div style={{ marginTop: '12px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '12px' }}>
                    <SkeletonCard showIcon={true} showSubtitle={false} />
                    <SkeletonCard showIcon={true} showSubtitle={false} />
                    <SkeletonCard showIcon={true} showSubtitle={false} />
                  </div>
                </div>

                {/* Skeleton de totales */}
                <div style={{ marginBottom: '24px', padding: '16px', background: 'var(--md-surface-50)', borderRadius: '8px' }}>
                  <SkeletonLine width="100px" height="20px" style={{ marginBottom: '16px' }} />
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
                    <SkeletonLine width="120px" height="16px" />
                    <SkeletonLine width="80px" height="16px" />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
                    <SkeletonLine width="100px" height="16px" />
                    <SkeletonLine width="70px" height="16px" />
                  </div>
                  <div style={{ marginTop: '16px', paddingTop: '16px', borderTop: '1px solid var(--md-divider)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <SkeletonLine width="80px" height="24px" />
                      <SkeletonLine width="100px" height="24px" />
                    </div>
                  </div>
                </div>

                {/* Skeleton de botones de acción */}
                <div style={{ display: 'flex', gap: '12px', marginTop: '24px' }}>
                  <SkeletonBox width="100%" height="48px" />
                  <SkeletonBox width="100%" height="48px" />
                </div>
              </div>
            )}
            {/* Mensaje de advertencia si no hay caja abierta */}
            {!loading && !checkingCashRegister && !hasCashRegisterOpen && (
              <div className={styles.warningMessage}>
                <div className={styles.warningIcon}>⚠️</div>
                <div className={styles.warningText}>
                  <strong>Caja Cerrada</strong>
                  <br />
                  Debes abrir una caja antes de realizar ventas
                </div>
                <button
                  className={styles.openCashQuickButton}
                  onClick={() => {
                    const event = new CustomEvent('navigateToCashier');
                    window.dispatchEvent(event);
                  }}
                >
                  Ir a Caja Actual
                </button>
              </div>
            )}

            <div className={styles.hiddenCustomerSearch}>
              <CustomerSearchInput
                ref={customerSearchRef}
                label="Cliente (F2)"
                value={ticket.customer?.name || ''}
                onChange={(newValue) => {
                  if (ticket.customer && ticket.customer.name !== newValue) {
                    onCustomerChange({ ...ticket.customer, name: newValue });
                  }
                }}
                onCustomerSelect={(customer) => {
                  onCustomerChange(customer);
                }}
                placeholder="Buscar cliente... (F2)"
                onExposeOpenModal={(fn) => {
                  customerSearchModalRef.current = fn;
                }}
              />
            </div>

            {ticket.customer && !ticket.customer.isSystem && (
              <div className={styles.section}>
                <div className={styles.customerSummaryCard}>
                  <div className={styles.customerSummaryHeader}>
                    <div className={styles.customerSummaryInfo}>
                      <span className={styles.customerSummaryLabel}>Cliente seleccionado</span>
                      <span className={styles.customerSummaryName}>{ticket.customer.name}</span>
                    </div>
                    <button
                      className={styles.resetCustomerButton}
                      onClick={() => {
                        fetch('/api/customers?search=PÚBLICO GENERAL&limit=50')
                          .then(res => res.json())
                          .then(data => {
                            const publicCustomer = data.customers.find(c => c.isSystem);
                            if (publicCustomer) {
                              onCustomerChange(publicCustomer);
                            }
                          })
                          .catch(err => console.error('Error cargando cliente por defecto:', err));
                      }}
                      type="button"
                      title="Volver a PÚBLICO GENERAL"
                    >
                      <X size={14} />
                      Usar PÚBLICO GENERAL
                    </button>
                  </div>
                  <div className={styles.customerInfo}>
                    {ticket.customer.phone && (
                      <div className={styles.customerInfoItem}>
                        <span className={styles.customerInfoLabel}>Teléfono:</span>
                        <span className={styles.customerInfoValue}>{ticket.customer.phone}</span>
                      </div>
                    )}
                    {ticket.customer.email && (
                      <div className={styles.customerInfoItem}>
                        <span className={styles.customerInfoLabel}>Email:</span>
                        <span className={styles.customerInfoValue}>{ticket.customer.email}</span>
                      </div>
                    )}
                    {ticket.customer.totalSales !== undefined && ticket.customer.totalSales > 0 && (
                      <div className={styles.customerInfoItem}>
                        <span className={styles.customerInfoLabel}>Total compras:</span>
                        <span className={styles.customerInfoValue}>
                          {formatCurrency(ticket.customer.totalSales)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div className={styles.pointsSection}>
                  {(() => {
                    const customerPointsInfo = getCustomerPointsInfo(ticket.customer);
                    const canRedeem = canRedeemPoints(ticket.customer, totals.total);

                    return (
                      <>
                        <div className={styles.pointsInfo}>
                          <div className={styles.pointsDisplay}>
                            <div className={styles.pointsAmount}>
                              {customerPointsInfo.availablePoints.toLocaleString()} puntos
                            </div>
                            <div className={styles.pointsValue}>
                              = {formatCurrency(customerPointsInfo.pointsValue)}
                            </div>
                          </div>

                          {canRedeem && (
                            <button
                              className={styles.pointsButton}
                              onClick={handlePointsRedemption}
                              type="button"
                            >
                              <Coins size={16} />
                              Canjear Puntos
                            </button>
                          )}
                        </div>

                        {pointsRedemption && (
                          <div className={styles.pointsRedemption}>
                            <div className={styles.redemptionInfo}>
                              <div className={styles.redemptionLabel}>Canje aplicado:</div>
                              <div className={styles.redemptionDetails}>
                                {pointsRedemption.pointsToRedeem.toLocaleString()} puntos
                                <span className={styles.redemptionSeparator}>→</span>
                                {formatCurrency(pointsRedemption.pointsToRedeem / 10)}
                              </div>
                            </div>
                            <button
                              className={styles.removeRedemptionButton}
                              onClick={handleRemovePointsRedemption}
                              type="button"
                            >
                              <X size={14} />
                            </button>
                          </div>
                        )}

                        {!canRedeem && customerPointsInfo.availablePoints > 0 && (
                          <div className={styles.pointsWarning}>
                            Puntos insuficientes para canjear
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>
              </div>
            )}

            {/* Pago */}
            <div className={styles.section}>
              <h3 className={styles.sectionTitle}>
                Métodos de Pago <span className={styles.shortcutHint}>(F4)</span>
              </h3>

              {!isMultiplePayment && (
                <div
                  className={`${styles.cashPaymentCard} ${effectiveActiveMethod === 'cash' ? styles.active : ''}`}
                  onClick={() => {
                    setPaymentMethod('cash');
                    setMultipleOverrides(null);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setPaymentMethod('cash');
                      setMultipleOverrides(null);
                    }
                  }}
                >
                  <div className={styles.cashHeader}>
                    <div className={styles.cashHeaderIcon}>
                      <DollarSign size={20} />
                    </div>
                    <div className={styles.cashHeaderInfo}>
                      <span className={styles.cashHeaderLabel}>Efectivo</span>
                      <span className={styles.cashHeaderTotal}>
                        Total a cobrar: {formatCurrency(totalDue)}
                      </span>
                    </div>
                  </div>

                  <div className={styles.cashBody}>
                    <CurrencyInput
                      ref={amountInputRef}
                      label="Monto recibido (F6)"
                      value={receivedAmount}
                      onChange={(e) => {
                        setReceivedAmount(e.target.value);
                        setLiveReceivedAmount(e.target.value);
                      }}
                      onLiveChange={(e) => {
                        // Solo actualizar liveReceivedAmount para validación en tiempo real
                        // No tocar receivedAmount para no interferir con el formateo del input
                        setLiveReceivedAmount(e.target.value);
                      }}
                      placeholder="0.00"
                      min={0}
                      required={isCashPayment}
                      containerClassName={styles.cashAmountInput}
                      inputClassName={styles.cashAmountInputField}
                      labelClassName={styles.cashAmountLabel}
                    />

                    {quickAmountSuggestions.length > 0 && (
                      <div className={styles.quickAmounts}>
                        {quickAmountSuggestions.map((amount) => (
                          <button
                            key={amount}
                            className={styles.quickAmountButton}
                            type="button"
                            onClick={() => {
                              const normalized = amount.toFixed(2);
                              setPaymentMethod('cash');
                              setMultipleOverrides(null);
                              setReceivedAmount(normalized);
                              setLiveReceivedAmount(normalized);
                              setTimeout(() => amountInputRef.current?.focus(), 0);
                            }}
                          >
                            {formatCurrency(amount)}
                          </button>
                        ))}
                      </div>
                    )}

                    {(liveReceivedAmount || receivedAmount) && (
                      <div className={`${styles.changeAmount} ${change < 0 ? styles.negative : ''}`}>
                        {change < 0
                          ? <>Faltan: {formatCurrency(Math.abs(change))}</>
                          : <>Cambio: {formatCurrency(Math.max(0, change))}</>}
                      </div>
                    )}
                  </div>

                </div>
              )}

              <div className={styles.paymentMethodsList}>
                {paymentMethodCards.map((method) => {
                  const Icon = method.icon || ArrowLeftRight;
                  const isMultipleSelector = method.id === 'multiple';
                  const isActive = method.id === effectiveActiveMethod;
                  const splitEntry = multiplePaymentEntries.find(entry => entry.id === method.id);
                  const showSplitInput = isMultiplePayment && !isMultipleSelector;

                  return (
                    <div
                      key={method.id}
                      className={`${styles.paymentMethodCard} ${isActive ? styles.active : ''} ${showSplitInput ? styles.splitMode : ''}`}
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        if (isMultipleSelector) {
                          setPaymentMethod(method.id);
                          setMultipleOverrides(null);
                          return;
                        }

                        setPaymentMethod(method.id);
                        if (isMultiplePayment) {
                          setMultipleOverrides(null);
                        } else {
                          setMultipleOverrides(null);
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setPaymentMethod(method.id);
                          setMultipleOverrides(null);
                        }
                      }}
                    >
                      <div className={styles.paymentMethodMain}>
                        <div className={styles.paymentMethodIcon}>
                          <Icon size={20} />
                        </div>
                        <div className={styles.paymentMethodInfo}>
                          <span className={styles.paymentMethodLabel}>{method.label}</span>
                          {method.description && (
                            <span className={styles.paymentMethodDescription}>
                              {method.description}
                            </span>
                          )}
                        </div>
                      </div>
                      {showSplitInput && (
                        <div
                          className={styles.paymentMethodSplitInput}
                          onClick={(e) => e.stopPropagation()}
                          onMouseDown={(e) => e.stopPropagation()}
                        >
                          <span className={styles.paymentMethodSplitCurrency}>$</span>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            inputMode="decimal"
                            className={styles.paymentMethodSplitControl}
                            value={splitEntry?.inputValue ?? ''}
                            placeholder="0.00"
                            onFocus={(e) => {
                              e.stopPropagation();
                              e.target.select();
                              setMultipleOverrides(method.id);
                            }}
                            onChange={(e) => handleMultiplePaymentChange(method.id, e.target.value)}
                            onBlur={(e) => {
                              if (e.target.value === '') return;
                              const parsedValue = parseFloat(e.target.value);
                              if (!Number.isNaN(parsedValue)) {
                                handleMultiplePaymentChange(method.id, parsedValue.toFixed(2));
                              }
                            }}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {isMultiplePayment && (
                <div className={styles.multipleSummary}>
                  <span>Total capturado: {formatCurrency(totalMultipleAmount)}</span>
                  <div className={styles.multipleSummaryRight}>
                    {multipleRemaining > 0 && (
                      <span className={styles.multipleSummaryMissing}>
                        Faltan {formatCurrency(multipleRemaining)}
                      </span>
                    )}
                    {multipleChange > 0 && (
                      <span className={styles.multipleSummaryChange}>
                        Cambio {formatCurrency(multipleChange)}
                      </span>
                    )}
                  </div>
                  {multipleChangeBlocked && (
                    <div className={styles.multipleSummaryError}>
                      El cambio debe salir del efectivo. Ajusta los montos.
                    </div>
                  )}
                </div>
              )}

              {canApplyDiscount && (
                <div className={styles.checkoutActionsContainer}>
                  <h4 className={styles.checkoutActionsTitle}>Acciones</h4>
                  <div className={styles.checkoutActionsList}>
                    <button
                      type="button"
                      className={styles.checkoutActionButton}
                      onClick={() => setShowDiscountModal(true)}
                    >
                      <span className={styles.checkoutActionIcon}>
                        <BadgePercent size={18} />
                      </span>
                      <span className={styles.checkoutActionContent}>
                        <span className={styles.checkoutActionTitle}>Aplicar descuento</span>
                        <span className={styles.checkoutActionDescription}>
                          Define un monto o porcentaje de descuento para esta venta.
                        </span>
                      </span>
                    </button>
                  </div>

                  {canApplyDiscount && manualDiscount && (
                    <div className={styles.checkoutActionSummary}>
                      <div className={styles.checkoutActionSummaryMain}>
                        <span className={styles.checkoutActionSummaryAmount}>
                          -{formatCurrency(manualDiscountAmount)}
                        </span>
                        <span className={styles.checkoutActionSummaryLabel}>
                          {manualDiscount.type === 'percentage'
                            ? `Descuento del ${Number(manualDiscount.value).toFixed(2).replace(/\.?0+$/, '')}%`
                            : 'Descuento manual aplicado'}
                        </span>
                        {manualDiscount.reason && (
                          <span className={styles.checkoutActionSummaryReason}>
                            Motivo: {manualDiscount.reason}
                          </span>
                        )}
                      </div>
                      <div className={styles.checkoutActionSummaryButtons}>
                        <button
                          type="button"
                          className={styles.checkoutActionSummaryButton}
                          onClick={() => setShowDiscountModal(true)}
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          className={`${styles.checkoutActionSummaryButton} ${styles.checkoutActionSummaryButtonDanger}`}
                          onClick={() => setManualDiscount(null)}
                        >
                          Quitar
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

          </div>
        )}

        {/* Contenedor de Caja - Visible cuando showCashPanel es true */}
        {showCashPanel && (
          <div className={styles.cashContent}>
            {/* Acciones de caja (Ingreso/Retiro/Apertura) - Siempre visible si hay acción */}
            {cashAction && (
              <div className={styles.cashActionStep}>
                <div className={styles.cashActionHeader}>
                  <h3>
                    {cashAction === 'open' && 'Abrir Caja'}
                    {cashAction === 'income' && 'Registrar Ingreso'}
                    {cashAction === 'withdrawal' && 'Registrar Retiro'}
                  </h3>
                  <button
                    className={styles.backButton}
                    onClick={handleCashActionCancel}
                  >
                    ← Cancelar
                  </button>
                </div>

                <div className={styles.cashActionForm}>
                  {cashAction === 'open' ? (
                    // Formulario específico para apertura de caja con denominaciones
                    <>
                      <div className={styles.cashActionField}>
                        <div className={styles.denominationGrid}>
                          {denominations.map((denom) => (
                            <div key={denom.label} className={styles.denominationItem}>
                              <div className={styles.denominationLabel}>
                                {denom.label}
                                {denom.type === 'bill' && <span className={styles.billIcon}>💵</span>}
                                {denom.type === 'coin' && <span className={styles.coinIcon}>🪙</span>}
                              </div>
                              <input
                                type="number"
                                className={styles.denominationInput}
                                placeholder={denom.type === 'other' ? '0.00' : '0'}
                                value={countedCash[denom.label] || ''}
                                onChange={(e) => {
                                  const newCountedCash = {
                                    ...countedCash,
                                    [denom.label]: e.target.value
                                  };
                                  setCountedCash(newCountedCash);

                                  // Convertir a formato para el backend
                                  const denominacionesArray = denominations
                                    .map(d => {
                                      const cantidad = d.value > 0
                                        ? parseInt(newCountedCash[d.label]) || 0
                                        : 0;
                                      const total = d.value > 0
                                        ? cantidad * d.value
                                        : parseFloat(newCountedCash[d.label]) || 0;

                                      return {
                                        valor: d.value,
                                        cantidad: d.value > 0 ? cantidad : 1,
                                        total: total
                                      };
                                    })
                                    .filter(d => d.cantidad > 0 || d.total > 0);

                                  setDenominacionesInicio(denominacionesArray);
                                }}
                                min="0"
                                step={denom.type === 'other' ? '0.01' : '1'}
                              />
                              {denom.value > 0 && (
                                <div className={styles.denominationSubtotal}>
                                  = {formatCurrency((parseInt(countedCash[denom.label]) || 0) * denom.value)}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>

                        <div className={styles.countedTotalCard}>
                          <div className={styles.countedTotalTitle}>Total Inicial</div>
                          <div className={styles.countedTotalAmount}>
                            {formatCurrency(denominacionesInicio.reduce((sum, denom) => sum + denom.total, 0))}
                          </div>
                        </div>
                      </div>

                      <div className={styles.cashActionActions}>
                        <button
                          className={styles.cashActionSubmit}
                          onClick={handleCashActionSubmit}
                          disabled={!denominacionesInicio || denominacionesInicio.length === 0 || loadingCaja}
                        >
                          {loadingCaja ? 'Abriendo...' : 'Abrir Caja'}
                        </button>
                      </div>
                    </>
                  ) : (
                    // Formulario para ingresos y retiros (mantener original)
                    <>
                      <div className={styles.cashActionField}>
                        <CurrencyInput
                          label="Monto"
                          value={cashActionData.amount}
                          onChange={(e) => setCashActionData(prev => ({
                            ...prev,
                            amount: e.target.value
                          }))}
                          placeholder="0.00"
                          min={0}
                          required
                          autoFocus
                        />
                      </div>

                      <div className={styles.cashActionField}>
                        <TextArea
                          label="Nota (opcional)"
                          placeholder={
                            cashAction === 'income' ? 'Descripción del ingreso...' :
                              'Motivo del retiro...'
                          }
                          value={cashActionData.note}
                          onChange={(e) => setCashActionData(prev => ({
                            ...prev,
                            note: e.target.value
                          }))}
                          rows={3}
                        />
                      </div>

                      <div className={styles.cashActionActions}>
                        <button
                          className={styles.cashActionSubmit}
                          onClick={handleCashActionSubmit}
                          disabled={!cashActionData.amount || parseFloat(cashActionData.amount) <= 0 || loadingCaja}
                        >
                          {loadingCaja ? (
                            cashAction === 'income' ? 'Registrando...' : 'Procesando...'
                          ) : (
                            <>
                              {cashAction === 'income' && 'Registrar Ingreso'}
                              {cashAction === 'withdrawal' && 'Registrar Retiro'}
                            </>
                          )}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* Contenido normal de caja - Solo visible si no hay acción activa */}
            {!cashAction && (
              <div className={styles.cashNormalContent}>
                {!cashSession ? (
                  // Sin apertura de caja
                  <div className={styles.noCashSession}>
                    <div className={styles.noCashIcon}>
                      <DollarSign size={48} />
                    </div>
                    {checkingCashRegister ? (
                      <>
                        <h4>Verificando Estado de Caja...</h4>
                        <p>Consultando si tienes una caja abierta en el sistema.</p>
                        <div className={styles.loadingSpinner}>⏳</div>
                      </>
                    ) : hasCashRegisterOpen ? (
                      <>
                        <h4>Ya Tienes una Caja Abierta</h4>
                        <p>El sistema detectó que ya tienes una caja abierta. Los datos se están cargando...</p>
                        <div className={styles.loadingSpinner}>🔄</div>
                      </>
                    ) : (
                      <>
                        <h4>Apertura de Caja Requerida</h4>
                        <p>Para comenzar a trabajar, necesitas abrir la caja con un monto inicial.</p>
                        <button
                          className={styles.openCashButton}
                          onClick={() => handleCashAction('open')}
                          disabled={checkingCashRegister || hasCashRegisterOpen}
                        >
                          <DollarSign size={16} />
                          Abrir Caja
                        </button>
                      </>
                    )}
                  </div>
                ) : (
                  // Caja abierta - con diferentes pasos del proceso de cierre
                  <div className={styles.cashSessionInfo}>
                    {closeStep === 0 && (
                      // Vista normal de caja
                      <>
                        <div className={styles.cashSessionHeader}>

                          <span className={styles.cashStatusText}>
                            Caja abierta por {cashSession.openedBy}
                          </span>
                          <span className={styles.cashStatusDetails}>
                            {formatTime(cashSession.openedAt)} • Esperado: {formatCurrency(expectedCash)}
                          </span>

                        </div>

                        <div className={styles.cashTotalsGrid}>
                          <div className={styles.cashTotalCard}>
                            <div className={styles.cashTotalLabel}>Apertura</div>
                            <div className={styles.cashTotalAmount}>
                              {formatCurrency(cashSession.openingAmount)}
                            </div>
                          </div>
                          <div className={styles.cashTotalCard}>
                            <div className={styles.cashTotalLabel}>Ventas Efectivo</div>
                            <div className={styles.cashTotalAmount}>
                              {formatCurrency(cashSession.totals.salesCash)}
                            </div>
                          </div>
                          <div className={styles.cashTotalCard}>
                            <div className={styles.cashTotalLabel}>Compras Efectivo</div>
                            <div className={styles.cashTotalAmount}>
                              -{formatCurrency(cashSession.totals.purchasesCash)}
                            </div>
                          </div>
                        </div>

                        <div className={styles.cashActions}>
                          <button
                            className={`${styles.cashActionButton} ${styles.income}`}
                            onClick={() => handleCashAction('income')}
                          >
                            <TrendingUp size={16} />
                            Ingreso
                          </button>
                          <button
                            className={`${styles.cashActionButton} ${styles.withdrawal}`}
                            onClick={() => handleCashAction('withdrawal')}
                          >
                            <TrendingDown size={16} />
                            Retiro
                          </button>
                          <button
                            className={`${styles.cashActionButton} ${styles.close}`}
                            onClick={() => handleCloseStep(1)}
                          >
                            <Calculator size={16} />
                            Cerrar Caja
                          </button>
                        </div>
                      </>
                    )}

                    {closeStep === 1 && (
                      // Paso 1: Resumen
                      <div className={styles.closeStep}>
                        <div className={styles.closeStepHeader}>
                          <h3>Resumen de Caja</h3>
                          <button
                            className={styles.backButton}
                            onClick={() => handleCloseStep(0)}
                          >
                            ← Volver
                          </button>
                        </div>

                        <div className={styles.summaryGrid}>
                          <div className={styles.summaryCard}>
                            <div className={styles.summaryCardIcon}>💰</div>
                            <div className={styles.summaryCardTitle}>Apertura</div>
                            <div className={styles.summaryCardValue}>
                              {formatCurrency(cashSession.openingAmount || (datosCorte?.denominacionesInicio?.reduce((sum, denom) => sum + denom.total, 0) || 0))}
                            </div>
                          </div>
                          <div className={styles.summaryCard}>
                            <div className={styles.summaryCardIcon}>📈</div>
                            <div className={styles.summaryCardTitle}>Ventas Efectivo</div>
                            <div className={styles.summaryCardValue}>
                              {formatCurrency(cashSession.totals?.salesCash || datosCorte?.ventas || 0)}
                            </div>
                          </div>
                          <div className={styles.summaryCard}>
                            <div className={styles.summaryCardIcon}>📉</div>
                            <div className={styles.summaryCardTitle}>Compras Efectivo</div>
                            <div className={styles.summaryCardValue}>
                              -{formatCurrency(cashSession.totals?.purchasesCash || datosCorte?.compras || 0)}
                            </div>
                          </div>
                          <div className={styles.summaryCard}>
                            <div className={styles.summaryCardIcon}>↗️</div>
                            <div className={styles.summaryCardTitle}>Ingresos</div>
                            <div className={styles.summaryCardValue}>
                              +{formatCurrency(datosCorte?.ingresos || 0)}
                            </div>
                          </div>
                          <div className={styles.summaryCard}>
                            <div className={styles.summaryCardIcon}>↙️</div>
                            <div className={styles.summaryCardTitle}>Retiros</div>
                            <div className={styles.summaryCardValue}>
                              -{formatCurrency(datosCorte?.retiros || 0)}
                            </div>
                          </div>
                          <div className={styles.summaryCard}>
                            <div className={styles.summaryCardIcon}>🔄</div>
                            <div className={styles.summaryCardTitle}>Movimientos Netos</div>
                            <div className={styles.summaryCardValue}>
                              {formatCurrency(
                                (datosCorte?.ingresos || 0) - (datosCorte?.retiros || 0)
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Detalle de Movimientos */}
                        {datosCorte?.movimientos && datosCorte.movimientos.length > 0 && (
                          <div className={styles.movementsDetail}>
                            <div className={styles.movementsHeader}>
                              <h4>Detalle de Movimientos</h4>
                              <span className={styles.movementsCount}>
                                ({datosCorte.movimientos.length} movimientos)
                              </span>
                            </div>

                            {/* Mostrar solo los primeros 3 movimientos por defecto */}
                            <div className={styles.movementsList}>
                              {datosCorte.movimientos.slice(0, showAllMovements ? undefined : 3).map((mov, index) => (
                                <div key={index} className={styles.movementItem}>
                                  <div className={styles.movementType}>
                                    {mov.tipo === 'ingreso' && '↗️ Ingreso'}
                                    {mov.tipo === 'retiro' && '↙️ Retiro'}
                                    {mov.tipo === 'venta' && '📈 Venta'}
                                    {mov.tipo === 'compra' && '📉 Compra'}
                                    {mov.tipo === 'cierre' && '🔒 Cierre'}
                                  </div>
                                  <div className={styles.movementConcept}>
                                    {mov.concepto || 'Sin concepto'}
                                  </div>
                                  <div className={styles.movementAmount}>
                                    {mov.tipo === 'ingreso' || mov.tipo === 'venta' ? '+' : '-'}
                                    {formatCurrency(Math.abs(mov.cantidad))}
                                  </div>
                                  <div className={styles.movementTime}>
                                    {formatTime(mov.fecha)}
                                  </div>
                                </div>
                              ))}
                            </div>

                            {/* Botón para mostrar más/menos movimientos */}
                            {datosCorte.movimientos.length > 3 && (
                              <button
                                className={styles.showMoreButton}
                                onClick={() => setShowAllMovements(!showAllMovements)}
                              >
                                {showAllMovements ? (
                                  <>
                                    <span>Mostrar menos</span>
                                    <span className={styles.showMoreIcon}>▲</span>
                                  </>
                                ) : (
                                  <>
                                    <span>Ver más movimientos</span>
                                    <span className={styles.showMoreIcon}>▼</span>
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        )}

                        <div className={styles.expectedCashCard}>
                          <div className={styles.expectedCashTitle}>Efectivo Esperado</div>
                          <div className={styles.expectedCashAmount}>
                            {formatCurrency(expectedCash)}
                          </div>
                          <div className={styles.expectedCashSubtitle}>
                            {cashSession.tickets.length || 0} tickets procesados
                          </div>
                        </div>

                        <div className={styles.closeStepActions}>
                          <button
                            className={styles.nextButton}
                            onClick={() => handleCloseStep(2)}
                          >
                            Continuar al Conteo →
                          </button>
                        </div>
                      </div>
                    )}

                    {closeStep === 2 && (
                      // Paso 2: Conteo
                      <div className={styles.closeStep}>
                        <div className={styles.closeStepHeader}>
                          <h3>Conteo Físico de Efectivo</h3>
                          <button
                            className={styles.backButton}
                            onClick={() => handleCloseStep(1)}
                          >
                            ← Volver
                          </button>
                        </div>

                        <div className={styles.countingInstructions}>
                          <p>Cuenta el dinero físico en caja por denominación:</p>
                        </div>

                        <div className={styles.denominationGrid}>
                          {denominations.map((denom) => (
                            <div key={denom.label} className={styles.denominationItem}>
                              <div className={styles.denominationLabel}>
                                {denom.label}
                                {denom.type === 'bill' && <span className={styles.billIcon}>💵</span>}
                                {denom.type === 'coin' && <span className={styles.coinIcon}>🪙</span>}
                              </div>
                              <input
                                type="number"
                                className={styles.denominationInput}
                                placeholder={denom.type === 'other' ? '0.00' : '0'}
                                value={countedCash[denom.label] || ''}
                                onChange={(e) => {
                                  const newCountedCash = {
                                    ...countedCash,
                                    [denom.label]: e.target.value
                                  };
                                  setCountedCash(newCountedCash);

                                  // Convertir a formato para el backend
                                  const denominacionesArray = denominations
                                    .map(d => {
                                      const cantidad = d.value > 0
                                        ? parseInt(newCountedCash[d.label]) || 0
                                        : 0;
                                      const total = d.value > 0
                                        ? cantidad * d.value
                                        : parseFloat(newCountedCash[d.label]) || 0;

                                      return {
                                        valor: d.value,
                                        cantidad: d.value > 0 ? cantidad : 1,
                                        total: total
                                      };
                                    })
                                    .filter(d => d.cantidad > 0 || d.total > 0);

                                  setDenominacionesCorte(denominacionesArray);
                                }}
                                min="0"
                                step={denom.type === 'other' ? '0.01' : '1'}
                              />
                              {denom.value > 0 && (
                                <div className={styles.denominationSubtotal}>
                                  = {formatCurrency((parseInt(countedCash[denom.label]) || 0) * denom.value)}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>

                        <div className={styles.countedTotalCard}>
                          <div className={styles.countedTotalTitle}>Total Contado</div>
                          <div className={styles.countedTotalAmount}>
                            {formatCurrency(countedTotal)}
                          </div>
                        </div>

                        <div className={styles.closeStepActions}>
                          <button
                            className={styles.nextButton}
                            onClick={() => handleCloseStep(3)}
                            disabled={!denominacionesCorte || denominacionesCorte.length === 0}
                          >
                            Continuar a Confirmación →
                          </button>
                        </div>
                      </div>
                    )}

                    {closeStep === 3 && (
                      // Paso 3: Confirmación
                      <div className={styles.closeStep}>
                        <div className={styles.closeStepHeader}>
                          <h3>Confirmar Corte de Caja</h3>
                          <button
                            className={styles.backButton}
                            onClick={() => handleCloseStep(2)}
                          >
                            ← Volver
                          </button>
                        </div>

                        <div className={`${styles.differenceCard} ${difference > 0 ? styles.positive : difference < 0 ? styles.negative : difference === 0 ? styles.exact : ''}`}>
                          <div className={styles.differenceIcon}>
                            {difference > 0 ? '📈' : difference < 0 ? '📉' : '✅'}
                          </div>
                          <div className={styles.differenceTitle}>
                            {difference > 0 ? 'Sobrante' : difference < 0 ? 'Faltante' : 'Cuadre Exacto'}
                          </div>
                          <div className={styles.differenceAmount}>
                            {difference > 0 ? '+' : ''}{formatCurrency(difference)}
                          </div>
                        </div>

                        <div className={styles.comparisonGrid}>
                          <div className={styles.comparisonCard}>
                            <div className={styles.comparisonLabel}>Esperado</div>
                            <div className={styles.comparisonValue}>
                              {formatCurrency(expectedCash)}
                            </div>
                          </div>
                          <div className={styles.comparisonCard}>
                            <div className={styles.comparisonLabel}>Contado</div>
                            <div className={styles.comparisonValue}>
                              {formatCurrency(countedTotal)}
                            </div>
                          </div>
                        </div>

                        <div className={styles.observationsSection}>
                          <TextArea
                            label="Observaciones (opcional)"
                            placeholder="Agrega notas sobre el corte, diferencias, etc."
                            value={observations}
                            onChange={(e) => setObservations(e.target.value)}
                            rows={3}
                          />
                        </div>

                        <div className={styles.closeStepActions}>
                          <button
                            className={styles.printButton}
                            onClick={handlePrint}
                          >
                            <Printer size={16} />
                            Imprimir
                          </button>
                          <button
                            className={styles.confirmButton}
                            onClick={handleCloseWizard}
                            disabled={loadingCaja}
                          >
                            <Check size={16} />
                            {loadingCaja ? 'Guardando...' : 'Guardar Corte'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Acciones - Solo visible en modo venta */}
        {!showCashPanel && (
          <div className={styles.actionsSection}>
            {/* Botón para colapsar/expandir desglose */}
            <button
              className={styles.collapseButton}
              onClick={() => setIsTotalsCollapsed(!isTotalsCollapsed)}
              type="button"
              title={isTotalsCollapsed ? 'Expandir desglose' : 'Colapsar desglose'}
              aria-label={isTotalsCollapsed ? 'Expandir desglose' : 'Colapsar desglose'}
            >
              {isTotalsCollapsed ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>

            <div className={styles.totalDisplay}>
              {!isTotalsCollapsed && (
                <>
                  <div className={styles.totalRow}>
                    <span className={styles.totalLabel}>Subtotal:</span>
                    <span className={styles.totalAmount}>{formatCurrency(totals.subtotal)}</span>
                  </div>

                  <div className={styles.totalRow}>
                    <span className={styles.totalLabel}>Impuestos:</span>
                    <span className={styles.totalAmount}>{formatCurrency(totals.iva)}</span>
                  </div>

                  <div className={styles.totalRow}>
                    <span className={styles.totalLabel}>Total:</span>
                    <span className={styles.totalAmount}>{formatCurrency(totals.total)}</span>
                  </div>

                  {canApplyDiscount && manualDiscount && manualDiscountAmount > 0 && (
                    <div className={styles.discountRow}>
                      <span className={styles.discountLabel}>
                        Descuento manual
                        {manualDiscount.type === 'percentage'
                          ? ` (${Number(manualDiscount.value).toFixed(2).replace(/\.?0+$/, '')}%)`
                          : ''}
                      </span>
                      <span className={styles.discountAmount}>
                        -{formatCurrency(manualDiscountAmount)}
                      </span>
                    </div>
                  )}

                  {pointsRedemption && (
                    <div className={styles.discountRow}>
                      <span className={styles.discountLabel}>Descuento por puntos:</span>
                      <span className={styles.discountAmount}>
                        -{formatCurrency(pointsRedemption.pointsToRedeem / 10)}
                      </span>
                    </div>
                  )}
                </>
              )}

              <div className={`${styles.totalRow} ${styles.finalTotal}`}>
                <span className={styles.totalLabel}>Total a pagar:</span>
                <span className={styles.totalAmount}>
                  {formatCurrency(totalDue)}
                </span>
              </div>
            </div>

            <div className={styles.actionsRow}>
              <button
                className={styles.primaryButton}
                onClick={handleFinalize}
                disabled={!canFinalize()}
                title="Enter para finalizar"
              >
                <Check size={18} />
                Finalizar Venta
              </button>

              <button
                className={`${styles.secondaryButton} ${styles.hiddenButton}`}
                onClick={handleSavePending}
                disabled={ticket.items.length === 0}
                title="Guardar Pendiente (F12)"
                style={{ display: 'none' }}
              >
                <Save size={16} />
                <span className={styles.shortcutHint}>F12</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal de Canje de Puntos */}
      <PointsRedemptionModal
        isOpen={showPointsModal}
        onClose={() => setShowPointsModal(false)}
        customer={ticket.customer}
        totalAmount={totals.total}
        onConfirmRedemption={handleConfirmPointsRedemption}
      />

      <DiscountModal
        isOpen={showDiscountModal && canApplyDiscount}
        onClose={() => setShowDiscountModal(false)}
        onSave={(discountData) => {
          setManualDiscount(discountData);
          setShowDiscountModal(false);
        }}
        currentDiscount={manualDiscount}
        subtotal={totals.subtotal}
        totalWithTaxes={totals.total}
      />

      {/* Componente de Alertas */}
      <Alert
        open={alertHook.alert.open}
        type={alertHook.alert.type}
        title={alertHook.alert.title}
        message={alertHook.alert.message}
        onClose={alertHook.closeAlert}
        autoCloseMs={alertHook.alert.autoCloseMs}
      />
    </div>
  );
};

export default CheckoutPanel;

/*
INTEGRACIÓN FUTURA CON BACKEND:
- Descomentar las importaciones de hooks reales (useCajas, useUser, useAlert)
- Reemplazar useMockCajas, useMockUserPOS, useMockAlert, useMockPrint con hooks reales
- Restaurar la lógica original de registrarIngreso y registrarRetiro
- Integrar con funciones reales de impresión (printCashClosureTicket)
*/