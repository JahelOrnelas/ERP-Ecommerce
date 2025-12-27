'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle,
  Check,
  Download,
  ImagePlus,
  Loader2,
  Printer,
  PrinterCheck,
  RefreshCw,
  Trash2
} from 'lucide-react';
import Button from '../../UI/Button/Button';
import TextInput from '../../UI/TextInput/TextInput';
import {
  buildSaleTicketBase64,
  prepareTicketDataForPrint
} from '../../POS/utils/helpers';
import styles from './PrintersSettings.module.css';

const STATUS_ENDPOINT = 'http://127.0.0.1:8765/status';
const PRINTERS_ENDPOINT = 'http://127.0.0.1:8765/printers';
const PRINTERS_AUTH_TOKEN = 'd36d6dcb-d7e4-429c-88d1-30c770594cc4';
const PRINT_ENDPOINT = 'http://127.0.0.1:8765/print';
const PRINT_AUTH_TOKEN = PRINTERS_AUTH_TOKEN;
const INSTALLER_PATH = '/eureka-devices/EurekaDevicesPrintService_Setup.zip';
const SELECTED_PRINTER_STORAGE_KEY = 'eureka-selected-printer';

const STATUS = {
  CHECKING: 'checking',
  AVAILABLE: 'available',
  UNAVAILABLE: 'unavailable',
  ERROR: 'error'
};

const resolvePrinterId = (printer) => printer?.device_id || printer?.name || '';

const PAPER_SIZE_LINE_WIDTH = {
  ThermalReceipt58: 32,
  ThermalReceipt80: 42
};

const PAPER_SIZE_OPTIONS = [
  {
    value: 'ThermalReceipt58',
    title: '58 mm',
    description: 'Ideal para impresoras térmicas de 2" (32 caracteres por línea)'
  },
  {
    value: 'ThermalReceipt80',
    title: '80 mm',
    description: 'Recomendado para rollos de 3" (42 caracteres por línea)'
  }
];

const TICKET_LOGO_MAX_SIZE_MB = 2;

const DEFAULT_TICKET_CONFIG = {
  paperSize: 'ThermalReceipt58',
  lineWidth: PAPER_SIZE_LINE_WIDTH.ThermalReceipt58,
  logoUrl: null,
  businessName: '',
  businessAddress: '',
  businessPhone: '',
  businessEmail: '',
  footerMessage: ''
};

const normalizeTicketConfiguration = (config) => {
  if (!config) {
    return { ...DEFAULT_TICKET_CONFIG };
  }

  const paperSize = PAPER_SIZE_LINE_WIDTH[config.paperSize]
    ? config.paperSize
    : DEFAULT_TICKET_CONFIG.paperSize;

  return {
    paperSize,
    lineWidth: PAPER_SIZE_LINE_WIDTH[paperSize],
    logoUrl: null,
    businessName: config.businessName || '',
    businessAddress: config.businessAddress || '',
    businessPhone: config.businessPhone || '',
    businessEmail: config.businessEmail || '',
    footerMessage: config.footerMessage || ''
  };
};

const MAX_LOGO_WIDTH_BY_PAPER = {
  ThermalReceipt58: 280,
  ThermalReceipt80: 400
};

const convertImageToEscPos = async (imageUrl, paperSize = 'ThermalReceipt58') => {
  if (!imageUrl || typeof window === 'undefined' || typeof document === 'undefined') {
    return null;
  }

  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';

    const loadPromise = new Promise((resolve, reject) => {
      img.onload = () => resolve(null);
      img.onerror = (event) => reject(event);
    });

    img.src = imageUrl;
    await loadPromise;

    const maxWidth = MAX_LOGO_WIDTH_BY_PAPER[paperSize] || MAX_LOGO_WIDTH_BY_PAPER.ThermalReceipt58;
    let targetWidth = Math.min(maxWidth, img.width || maxWidth);
    targetWidth = Math.max(8, Math.floor(targetWidth));
    const remainder = targetWidth % 8;
    if (remainder !== 0) {
      targetWidth -= remainder;
    }
    if (targetWidth <= 0) {
      targetWidth = 8;
    }

    const ratio = img.height && img.width ? img.height / img.width : 1;
    let targetHeight = Math.max(1, Math.round(targetWidth * ratio));
    const maxHeight = Math.round((paperSize === 'ThermalReceipt80' ? 400 : 320));
    if (targetHeight > maxHeight) {
      targetHeight = maxHeight;
      targetWidth = Math.max(8, Math.floor(targetHeight / ratio));
      const widthRemainder = targetWidth % 8;
      if (widthRemainder !== 0) {
        targetWidth -= widthRemainder;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      throw new Error('No se pudo inicializar el contexto de canvas para el logo.');
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const imageData = ctx.getImageData(0, 0, targetWidth, targetHeight).data;
    const bytesPerRow = targetWidth / 8;

    const commands = [
      '\x1D',
      '\x76',
      '\x30',
      '\x00',
      String.fromCharCode(bytesPerRow & 0xff),
      String.fromCharCode((bytesPerRow >> 8) & 0xff),
      String.fromCharCode(targetHeight & 0xff),
      String.fromCharCode((targetHeight >> 8) & 0xff)
    ];

    for (let y = 0; y < targetHeight; y++) {
      for (let xByte = 0; xByte < bytesPerRow; xByte++) {
        let byte = 0;

        for (let bit = 0; bit < 8; bit++) {
          const x = xByte * 8 + bit;
          const pixelIndex = (y * targetWidth + x) * 4;
          const r = imageData[pixelIndex];
          const g = imageData[pixelIndex + 1];
          const b = imageData[pixelIndex + 2];
          const gray = 0.299 * r + 0.587 * g + 0.114 * b;
          const isBlack = gray < 185;

          if (isBlack) {
            byte |= 1 << (7 - bit);
          }
        }

        commands.push(String.fromCharCode(byte));
      }
    }

    return commands.join('');
  } catch (error) {
    console.warn('No se pudo convertir el logo a comandos ESC/POS:', error);
    return null;
  }
};

const buildDemoTicketBase64 = async (config, printerName) => {
  const paperSize = config?.paperSize || 'ThermalReceipt58';
  const lineWidth = config?.lineWidth || PAPER_SIZE_LINE_WIDTH[paperSize];

  const sampleItems = [
    {
      name: 'Café americano',
      quantity: 2,
      unitPrice: 35,
      subtotal: 70,
      hasTax: true,
      ivaRate: 0.16
    },
    {
      name: 'Pan dulce artesanal',
      quantity: 3,
      unitPrice: 18,
      subtotal: 54,
      hasTax: true,
      ivaRate: 0.16
    },
    {
      name: 'Vaso reutilizable',
      quantity: 1,
      unitPrice: 120,
      subtotal: 120,
      hasTax: true,
      ivaRate: 0.16
    }
  ];

  const subtotal = sampleItems.reduce((acc, item) => acc + item.subtotal, 0);
  const iva = Number((subtotal * 0.16).toFixed(2));
  const total = Number((subtotal + iva).toFixed(2));

  const branchInfo =
    config?.businessAddress || config?.businessPhone
      ? {
        name: config?.businessName || 'Sucursal Principal',
        address: config?.businessAddress || null,
        phone: config?.businessPhone || null,
        ticketFooter: config?.footerMessage || null
      }
      : null;

  const tenantInfo = {
    name: config?.businessName || 'Mi Negocio'
  };

  const ventaCreada = {
    id: 'TICKET-PRUEBA',
    tenant: tenantInfo,
    branch: branchInfo,
    codigo: 'PR-001'
  };

  const currentTicket = {
    items: sampleItems,
    customer: {
      name: 'Cliente de prueba',
      email: 'cliente@correo.com'
    },
    operationType: 'sale'
  };

  const totals = {
    subtotal,
    iva,
    total
  };

  const paymentData = {
    method: 'cash',
    receivedAmount: total,
    change: 0
  };

  const ticketData = prepareTicketDataForPrint(
    ventaCreada,
    currentTicket,
    totals,
    paymentData,
    null,
    { displayName: 'Cajero Demo' },
    branchInfo,
    tenantInfo,
    {
      ...config,
      businessName: config?.businessName || tenantInfo.name,
      footerMessage:
        config?.footerMessage ||
        'Este ticket es una simulación generada para validar la impresión.'
    }
  );

  if (printerName) {
    ticketData.business = {
      ...ticketData.business,
      name: ticketData.business?.name || printerName
    };
  }

  const logoCommands = null;

  return buildSaleTicketBase64(ticketData, {
    paperSize,
    lineWidth,
    logo: logoCommands || undefined
  });
};

const PrintersSettings = () => {
  const [agentState, setAgentState] = useState({
    status: STATUS.CHECKING,
    details: null,
    error: null
  });
  const [printers, setPrinters] = useState([]);
  const [printersLoading, setPrintersLoading] = useState(false);
  const [printersError, setPrintersError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [selectedPrinterId, setSelectedPrinterId] = useState(null);
  const [testPrintState, setTestPrintState] = useState({
    status: 'idle',
    message: null
  });
  const [ticketConfig, setTicketConfig] = useState(DEFAULT_TICKET_CONFIG);
  const [ticketConfigLoading, setTicketConfigLoading] = useState(false);
  const [ticketConfigSaving, setTicketConfigSaving] = useState(false);
  const [ticketConfigError, setTicketConfigError] = useState(null);
  const [ticketConfigSuccess, setTicketConfigSuccess] = useState(null);
  const [ticketLogoUploading, setTicketLogoUploading] = useState(false);

  const statusControllerRef = useRef(null);
  const printersControllerRef = useRef(null);
  const isMountedRef = useRef(true);
  const storedPrinterRef = useRef(null);
  const testPrintTimeoutRef = useRef(null);
  const ticketFeedbackTimeoutRef = useRef(null);
  const ticketLogoInputRef = useRef(null);

  const clearTicketFeedback = useCallback(() => {
    if (ticketFeedbackTimeoutRef.current) {
      clearTimeout(ticketFeedbackTimeoutRef.current);
      ticketFeedbackTimeoutRef.current = null;
    }
    setTicketConfigSuccess(null);
  }, []);

  const resetTicketMessages = useCallback(() => {
    clearTicketFeedback();
    setTicketConfigError(null);
  }, [clearTicketFeedback]);

  const scheduleTicketSuccessMessage = useCallback(
    (message) => {
      if (!isMountedRef.current) {
        return;
      }

      clearTicketFeedback();
      setTicketConfigSuccess(message);

      ticketFeedbackTimeoutRef.current = setTimeout(() => {
        if (!isMountedRef.current) {
          return;
        }

        setTicketConfigSuccess(null);
        ticketFeedbackTimeoutRef.current = null;
      }, 4000);
    },
    [clearTicketFeedback]
  );

  const loadTicketConfiguration = useCallback(async () => {
    setTicketConfigLoading(true);
    resetTicketMessages();

    try {
      const response = await fetch('/api/settings/ticket', {
        method: 'GET',
        headers: {
          'Cache-Control': 'no-cache'
        }
      });

      if (!response.ok) {
        throw new Error('No se pudo obtener la configuración de ticket.');
      }

      const data = await response.json();
      const normalized = normalizeTicketConfiguration(data?.configuration);

      if (isMountedRef.current) {
        setTicketConfig(normalized);
      }
    } catch (error) {
      console.error('Error al cargar configuración de ticket:', error);
      if (isMountedRef.current) {
        setTicketConfigError(error?.message || 'Error al cargar la configuración de ticket.');
      }
    } finally {
      if (isMountedRef.current) {
        setTicketConfigLoading(false);
      }
    }
  }, [resetTicketMessages]);

  const handleTicketFieldChange = useCallback(
    (field, value) => {
      resetTicketMessages();
      setTicketConfig((prev) => ({
        ...prev,
        [field]: value
      }));
    },
    [resetTicketMessages]
  );

  const handlePaperSizeChange = useCallback(
    (size) => {
      if (!PAPER_SIZE_LINE_WIDTH[size]) {
        return;
      }

      resetTicketMessages();
      setTicketConfig((prev) => ({
        ...prev,
        paperSize: size,
        lineWidth: PAPER_SIZE_LINE_WIDTH[size]
      }));
    },
    [resetTicketMessages]
  );

  const sanitizeTicketField = useCallback((value) => {
    if (typeof value !== 'string') {
      return null;
    }

    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }, []);

  const handleSaveTicketConfiguration = useCallback(async () => {
    resetTicketMessages();
    setTicketConfigSaving(true);

    const payload = {
      paperSize: ticketConfig.paperSize,
      logoUrl: ticketConfig.logoUrl || null,
      businessName: sanitizeTicketField(ticketConfig.businessName),
      businessAddress: sanitizeTicketField(ticketConfig.businessAddress),
      businessPhone: sanitizeTicketField(ticketConfig.businessPhone),
      businessEmail: sanitizeTicketField(ticketConfig.businessEmail),
      footerMessage: sanitizeTicketField(ticketConfig.footerMessage)
    };

    try {
      const response = await fetch('/api/settings/ticket', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errorBody = await response.json().catch(() => null);
        throw new Error(errorBody?.error || 'No se pudo guardar la configuración del ticket.');
      }

      const data = await response.json();
      const normalized = normalizeTicketConfiguration(data?.configuration);

      if (isMountedRef.current) {
        setTicketConfig(normalized);
        scheduleTicketSuccessMessage('Configuración de ticket guardada correctamente.');
      }
    } catch (error) {
      console.error('Error al guardar la configuración de ticket:', error);
      if (isMountedRef.current) {
        setTicketConfigError(error?.message || 'Error al guardar la configuración de ticket.');
      }
    } finally {
      if (isMountedRef.current) {
        setTicketConfigSaving(false);
      }
    }
  }, [resetTicketMessages, ticketConfig, sanitizeTicketField, scheduleTicketSuccessMessage]);

  const handleTicketLogoUpload = useCallback(
    async (file) => {
      if (!file) {
        return;
      }

      resetTicketMessages();
      setTicketLogoUploading(true);

      try {
        const formData = new FormData();
        formData.append('file', file);

        const response = await fetch('/api/settings/ticket/upload-logo', {
          method: 'POST',
          body: formData
        });

        if (!response.ok) {
          const errorBody = await response.json().catch(() => null);
          throw new Error(errorBody?.error || 'No se pudo subir el logo.');
        }

        const data = await response.json();

        if (isMountedRef.current) {
          setTicketConfig((prev) => ({
            ...prev,
            logoUrl: data?.url || prev.logoUrl
          }));
          scheduleTicketSuccessMessage('Logo actualizado correctamente.');
        }
      } catch (error) {
        console.error('Error al subir el logo de ticket:', error);
        if (isMountedRef.current) {
          setTicketConfigError(error?.message || 'Error al subir el logo.');
        }
      } finally {
        if (isMountedRef.current) {
          setTicketLogoUploading(false);
        }

        if (ticketLogoInputRef.current) {
          ticketLogoInputRef.current.value = '';
        }
      }
    },
    [resetTicketMessages, scheduleTicketSuccessMessage]
  );

  const handleTicketLogoInputChange = useCallback(
    (event) => {
      const file = event?.target?.files?.[0];
      if (file) {
        handleTicketLogoUpload(file);
      }
    },
    [handleTicketLogoUpload]
  );

  const handleTicketLogoRemove = useCallback(() => {
    resetTicketMessages();
    setTicketConfig((prev) => ({
      ...prev,
      logoUrl: null
    }));
  }, [resetTicketMessages]);

  const handleTicketFormSubmit = useCallback(
    (event) => {
      event.preventDefault();
      handleSaveTicketConfiguration();
    },
    [handleSaveTicketConfiguration]
  );

  const handleReloadTicketConfiguration = useCallback(() => {
    loadTicketConfiguration();
  }, [loadTicketConfiguration]);

  useEffect(() => {
    isMountedRef.current = true;

    return () => {
      isMountedRef.current = false;
      if (statusControllerRef.current) {
        statusControllerRef.current.abort();
      }
      if (printersControllerRef.current) {
        printersControllerRef.current.abort();
      }
      if (testPrintTimeoutRef.current) {
        clearTimeout(testPrintTimeoutRef.current);
        testPrintTimeoutRef.current = null;
      }
      if (ticketFeedbackTimeoutRef.current) {
        clearTimeout(ticketFeedbackTimeoutRef.current);
        ticketFeedbackTimeoutRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    try {
      const storedRaw = window.localStorage.getItem(SELECTED_PRINTER_STORAGE_KEY);
      if (storedRaw) {
        const stored = JSON.parse(storedRaw);
        if (stored?.id) {
          storedPrinterRef.current = stored;
          setSelectedPrinterId(stored.id);
        }
      }
    } catch (error) {
      console.warn('No se pudo leer la impresora seleccionada previamente:', error);
    }
  }, []);

  const handleSelectPrinter = useCallback((printer) => {
    if (!printer) {
      return;
    }

    const printerId = resolvePrinterId(printer);
    setSelectedPrinterId(printerId || null);

    if (typeof window !== 'undefined') {
      const payload = {
        id: printerId,
        name: printer.name,
        device_id: printer.device_id || null,
        driver: printer.driver || null
      };
      window.localStorage.setItem(SELECTED_PRINTER_STORAGE_KEY, JSON.stringify(payload));
      storedPrinterRef.current = payload;
    }
  }, []);

  const handlePrinterKeyDown = useCallback(
    (event, printer) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        handleSelectPrinter(printer);
      }
    },
    [handleSelectPrinter]
  );

  const checkAgentStatus = useCallback(async () => {
    if (statusControllerRef.current) {
      statusControllerRef.current.abort();
    }

    const controller = new AbortController();
    statusControllerRef.current = controller;
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    if (isMountedRef.current) {
      setAgentState({
        status: STATUS.CHECKING,
        details: null,
        error: null
      });
      setPrinters([]);
      setPrintersError(null);
    }

    try {
      const response = await fetch(STATUS_ENDPOINT, {
        method: 'GET',
        signal: controller.signal
      });

      if (!response.ok) {
        const responseError = new Error(`Solicitud fallida con código ${response.status}`);
        responseError.isResponseError = true;
        throw responseError;
      }

      const data = await response.json();

      if (!isMountedRef.current) {
        return;
      }

      setAgentState({
        status: STATUS.AVAILABLE,
        details: data,
        error: null
      });
    } catch (error) {
      if (!isMountedRef.current || error.name === 'AbortError') {
        return;
      }

      const nextStatus = error?.isResponseError ? STATUS.ERROR : STATUS.UNAVAILABLE;

      setAgentState({
        status: nextStatus,
        details: null,
        error: error?.message || 'No se pudo contactar el servicio local.'
      });
    } finally {
      clearTimeout(timeoutId);
      if (statusControllerRef.current === controller) {
        statusControllerRef.current = null;
      }
    }
  }, []);

  const loadPrinters = useCallback(async () => {
    if (agentState.status !== STATUS.AVAILABLE) {
      return;
    }

    if (printersControllerRef.current) {
      printersControllerRef.current.abort();
    }

    const controller = new AbortController();
    printersControllerRef.current = controller;
    const timeoutId = setTimeout(() => controller.abort(), 6000);

    if (isMountedRef.current) {
      setPrintersLoading(true);
      setPrintersError(null);
    }

    try {
      const response = await fetch(PRINTERS_ENDPOINT, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${PRINTERS_AUTH_TOKEN}`
        },
        signal: controller.signal
      });

      if (!response.ok) {
        const responseError = new Error(`Solicitud fallida con código ${response.status}`);
        responseError.isResponseError = true;
        throw responseError;
      }

      const data = await response.json();

      if (!isMountedRef.current) {
        return;
      }

      const printersList = Array.isArray(data.printers) ? data.printers : [];
      setPrinters(printersList);
      setLastUpdated(new Date());
    } catch (error) {
      if (!isMountedRef.current || error.name === 'AbortError') {
        return;
      }

      setPrintersError(error?.message || 'No se pudieron obtener las impresoras.');
    } finally {
      clearTimeout(timeoutId);
      if (isMountedRef.current) {
        setPrintersLoading(false);
      }
      if (printersControllerRef.current === controller) {
        printersControllerRef.current = null;
      }
    }
  }, [agentState.status]);

  useEffect(() => {
    if (printers.length === 0) {
      return;
    }

    const hasSelected = selectedPrinterId
      ? printers.some((printer) => resolvePrinterId(printer) === selectedPrinterId)
      : false;

    if (hasSelected) {
      return;
    }

    const stored = storedPrinterRef.current;
    if (stored && printers.some((printer) => resolvePrinterId(printer) === stored.id)) {
      setSelectedPrinterId(stored.id);
      return;
    }

    const preferredPrinter =
      printers.find((printer) => Boolean(printer.is_default)) || printers[0];

    if (preferredPrinter) {
      handleSelectPrinter(preferredPrinter);
    }
  }, [printers, selectedPrinterId, handleSelectPrinter]);

  useEffect(() => {
    checkAgentStatus();
  }, [checkAgentStatus]);

  useEffect(() => {
    loadTicketConfiguration();
  }, [loadTicketConfiguration]);

  useEffect(() => {
    if (agentState.status === STATUS.AVAILABLE) {
      loadPrinters();
    } else {
      setPrinters([]);
      setLastUpdated(null);
    }
  }, [agentState.status, loadPrinters]);

  const handleRefresh = useCallback(() => {
    checkAgentStatus();
  }, [checkAgentStatus]);

  const handleRetryPrinters = useCallback(() => {
    loadPrinters();
  }, [loadPrinters]);

  const isChecking = agentState.status === STATUS.CHECKING;
  const isRefreshDisabled = isChecking || printersLoading;
  const isTestPrinting = testPrintState.status === 'loading';
  const isPrintAgentAvailable = agentState.status === STATUS.AVAILABLE;
  const selectedPrinter = printers.find(
    (printer) => resolvePrinterId(printer) === selectedPrinterId
  );

  const handleTestPrint = useCallback(async () => {
    if (!isPrintAgentAvailable) {
      setTestPrintState({
        status: 'error',
        message: 'El servicio de impresión no está disponible en este momento.'
      });
      return;
    }

    if (!selectedPrinter) {
      setTestPrintState({
        status: 'error',
        message: 'Selecciona una impresora para enviar la impresión de prueba.'
      });
      return;
    }

    if (testPrintTimeoutRef.current) {
      clearTimeout(testPrintTimeoutRef.current);
      testPrintTimeoutRef.current = null;
    }

    if (isMountedRef.current) {
      setTestPrintState({
        status: 'loading',
        message: 'Enviando impresión de prueba...'
      });
    }

    const printerId = resolvePrinterId(selectedPrinter);
    const printerName = selectedPrinter?.name || printerId || 'Impresora';

    let payload;
    try {
      const ticketBase64 = await buildDemoTicketBase64(ticketConfig, printerName);
      payload = {
        printer_name: printerId,
        content_type: 'raw',
        data: ticketBase64,
        copies: 1,
        paper_size: ticketConfig?.paperSize || 'ThermalReceipt58',
        orientation: 'portrait'
      };
    } catch (error) {
      console.error('Error al preparar la impresión de prueba:', error);
      if (isMountedRef.current) {
        setTestPrintState({
          status: 'error',
          message: error?.message || 'No se pudo generar el ticket de prueba.'
        });
      }
      return;
    }

    try {
      const response = await fetch(PRINT_ENDPOINT, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${PRINT_AUTH_TOKEN}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        let message = `El servicio de impresión devolvió el estado ${response.status}.`;
        try {
          const errorData = await response.json();
          if (errorData?.error) {
            message = errorData.error;
          }
        } catch {
          // Ignorar errores al parsear la respuesta
        }
        throw new Error(message);
      }

      if (isMountedRef.current) {
        const successMessage = `Impresión de prueba enviada a "${printerName}".`;
        setTestPrintState({
          status: 'success',
          message: successMessage
        });

        testPrintTimeoutRef.current = setTimeout(() => {
          if (!isMountedRef.current) {
            return;
          }
          setTestPrintState((current) =>
            current.status === 'success'
              ? { status: 'idle', message: null }
              : current
          );
          testPrintTimeoutRef.current = null;
        }, 4000);
      }
    } catch (error) {
      console.error('Error al enviar la impresión de prueba:', error);
      if (isMountedRef.current) {
        setTestPrintState({
          status: 'error',
          message: error?.message || 'No se pudo contactar el servicio de impresión.'
        });
      }
    }
  }, [selectedPrinter, isPrintAgentAvailable, ticketConfig]);

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div>
          <h1>Impresoras</h1>
          <p>
            Configura y gestiona las impresoras detectadas por el agente local EurekaSigma.
          </p>
        </div>

        <button
          type="button"
          className={styles.refreshButton}
          onClick={handleRefresh}
          disabled={isRefreshDisabled}
        >
          {isChecking ? (
            <Loader2 size={16} className={styles.spinner} />
          ) : (
            <RefreshCw size={16} />
          )}
          <span>{isChecking ? 'Verificando...' : 'Reintentar detección'}</span>
        </button>
      </div>

      <div className={styles.statusSection}>
        {agentState.status === STATUS.CHECKING && (
          <div className={styles.statusCard}>
            <Loader2 size={20} className={`${styles.spinner} ${styles.statusIcon}`} />
            <div>
              <h3>Buscando el servicio local...</h3>
              <p>Estamos comprobando si el administrador de dispositivos EurekaSigma está activo.</p>
            </div>
          </div>
        )}

        {agentState.status === STATUS.AVAILABLE && (
          <div className={`${styles.statusCard} ${styles.statusCardSuccess}`}>
            <CheckCircle size={20} className={styles.statusIcon} />
            <div>
              <h3>Servicio de impresión activo</h3>
              <p>{agentState.details?.message || 'EurekaSigma está listo para gestionar tus impresoras.'}</p>
              <div className={styles.statusMeta}>
                <span>Versión: {agentState.details?.version || 'Desconocida'}</span>
                {lastUpdated && (
                  <span>
                    Actualizado: {new Intl.DateTimeFormat('es-MX', {
                      dateStyle: 'short',
                      timeStyle: 'short'
                    }).format(lastUpdated)}
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        {agentState.status === STATUS.UNAVAILABLE && (
          <div className={`${styles.statusCard} ${styles.statusCardWarning}`}>
            <AlertTriangle size={20} className={styles.statusIcon} />
            <div>
              <h3>Instala el administrador de dispositivos</h3>
              <p>
                Para administrar e imprimir necesitas instalar nuestro administrador de dispositivos EurekaSigma.
              </p>
              <div className={styles.actions}>
                <a
                  className={styles.downloadButton}
                  href={INSTALLER_PATH}
                  download
                >
                  <Download size={16} />
                  <span>Descargar instalador</span>
                </a>
                <button
                  type="button"
                  className={styles.retryButton}
                  onClick={handleRefresh}
                >
                  <RefreshCw size={16} />
                  <span>Reintentar</span>
                </button>
              </div>
              {agentState.error && (
                <p className={styles.helperText}>
                  Detalle: {agentState.error}
                </p>
              )}
            </div>
          </div>
        )}

        {agentState.status === STATUS.ERROR && (
          <div className={`${styles.statusCard} ${styles.statusCardWarning}`}>
            <AlertTriangle size={20} className={styles.statusIcon} />
            <div>
              <h3>Ocurrió un problema al verificar el servicio</h3>
              <p>{agentState.error || 'Intenta nuevamente más tarde.'}</p>
              <button
                type="button"
                className={styles.retryButton}
                onClick={handleRefresh}
              >
                <RefreshCw size={16} />
                <span>Reintentar</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {agentState.status === STATUS.AVAILABLE && (
        <div className={styles.printersSection}>
          <div className={styles.sectionHeader}>
            <h2>Dispositivos detectados</h2>
            <div className={styles.sectionActions}>
              <Button
                variant="primary"
                size="medium"
                onClick={handleTestPrint}
                disabled={
                  !isPrintAgentAvailable || !selectedPrinterId || isTestPrinting
                }
                icon={
                  isTestPrinting ? (
                    <Loader2 size={16} className={styles.spinner} />
                  ) : (
                    <PrinterCheck size={16} />
                  )
                }
              >
                {isTestPrinting ? 'Imprimiendo...' : 'Impresión de prueba'}
              </Button>
              <Button
                variant="secondary"
                size="medium"
                onClick={handleRetryPrinters}
                disabled={printersLoading}
                icon={
                  printersLoading ? (
                    <Loader2 size={16} className={styles.spinner} />
                  ) : (
                    <RefreshCw size={16} />
                  )
                }
              >
                {printersLoading ? 'Actualizando...' : 'Actualizar lista'}
              </Button>
            </div>
          </div>

          {testPrintState.status !== 'idle' && testPrintState.message && (
            <div
              className={`${styles.testPrintStatus} ${testPrintState.status === 'success'
                ? styles.testPrintStatusSuccess
                : ''
                } ${testPrintState.status === 'error'
                  ? styles.testPrintStatusError
                  : ''
                }`}
            >
              {testPrintState.status === 'loading' && (
                <Loader2 size={16} className={styles.spinner} />
              )}
              {testPrintState.status === 'success' && <CheckCircle size={16} />}
              {testPrintState.status === 'error' && <AlertTriangle size={16} />}
              <span>{testPrintState.message}</span>
            </div>
          )}

          {printersError && (
            <div className={styles.errorBox}>
              <AlertTriangle size={16} />
              <span>{printersError}</span>
            </div>
          )}

          {!printersLoading && !printersError && printers.length === 0 && (
            <div className={styles.emptyState}>
              <Printer size={48} />
              <h3>No se encontraron impresoras</h3>
              <p>
                Verifica que tus impresoras estén conectadas y encendidas. Luego vuelve a intentarlo.
              </p>
            </div>
          )}

          {printersLoading && (
            <div className={styles.loadingState}>
              <Loader2 size={24} className={styles.spinner} />
              <span>Cargando impresoras...</span>
            </div>
          )}

          {!printersLoading && printers.length > 0 && (
            <div className={styles.printersGrid}>
              {printers.map((printer) => {
                const printerId = resolvePrinterId(printer);
                const isSelected = printerId === selectedPrinterId;

                return (
                  <div
                    key={printerId || printer.name}
                    className={`${styles.printerCard} ${isSelected ? styles.printerCardSelected : ''
                      }`}
                    role="button"
                    tabIndex={0}
                    onClick={() => handleSelectPrinter(printer)}
                    onKeyDown={(event) => handlePrinterKeyDown(event, printer)}
                    aria-pressed={isSelected}
                  >
                    <div className={styles.printerHeader}>
                      <div className={styles.printerTitle}>
                        <Printer size={18} />
                        <span>{printer.name}</span>
                      </div>
                      <div className={styles.printerBadges}>
                        {printer.is_default && (
                          <span className={styles.defaultBadge}>Predeterminada</span>
                        )}
                        {isSelected && (
                          <span className={styles.selectedIndicator}>
                            <Check size={14} />
                            Seleccionada
                          </span>
                        )}
                      </div>
                    </div>

                    <dl className={styles.printerDetails}>
                      <div>
                        <dt>Estado</dt>
                        <dd>{printer.status || 'Desconocido'}</dd>
                      </div>
                      <div>
                        <dt>Puerto</dt>
                        <dd>{printer.port || 'N/A'}</dd>
                      </div>
                      <div>
                        <dt>Controlador</dt>
                        <dd>{printer.driver || 'N/A'}</dd>
                      </div>
                      {printer.location && (
                        <div>
                          <dt>Ubicación</dt>
                          <dd>{printer.location}</dd>
                        </div>
                      )}
                      {printer.comment && (
                        <div>
                          <dt>Descripción</dt>
                          <dd>{printer.comment}</dd>
                        </div>
                      )}
                      {printer.device_id && (
                        <div>
                          <dt>ID del dispositivo</dt>
                          <dd>{printer.device_id}</dd>
                        </div>
                      )}
                    </dl>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <div className={styles.ticketSection}>
        <div className={styles.sectionHeader}>
          <div>
            <h2>Configuración del ticket</h2>
            <p className={styles.ticketSubtitle}>
              Ajusta el tamaño del papel y los datos que se imprimen en cada ticket.
            </p>
          </div>
          <div className={styles.sectionActions}>
            <Button
              variant="secondary"
              size="medium"
              onClick={handleReloadTicketConfiguration}
              disabled={ticketConfigLoading || ticketConfigSaving}
              icon={
                ticketConfigLoading ? (
                  <Loader2 size={16} className={styles.spinner} />
                ) : (
                  <RefreshCw size={16} />
                )
              }
            >
              {ticketConfigLoading ? 'Cargando...' : 'Recargar'}
            </Button>
            <Button
              variant="primary"
              size="medium"
              type="button"
              onClick={handleSaveTicketConfiguration}
              disabled={ticketConfigLoading || ticketConfigSaving}
              icon={
                ticketConfigSaving ? (
                  <Loader2 size={16} className={styles.spinner} />
                ) : (
                  <CheckCircle size={16} />
                )
              }
            >
              {ticketConfigSaving ? 'Guardando...' : 'Guardar cambios'}
            </Button>
          </div>
        </div>

        {ticketConfigError && (
          <div className={`${styles.ticketStatus} ${styles.ticketStatusError}`}>
            <AlertTriangle size={16} />
            <span>{ticketConfigError}</span>
          </div>
        )}

        {ticketConfigSuccess && (
          <div className={`${styles.ticketStatus} ${styles.ticketStatusSuccess}`}>
            <CheckCircle size={16} />
            <span>{ticketConfigSuccess}</span>
          </div>
        )}

        <form className={styles.ticketForm} onSubmit={handleTicketFormSubmit}>
          <section className={styles.ticketBlock}>
            <header className={styles.ticketBlockHeader}>
              <h3>Formato de papel</h3>
              <p>
                Selecciona el ancho del rollo que utilizas. Calcularemos automáticamente el ancho máximo del texto.
              </p>
            </header>

            <div className={styles.ticketPaperOptions}>
              {PAPER_SIZE_OPTIONS.map((option) => (
                <label
                  key={option.value}
                  className={`${styles.ticketPaperOption} ${ticketConfig.paperSize === option.value ? styles.ticketPaperOptionActive : ''
                    }`}
                >
                  <input
                    type="radio"
                    name="paperSize"
                    value={option.value}
                    checked={ticketConfig.paperSize === option.value}
                    onChange={() => handlePaperSizeChange(option.value)}
                    disabled={ticketConfigLoading}
                  />
                  <div>
                    <span className={styles.ticketPaperTitle}>{option.title}</span>
                    <span className={styles.ticketPaperDescription}>{option.description}</span>
                  </div>
                </label>
              ))}
            </div>

            <div className={styles.ticketLineWidth}>
              <span>Ancho estimado por línea</span>
              <strong>{ticketConfig.lineWidth} caracteres</strong>
            </div>
          </section>

          <section className={styles.ticketBlock}>
            <header className={styles.ticketBlockHeader}>
              <h3>Datos del negocio</h3>
              <p>Estos datos se imprimirán en el encabezado del ticket.</p>
            </header>

            <div className={styles.ticketFieldsGrid}>
              <div className={styles.ticketField}>
                <TextInput
                  label="Nombre o razón social"
                  value={ticketConfig.businessName}
                  onChange={(value) => handleTicketFieldChange('businessName', value)}
                  placeholder="Ej. Eureka Supermercado"
                  disabled={ticketConfigLoading}
                />
              </div>

              <div className={styles.ticketField}>
                <TextInput
                  label="Teléfono"
                  value={ticketConfig.businessPhone}
                  onChange={(value) => handleTicketFieldChange('businessPhone', value)}
                  placeholder="Ej. 55 1234 5678"
                  disabled={ticketConfigLoading}
                />
              </div>

              <div className={styles.ticketField}>
                <TextInput
                  label="Correo electrónico"
                  value={ticketConfig.businessEmail}
                  onChange={(value) => handleTicketFieldChange('businessEmail', value)}
                  placeholder="Ej. contacto@mi-negocio.mx"
                  disabled={ticketConfigLoading}
                  type="email"
                />
              </div>
            </div>

            <div className={styles.ticketFieldFull}>
              <TextInput
                label="Domicilio o sucursal"
                value={ticketConfig.businessAddress}
                onChange={(value) => handleTicketFieldChange('businessAddress', value)}
                placeholder="Calle 123, Colonia Centro, Ciudad, Estado"
                disabled={ticketConfigLoading}
                multiline
                rows={3}
              />
            </div>

            <div className={styles.ticketFieldFull}>
              <TextInput
                label="Mensaje de pie de ticket"
                value={ticketConfig.footerMessage}
                onChange={(value) => handleTicketFieldChange('footerMessage', value)}
                placeholder="¡Gracias por tu compra! Vuelve pronto."
                disabled={ticketConfigLoading}
                multiline
                rows={3}
              />
            </div>
          </section>

          {/*
          <section className={styles.ticketBlock}>
            <header className={styles.ticketBlockHeader}>
              <h3>Logo impreso</h3>
              <p>El logo se imprimirá centrado al inicio del ticket. Se recomienda fondo transparente.</p>
            </header>

            <div className={styles.ticketLogoRow}>
              <div className={styles.ticketLogoPreview}>
                {ticketConfig.logoUrl ? (
                  <img src={ticketConfig.logoUrl} alt="Logo del ticket" />
                ) : (
                  <div className={styles.ticketLogoPlaceholder}>
                    <ImagePlus size={24} />
                    <span>No hay logo</span>
                  </div>
                )}
              </div>

              <div className={styles.ticketLogoActions}>
                <p className={styles.ticketHelper}>
                  Carga de logo deshabilitada temporalmente.
                </p>
              </div>
            </div>
          </section>
          */}

          <button type="submit" className={styles.ticketHiddenSubmit} aria-hidden="true" tabIndex={-1}>
            Guardar configuración
          </button>
        </form>
      </div>
    </div>
  );
};

export default PrintersSettings;

