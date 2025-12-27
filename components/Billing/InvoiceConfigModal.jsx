'use client';

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { X, AlertCircle, User, XCircle, Calendar, FileText, CheckCircle, Loader2, Download } from 'lucide-react';
import styles from './InvoiceConfigModal.module.css';
import SingleSelectSearch from '../UI/SingleSelectSearch/SingleSelectSearch';
import ConfirmDialog from '../UI/ConfirmDialog/ConfirmDialog';
import usoCFDIData from '../../lib/billing/json/c_UsoCFDI.json';

const InvoiceConfigModal = ({ isOpen, onClose, onSuccess, sale, mode = 'single', sales = null, period = null }) => {
  // Modo del modal: 'config' | 'progress'
  const [modalMode, setModalMode] = useState('config');
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [selectedCustomerId, setSelectedCustomerId] = useState(null);
  const [customerOptions, setCustomerOptions] = useState([]);
  const [isSearchingCustomers, setIsSearchingCustomers] = useState(false);
  const [usoCFDI, setUsoCFDI] = useState('');
  const [fechaEmision, setFechaEmision] = useState('hoy');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [progressStatus, setProgressStatus] = useState('idle'); // 'idle' | 'validating' | 'stamping' | 'success' | 'error'
  const [progressError, setProgressError] = useState(null);
  const [stampedInvoice, setStampedInvoice] = useState(null);
  const [loadingPDF, setLoadingPDF] = useState(false);
  const [loadingXML, setLoadingXML] = useState(false);
  const [customerError, setCustomerError] = useState(null);
  const [showCustomerSearch, setShowCustomerSearch] = useState(false);
  const [availableSeries, setAvailableSeries] = useState([]);
  const [selectedSerieId, setSelectedSerieId] = useState('');
  const initializedRef = useRef(false);
  const saleIdRef = useRef(null);
  const customerFromSaleRef = useRef(null);
  const searchTimeoutRef = useRef(null);
  const errorMessageRef = useRef(null);
  const modalBodyRef = useRef(null);

  // Determinar si estamos en modo global
  const isGlobalMode = mode === 'global' && sales && Array.isArray(sales) && sales.length > 1;

  // Cargar datos del cliente de la venta al abrir el modal
  useEffect(() => {
    if (!isOpen) {
      // Reset cuando se cierra el modal
      initializedRef.current = false;
      saleIdRef.current = null;
      customerFromSaleRef.current = null;
      setShowCustomerSearch(false);
      setCustomerOptions([]);
      setSelectedCustomerId(null);
      setModalMode('config');
      setProgressStatus('idle');
      setProgressError(null);
      setStampedInvoice(null);
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
      return;
    }

    // Modo global: configurar cliente público general fijo
    if (isGlobalMode && sales && sales.length > 0) {
      const salesSignature = JSON.stringify(sales.map(s => s.id).sort());
      if (salesSignature !== saleIdRef.current) {
        saleIdRef.current = salesSignature;
        initializedRef.current = false;
      }

      if (!initializedRef.current) {
        initializedRef.current = true;

        // Buscar o establecer cliente público general
        fetch('/api/customers?search=PÚBLICO GENERAL&limit=5')
          .then(res => res.json())
          .then(data => {
            const publicCustomer = data.customers?.find(c =>
              c.name === 'PÚBLICO GENERAL' || c.isSystem === true
            );

            if (publicCustomer) {
              setSelectedCustomer(publicCustomer);
              setSelectedCustomerId(publicCustomer.id);
              setUsoCFDI('S01'); // Sin efectos fiscales
              setShowCustomerSearch(false);
              setCustomerError(null);
            } else {
              // Si no existe, establecer datos por defecto
              setSelectedCustomer({
                id: null,
                name: 'PÚBLICO GENERAL',
                taxId: 'XAXX010101000',
                isSystem: true,
                usoCFDI: 'S01',
              });
              setSelectedCustomerId(null);
              setUsoCFDI('S01');
              setShowCustomerSearch(false);
              setCustomerError(null);
            }
          })
          .catch(err => {
            console.error('Error buscando cliente público general:', err);
            // Usar valores por defecto
            setSelectedCustomer({
              id: null,
              name: 'PÚBLICO GENERAL',
              taxId: 'XAXX010101000',
              isSystem: true,
              usoCFDI: 'S01',
            });
            setSelectedCustomerId(null);
            setUsoCFDI('S01');
            setShowCustomerSearch(false);
            setCustomerError(null);
          });

        setFechaEmision('hoy');
        setError(null);
        setProgressStatus('idle');
        setProgressError(null);
        setStampedInvoice(null);

        // Cargar series usando branchId de la primera venta
        if (sales && sales.length > 0 && sales[0].branchId) {
          loadAvailableSeries(sales[0].branchId);
        }
      }
      return;
    }

    // Modo single: lógica original
    if (!sale) {
      return;
    }

    const currentSaleId = sale.id;

    // Solo inicializar una vez cuando se abre el modal con una venta diferente
    if (currentSaleId !== saleIdRef.current) {
      saleIdRef.current = currentSaleId;
      initializedRef.current = false;
      customerFromSaleRef.current = null;
      setShowCustomerSearch(false);
      setModalMode('config');
      setProgressStatus('idle');
      setProgressError(null);
      setStampedInvoice(null);

      // Si hay cliente en la venta, guardarlo y establecerlo
      if (sale.customer && sale.customer.id) {
        // Guardar una copia del cliente original para protección
        customerFromSaleRef.current = { ...sale.customer };
        initializedRef.current = true;

        const customer = sale.customer;
        setSelectedCustomer(customer);
        setSelectedCustomerId(customer.id);
        // Establecer uso CFDI por defecto del cliente o S01 si es público general
        if (customer.isSystem || customer.name === 'PÚBLICO GENERAL') {
          setUsoCFDI('S01'); // Sin efectos fiscales
        } else {
          setUsoCFDI(customer.usoCFDI || '');
        }
        setCustomerError(null);
      } else {
        // Si no hay cliente en la venta, mostrar el buscador
        initializedRef.current = true;
        setSelectedCustomer(null);
        setSelectedCustomerId(null);
        setUsoCFDI('');
        setShowCustomerSearch(true);
        setCustomerError('Debe seleccionar un cliente para facturar');
      }
      setFechaEmision('hoy');
      setError(null);

      // Cargar series de facturas disponibles
      loadAvailableSeries(sale.branchId);
    }
  }, [isOpen, sale?.id, isGlobalMode, sales]);

  // Función para cargar series de facturas
  const loadAvailableSeries = async (branchId) => {
    try {
      const response = await fetch(`/api/folio-series?branchId=${branchId}&module=INVOICES`);
      const data = await response.json();
      if (data.success && data.series) {
        const activeSeries = data.series.filter(s => s.isActive);
        setAvailableSeries(activeSeries);
        // Seleccionar la serie preferida por defecto
        const preferred = activeSeries.find(s => s.isPreferred);
        if (preferred) {
          setSelectedSerieId(preferred.id);
        } else if (activeSeries.length > 0) {
          setSelectedSerieId(activeSeries[0].id);
        }
      }
    } catch (error) {
      console.error('Error al cargar series:', error);
    }
  };

  // Determinar si el cliente es público general
  const isPublicCustomer = useMemo(() => {
    return isGlobalMode || selectedCustomer?.isSystem || selectedCustomer?.name === 'PÚBLICO GENERAL';
  }, [selectedCustomer, isGlobalMode]);

  // Opciones de Uso CFDI transformadas para SingleSelectSearch
  const usoCFDIOptions = useMemo(() => {
    return usoCFDIData.map(u => ({
      value: u.id,
      label: `${u.id} - ${u.descripcion}`,
      code: u.id,
      descripcion: u.descripcion
    }));
  }, []);

  // Opciones de fecha de emisión
  const fechaEmisionOptions = useMemo(() => {
    const hoy = new Date();
    const ayer = new Date(hoy);
    ayer.setDate(ayer.getDate() - 1);
    const anteayer = new Date(hoy);
    anteayer.setDate(anteayer.getDate() - 2);

    const formatDate = (date) => {
      return date.toLocaleDateString('es-MX', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
    };

    return [
      { value: 'hoy', label: `Hoy - ${formatDate(hoy)}` },
      { value: 'ayer', label: `Ayer - ${formatDate(ayer)}` },
      { value: 'anteayer', label: `Anteayer - ${formatDate(anteayer)}` }
    ];
  }, []);

  // Obtener la fecha de emisión como Date
  const getFechaEmisionDate = () => {
    const hoy = new Date();
    switch (fechaEmision) {
      case 'ayer':
        const ayer = new Date(hoy);
        ayer.setDate(ayer.getDate() - 1);
        return ayer;
      case 'anteayer':
        const anteayer = new Date(hoy);
        anteayer.setDate(anteayer.getDate() - 2);
        return anteayer;
      default:
        return hoy;
    }
  };

  // Búsqueda asíncrona de clientes
  const handleCustomerSearch = useCallback(async (searchTerm) => {
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    searchTimeoutRef.current = setTimeout(async () => {
      if (!searchTerm || searchTerm.trim().length < 2) {
        setCustomerOptions([]);
        return;
      }

      setIsSearchingCustomers(true);
      try {
        const response = await fetch(
          `/api/customers?search=${encodeURIComponent(searchTerm.trim())}&limit=20`
        );
        if (response.ok) {
          const data = await response.json();
          // Transformar clientes a formato de opciones para SingleSelectSearch
          const options = data.customers.map((customer) => ({
            value: customer.id,
            id: customer.id,
            label: customer.name,
            subLabel: [customer.email, customer.phone, customer.taxId]
              .filter(Boolean)
              .join(' • '),
            customer: customer // Guardar el objeto completo para uso posterior
          }));
          setCustomerOptions(options);
        } else {
          setCustomerOptions([]);
        }
      } catch (error) {
        console.error('Error buscando clientes:', error);
        setCustomerOptions([]);
      } finally {
        setIsSearchingCustomers(false);
      }
    }, 300);
  }, []);

  // Manejar selección de cliente desde SingleSelectSearch
  const handleCustomerSelectFromSearch = useCallback((customerId) => {
    if (!customerId) {
      setSelectedCustomer(null);
      setSelectedCustomerId(null);
      setCustomerError('Debe seleccionar un cliente para facturar');
      return;
    }

    // Buscar el cliente completo en las opciones actuales
    const selectedOption = customerOptions.find(opt => opt.value === customerId || opt.id === customerId);

    if (selectedOption && selectedOption.customer) {
      const customer = selectedOption.customer;
      setSelectedCustomer(customer);
      setSelectedCustomerId(customerId);
      setCustomerError(null);
      setShowCustomerSearch(false);
      customerFromSaleRef.current = null; // Limpiar referencia original ya que el usuario eligió uno nuevo

      // Actualizar uso CFDI según el cliente
      if (customer.isSystem || customer.name === 'PÚBLICO GENERAL') {
        setUsoCFDI('S01'); // Sin efectos fiscales
      } else {
        setUsoCFDI(customer.usoCFDI || '');
      }
    } else {
      // Si no está en las opciones actuales, hacer fetch del cliente completo
      fetch(`/api/customers/${customerId}`)
        .then(res => res.json())
        .then(data => {
          if (data.customer) {
            const customer = data.customer;
            setSelectedCustomer(customer);
            setSelectedCustomerId(customerId);
            setCustomerError(null);
            setShowCustomerSearch(false);
            customerFromSaleRef.current = null;

            if (customer.isSystem || customer.name === 'PÚBLICO GENERAL') {
              setUsoCFDI('S01');
            } else {
              setUsoCFDI(customer.usoCFDI || '');
            }
          }
        })
        .catch(error => {
          console.error('Error obteniendo cliente:', error);
          setCustomerError('Error al obtener datos del cliente');
        });
    }
  }, [customerOptions]);

  const handleRemoveCustomer = () => {
    setSelectedCustomer(null);
    setSelectedCustomerId(null);
    setUsoCFDI('');
    setShowCustomerSearch(true);
    setCustomerOptions([]);
    setCustomerError('Debe seleccionar un cliente para facturar');
  };

  // Limpiar timeout al desmontar
  useEffect(() => {
    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, []);

  // Scroll automático cuando aparece un error
  useEffect(() => {
    if (error || customerError) {
      // Pequeño delay para asegurar que el DOM se haya actualizado
      setTimeout(() => {
        if (errorMessageRef.current) {
          errorMessageRef.current.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
          });
        } else if (modalBodyRef.current) {
          // Si no hay ref del mensaje, hacer scroll al inicio del body del modal
          modalBodyRef.current.scrollTo({
            top: 0,
            behavior: 'smooth',
          });
        }
      }, 100);
    }
  }, [error, customerError]);

  const handleEmitirFactura = async () => {
    // Resetear errores anteriores
    setError(null);
    setCustomerError(null);

    // Validaciones básicas
    if (!selectedCustomer) {
      setCustomerError('Debe seleccionar un cliente para facturar');
      return;
    }

    if (!usoCFDI) {
      setError('Debe seleccionar un Uso CFDI');
      return;
    }

    // Validar datos del cliente ANTES de mostrar confirm dialog
    setLoading(true);
    try {
      // Modo global: validar todas las ventas
      if (isGlobalMode) {
        // En modo global, el cliente siempre es Público General (validado automáticamente)
        // NO validar Claves SAT de productos porque en facturas globales cada venta = 1 concepto
        // y cada concepto usa una clave SAT genérica para servicio de venta al público
        // Solo validar que las ventas existan y estén en estado válido (esto se hace en el backend)

        // Si todas las validaciones pasaron, mostrar el confirm dialog
        setShowConfirmDialog(true);
        return;
      }

      // Modo single: lógica original
      const customerValidationResponse = await fetch(
        `/api/billing/customers/${selectedCustomer.id}/validate`
      );

      if (!customerValidationResponse.ok) {
        setError('Error al validar el cliente. Por favor, intente nuevamente.');
        setLoading(false);
        return;
      }

      const customerValidationData = await customerValidationResponse.json();

      if (!customerValidationData.ok) {
        setError(customerValidationData.error || 'Error al validar el cliente');
        setLoading(false);
        return;
      }

      const customerValidation = customerValidationData.data;

      if (!customerValidation.isValid) {
        const errorMsg = customerValidation.errors.join('\n• ');
        setError(`El cliente no tiene datos válidos de facturación:\n• ${errorMsg}`);
        setLoading(false);
        return;
      }

      // Validar que los productos tengan Clave SAT
      const itemsValidationResponse = await fetch(
        `/api/billing/sales/${sale.id}/validate-items`
      );

      if (!itemsValidationResponse.ok) {
        setError('Error al validar los productos. Por favor, intente nuevamente.');
        setLoading(false);
        return;
      }

      const itemsValidationData = await itemsValidationResponse.json();

      if (!itemsValidationData.ok) {
        setError(itemsValidationData.error || 'Error al validar los productos');
        setLoading(false);
        return;
      }

      const itemsValidation = itemsValidationData.data;

      if (!itemsValidation.isValid) {
        const missingProducts = itemsValidation.missingClaveSat
          .map(p => p.productName || p.sku || 'Producto desconocido')
          .join(', ');
        setError(
          `Los siguientes productos no tienen Clave SAT configurada:\n${missingProducts}\n\n` +
          'Por favor, configura las claves SAT en el catálogo de productos antes de facturar.'
        );
        setLoading(false);
        return;
      }

      // Si todas las validaciones pasaron, mostrar el confirm dialog
      setShowConfirmDialog(true);
    } catch (err) {
      console.error('Error en validaciones:', err);
      setError('Error al validar los datos. Por favor, intente nuevamente.');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmEmitir = async () => {
    // Solo cerrar confirm dialog, NO cerrar el modal principal
    setShowConfirmDialog(false);

    // Cambiar al modo de progreso
    setModalMode('progress');
    setProgressStatus('stamping');
    setProgressError(null);
    setStampedInvoice(null);
    setLoading(true);
    setError(null);

    try {
      // Las validaciones ya se hicieron en handleEmitirFactura, solo timbramos
      // Paso 1: Preparar fecha de emisión
      const fechaEmisionDate = getFechaEmisionDate();
      const fechaEmisionISO = fechaEmisionDate.toISOString().split('T')[0];

      // Paso 2: Timbrar la factura (modo global o single)
      let stampResponse;

      if (isGlobalMode) {
        // Extraer información del periodo si está disponible
        const periodData = period || {};
        const periodicidad = 'Mensual';
        const meses = periodData.period ? periodData.period.split(' de ')[0] : new Date().toLocaleString('es-MX', { month: 'long' });
        const anio = periodData.year || new Date().getFullYear().toString();

        stampResponse = await fetch('/api/billing/invoices/stamp-global', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            saleIds: sales.map(s => s.id),
            fechaEmision: fechaEmisionISO,
            serieId: selectedSerieId || undefined,
            periodicidad,
            meses,
            anio,
          }),
        });
      } else {
        stampResponse = await fetch('/api/billing/invoices/stamp', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            saleId: sale.id,
            customerId: selectedCustomer.id,
            usoCFDI: usoCFDI,
            fechaEmision: fechaEmisionISO,
            serieId: selectedSerieId || undefined, // Enviar serie seleccionada
          }),
        });
      }

      const stampData = await stampResponse.json();

      if (!stampResponse.ok || !stampData.ok) {
        // Extraer mensaje de error más descriptivo
        let errorMessage = 'Error al timbrar la factura';

        // Primero intentar extraer mensaje del pacResponse si existe
        if (stampData.data?.pacResponse) {
          const pacResponse = stampData.data.pacResponse;
          // Buscar mensajes descriptivos en la respuesta del PAC
          const pacMessage =
            pacResponse.message ||
            pacResponse.Message ||
            pacResponse.error ||
            pacResponse.Error ||
            pacResponse.descripcion ||
            pacResponse.Descripcion ||
            pacResponse.mensaje ||
            pacResponse.Mensaje ||
            pacResponse.detalle ||
            pacResponse.Detalle;

          if (pacMessage && typeof pacMessage === 'string') {
            errorMessage = pacMessage;
          } else if (typeof pacResponse === 'string') {
            errorMessage = pacResponse;
          }
        }

        // Si hay errores de validación específicos, priorizarlos
        if (stampData.data?.errors && Array.isArray(stampData.data.errors)) {
          const errors = stampData.data.errors
            .map(e => `${e.field}: ${e.message}`)
            .join('\n');
          errorMessage = `Errores de validación:\n${errors}`;
        }
        // Si no hay mensaje del PAC pero hay un error genérico, usarlo
        else if (stampData.error && errorMessage === 'Error al timbrar la factura') {
          errorMessage = stampData.error;
        }
        // Si solo hay un código de error, crear un mensaje más amigable
        else if (stampData.message && errorMessage === 'Error al timbrar la factura') {
          // Mapear códigos de error comunes a mensajes amigables
          const errorCodeMessages = {
            'PAC_NO_UUID': 'El PAC no devolvió un UUID válido. Por favor, verifique la configuración del PAC y los certificados.',
            'PAC_API_KEY_MISSING': 'No hay API key del PAC configurada. Contacte al administrador.',
            'PAC_CANCEL_REJECTED': 'La cancelación fue rechazada por el PAC.',
          };

          errorMessage = errorCodeMessages[stampData.message] ||
            `Error del PAC: ${stampData.message}. Por favor, contacte al soporte si el problema persiste.`;
        }

        // Mostrar error en el modal de progreso
        setProgressStatus('error');
        setProgressError(errorMessage);
        setLoading(false);
        return;
      }

      // Verificar que se obtuvo el invoice correctamente
      if (!stampData.data || !stampData.data.uuid) {
        setProgressStatus('error');
        setProgressError('No se pudo obtener el UUID del CFDI timbrado. Por favor, contacte al soporte.');
        setLoading(false);
        return;
      }

      // Éxito - mostrar resultado (NO generar PDF automáticamente, se generará cuando se solicite)
      setProgressStatus('success');
      setStampedInvoice(stampData.data);

      // Refrescar el balance de timbres después de timbrar exitosamente
      try {
        // Intentar usar el contexto si está disponible
        const contextModule = await import('@/contexts/StampBalanceContext');
        if (contextModule.useStampBalanceContext) {
          // Esto solo funcionará si el componente está dentro del provider
          // Si no, usaremos el evento como fallback
          window.dispatchEvent(new CustomEvent('stampBalanceRefresh'));
        }
      } catch (error) {
        // Si el contexto no está disponible, usar evento
        window.dispatchEvent(new CustomEvent('stampBalanceRefresh'));
      }

      // NO llamar onSuccess() aquí para que el modal permanezca abierto mostrando el resultado
      // El usuario puede cerrar el modal manualmente cuando termine de ver/descargar los archivos
    } catch (err) {
      console.error('Error creating invoice:', err);
      setProgressStatus('error');
      setProgressError(err.message || 'Error al crear la factura. Por favor, intente nuevamente.');
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadPDF = async () => {
    if (!stampedInvoice) return;

    setLoadingPDF(true);
    try {
      const response = await fetch(`/api/billing/invoices/${stampedInvoice.id}/pdf`);
      if (!response.ok) {
        throw new Error('Error al descargar el PDF');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `CFDI_${stampedInvoice.uuid}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Error descargando PDF:', error);
      alert('Error al descargar el PDF: ' + (error.message || 'Error desconocido'));
    } finally {
      setLoadingPDF(false);
    }
  };

  const handleDownloadXML = async () => {
    if (!stampedInvoice) return;

    setLoadingXML(true);
    try {
      const response = await fetch(`/api/billing/invoices/${stampedInvoice.id}/xml`);
      if (!response.ok) {
        throw new Error('Error al descargar el XML');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `CFDI_${stampedInvoice.uuid}.xml`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Error descargando XML:', error);
      alert('Error al descargar el XML: ' + (error.message || 'Error desconocido'));
    } finally {
      setLoadingXML(false);
    }
  };

  // Función para obtener el mensaje de estado del progreso
  const getProgressStatusInfo = () => {
    switch (progressStatus) {
      case 'validating':
        return {
          title: 'Validando datos...',
          message: 'Verificando que todos los datos estén correctos para el timbrado',
          icon: <Loader2 size={24} className={styles.progressSpinner} />,
        };
      case 'stamping':
        return {
          title: 'Timbrando factura...',
          message: 'Enviando la factura al PAC para su timbrado fiscal',
          icon: <Loader2 size={24} className={styles.progressSpinner} />,
        };
      case 'success':
        return {
          title: '¡Factura timbrada exitosamente!',
          message: 'La factura ha sido timbrada correctamente y está lista para descargar',
          icon: <CheckCircle size={24} className={styles.progressSuccessIcon} />,
        };
      case 'error':
        return {
          title: 'Error al timbrar la factura',
          message: progressError || 'Ocurrió un error durante el proceso de timbrado',
          icon: <AlertCircle size={24} className={styles.progressErrorIcon} />,
        };
      default:
        return {
          title: 'Preparando...',
          message: 'Iniciando el proceso de timbrado',
          icon: <Loader2 size={24} className={styles.progressSpinner} />,
        };
    }
  };

  // Determinar si se puede cerrar el modal (solo cuando está en modo progress y terminó)
  // IMPORTANTE: NO cerrar si el ConfirmDialog está abierto
  const canClose = (modalMode === 'config' || progressStatus === 'success' || progressStatus === 'error') && !showConfirmDialog;

  // Handler para cerrar el modal - si hay éxito, notificar al padre
  const handleClose = () => {
    // Si el timbrado fue exitoso, notificar al padre antes de cerrar
    if (progressStatus === 'success' && stampedInvoice) {
      onSuccess();
    }
    onClose();
  };

  if (!isOpen) return null;

  const progressInfo = getProgressStatusInfo();
  const isProcessing = progressStatus === 'validating' || progressStatus === 'stamping';
  const isComplete = progressStatus === 'success';
  const hasError = progressStatus === 'error';

  const handleModalOverlayClick = (e) => {
    // Solo cerrar si no hay ConfirmDialog abierto y si está permitido cerrar
    if (canClose && !showConfirmDialog) {
      e.stopPropagation();
      handleClose();
    }
  };

  return (
    <>
      <div className={styles.modalOverlay} onClick={canClose ? handleClose : undefined}>
        <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
          <div className={styles.modalHeader}>
            <h2 className={styles.modalTitle}>
              {modalMode === 'config' ? 'Configurar Factura' : 'Proceso de Timbrado'}
            </h2>
            {canClose && (
              <button
                className={styles.closeButton}
                onClick={(e) => {
                  e.stopPropagation();
                  if (!showConfirmDialog) {
                    handleClose();
                  }
                }}
                disabled={loading && !isComplete && !hasError || showConfirmDialog}
              >
                <X size={20} />
              </button>
            )}
          </div>

          <div className={styles.modalBody} ref={modalBodyRef}>
            {modalMode === 'config' ? (
              <>
                {error && (
                  <div className={styles.errorMessage} ref={errorMessageRef}>
                    <AlertCircle size={16} />
                    <span style={{ whiteSpace: 'pre-line' }}>{error}</span>
                  </div>
                )}

                {/* Información de la(s) venta(s) */}
                {isGlobalMode ? (
                  <div className={styles.saleInfo}>
                    <div className={styles.saleInfoItem}>
                      <span className={styles.saleInfoLabel}>Ventas a facturar:</span>
                      <span className={styles.saleInfoValue}>{sales.length}</span>
                    </div>
                    <div className={styles.saleInfoItem}>
                      <span className={styles.saleInfoLabel}>Total a facturar:</span>
                      <span className={styles.saleInfoValue}>
                        ${sales.reduce((sum, s) => sum + parseFloat(s.total?.toString() || 0), 0).toLocaleString('es-MX', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2
                        })}
                      </span>
                    </div>
                    {period && (
                      <div className={styles.saleInfoItem}>
                        <span className={styles.saleInfoLabel}>Periodo:</span>
                        <span className={styles.saleInfoValue}>{period.period}</span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className={styles.saleInfo}>
                    <div className={styles.saleInfoItem}>
                      <span className={styles.saleInfoLabel}>Total de venta:</span>
                      <span className={styles.saleInfoValue}>
                        ${parseFloat(sale?.total?.toString() || 0).toLocaleString('es-MX', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2
                        })}
                      </span>
                    </div>
                    <div className={styles.saleInfoItem}>
                      <span className={styles.saleInfoLabel}>Fecha de venta:</span>
                      <span className={styles.saleInfoValue}>
                        {sale?.createdAt ? new Date(sale.createdAt).toLocaleDateString('es-MX') : '-'}
                      </span>
                    </div>
                  </div>
                )}

                {/* Chip grande de cliente */}
                <div className={styles.customerSection}>
                  <label className={styles.sectionLabel}>
                    Cliente de Facturación <span className={styles.required}>*</span>
                    {isGlobalMode && (
                      <span style={{ fontSize: '0.75rem', fontWeight: 'normal', color: 'var(--md-text-secondary)', marginLeft: '8px' }}>
                        (Fijo para facturas globales)
                      </span>
                    )}
                  </label>
                  {selectedCustomer && !showCustomerSearch ? (
                    <div className={styles.customerChip}>
                      <div className={styles.customerChipContent}>
                        <User size={24} className={styles.customerIcon} />
                        <div className={styles.customerInfo}>
                          <div className={styles.customerName}>{selectedCustomer.name}</div>
                          {selectedCustomer.taxId && (
                            <div className={styles.customerRfc}>RFC: {selectedCustomer.taxId}</div>
                          )}
                          {selectedCustomer.email && (
                            <div className={styles.customerEmail}>{selectedCustomer.email}</div>
                          )}
                        </div>
                      </div>
                      {!isGlobalMode && (
                        <button
                          type="button"
                          className={styles.removeCustomerButton}
                          onClick={handleRemoveCustomer}
                          title="Cambiar cliente"
                        >
                          <XCircle size={20} />
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className={styles.customerSearchWrapper}>
                      <SingleSelectSearch
                        label="Seleccionar Cliente"
                        value={selectedCustomerId}
                        onChange={handleCustomerSelectFromSearch}
                        options={customerOptions}
                        placeholder="Buscar cliente por nombre, email o teléfono..."
                        searchKey="label"
                        displayKey="label"
                        subLabelKey="subLabel"
                        required
                        isLoading={isSearchingCustomers}
                        onSearch={handleCustomerSearch}
                        error={customerError}
                        disabled={isGlobalMode}
                      />
                    </div>
                  )}
                  {isGlobalMode && (
                    <div className={styles.helperText}>
                      En facturas globales, el cliente siempre es "Público General" según normativa del SAT
                    </div>
                  )}
                </div>

                {/* Campo Uso CFDI */}
                <div className={styles.fieldSection}>
                  <SingleSelectSearch
                    label="Uso CFDI"
                    value={usoCFDI}
                    onChange={setUsoCFDI}
                    options={usoCFDIOptions}
                    placeholder="Buscar uso de CFDI..."
                    searchKey="label"
                    displayKey="label"
                    required
                    disabled={isPublicCustomer}
                    helperText={isPublicCustomer ? 'Para público general se usa automáticamente "Sin efectos fiscales"' : 'Seleccione el uso de CFDI según el SAT'}
                  />
                </div>

                {/* Campo Fecha de Emisión */}
                <div className={styles.fieldSection}>
                  <label className={styles.sectionLabel}>
                    Fecha de Emisión <span className={styles.required}>*</span>
                  </label>
                  <div className={styles.fechaEmisionSelect}>
                    <Calendar size={18} className={styles.calendarIcon} />
                    <select
                      value={fechaEmision}
                      onChange={(e) => setFechaEmision(e.target.value)}
                      className={styles.selectInput}
                      disabled={loading}
                    >
                      {fechaEmisionOptions.map(option => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className={styles.helperText}>
                    El SAT permite facturar con fecha de emisión hasta 72 horas anteriores
                  </div>
                </div>

                {/* Selector de Serie */}
                {availableSeries.length > 0 && (
                  <div className={styles.fieldSection}>
                    <label className={styles.sectionLabel}>
                      Serie de Factura
                    </label>
                    <select
                      value={selectedSerieId}
                      onChange={(e) => setSelectedSerieId(e.target.value)}
                      className={styles.selectInput}
                      disabled={loading}
                    >
                      {availableSeries.map(serie => (
                        <option key={serie.id} value={serie.id}>
                          {serie.serie} - {serie.description || 'Sin descripción'}
                          {serie.isPreferred && ' (Preferida)'}
                          {' - Siguiente: ' + serie.serie + '-' + (serie.currentNumber + 1)}
                        </option>
                      ))}
                    </select>
                    <div className={styles.helperText}>
                      Selecciona la serie a usar para esta factura. El folio se asignará automáticamente.
                    </div>
                  </div>
                )}
              </>
            ) : (
              <>
                {/* Vista de progreso del timbrado */}
                <div className={styles.progressContainer}>
                  <div className={`${styles.progressIcon} ${styles[progressStatus]}`}>
                    {progressInfo.icon}
                  </div>
                  <h3 className={styles.progressTitle}>{progressInfo.title}</h3>
                  <p className={styles.progressMessage} style={{ whiteSpace: 'pre-line' }}>
                    {progressInfo.message}
                  </p>

                  {stampedInvoice && isComplete && (
                    <div className={styles.invoiceInfo}>
                      <div className={styles.infoItem}>
                        <span className={styles.infoLabel}>UUID:</span>
                        <span className={styles.infoValue}>{stampedInvoice.uuid}</span>
                      </div>
                      {stampedInvoice.serie && stampedInvoice.folio && (
                        <div className={styles.infoItem}>
                          <span className={styles.infoLabel}>Folio:</span>
                          <span className={styles.infoValue}>
                            {stampedInvoice.serie}-{stampedInvoice.folio}
                          </span>
                        </div>
                      )}
                      <div className={styles.infoItem}>
                        <span className={styles.infoLabel}>Total:</span>
                        <span className={styles.infoValue}>
                          ${parseFloat(stampedInvoice.total || '0').toLocaleString('es-MX', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Barra de progreso */}
                  {isProcessing && (
                    <div className={styles.progressBar}>
                      <div className={styles.progressFill} />
                    </div>
                  )}

                  {/* Botones de descarga */}
                  {isComplete && stampedInvoice && (
                    <div className={styles.downloadButtons}>
                      <button
                        className={styles.downloadButton}
                        onClick={handleDownloadPDF}
                        disabled={loadingPDF}
                      >
                        {loadingPDF ? (
                          <Loader2 size={18} className={styles.progressSpinner} />
                        ) : (
                          <Download size={18} />
                        )}
                        <span>Descargar PDF</span>
                      </button>
                      <button
                        className={styles.downloadButton}
                        onClick={handleDownloadXML}
                        disabled={loadingXML}
                      >
                        {loadingXML ? (
                          <Loader2 size={18} className={styles.progressSpinner} />
                        ) : (
                          <Download size={18} />
                        )}
                        <span>Descargar XML</span>
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          <div className={styles.modalFooter}>
            {modalMode === 'config' ? (
              <>
                <button
                  className={styles.cancelButton}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!showConfirmDialog) {
                      handleClose();
                    }
                  }}
                  disabled={loading || showConfirmDialog}
                >
                  Cancelar
                </button>
                <button
                  className={styles.emitButton}
                  onClick={handleEmitirFactura}
                  disabled={!selectedCustomer || !usoCFDI || loading || (isGlobalMode && (!sales || sales.length === 0))}
                >
                  {loading ? 'Validando...' : isGlobalMode ? `Emitir Factura Global (${sales?.length || 0} ventas)` : 'Emitir Factura'}
                </button>
              </>
            ) : (
              (hasError || isComplete) && (
                <button className={styles.closeButtonFooter} onClick={handleClose}>
                  {isComplete ? 'Cerrar' : 'Cerrar'}
                </button>
              )
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={showConfirmDialog}
        title={isGlobalMode ? "Confirmar Emisión de Factura Global" : "Confirmar Emisión de Factura"}
        message={
          isGlobalMode
            ? `¿Está seguro que desea emitir la factura global para ${sales?.length || 0} venta(s)?\n\nTotal: $${sales?.reduce((sum, s) => sum + parseFloat(s.total?.toString() || 0), 0).toLocaleString('es-MX', { minimumFractionDigits: 2 }) || '0.00'}\nCliente: ${selectedCustomer?.name || 'Público General'}\nUso CFDI: ${usoCFDIOptions.find(o => o.value === usoCFDI)?.label || usoCFDI}\nFecha de Emisión: ${fechaEmisionOptions.find(o => o.value === fechaEmision)?.label || fechaEmision}`
            : `¿Está seguro que desea emitir la factura para esta venta?\n\nTotal: $${parseFloat(sale?.total?.toString() || 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })}\nCliente: ${selectedCustomer?.name || 'No seleccionado'}\nUso CFDI: ${usoCFDIOptions.find(o => o.value === usoCFDI)?.label || usoCFDI}\nFecha de Emisión: ${fechaEmisionOptions.find(o => o.value === fechaEmision)?.label || fechaEmision}`
        }
        confirmText="Sí, Emitir"
        cancelText="Cancelar"
        variant="info"
        onConfirm={handleConfirmEmitir}
        onCancel={() => setShowConfirmDialog(false)}
        loading={loading}
      />
    </>
  );
};

export default InvoiceConfigModal;
