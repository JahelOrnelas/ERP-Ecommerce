'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { ArrowLeft, Save, X, Calendar, FileText, AlertCircle } from 'lucide-react';
import { usePlanPermissions } from '../../hooks/usePlanPermissions';
import { usePermissions } from '../../hooks/usePermissions';
import ModuleAccessDenied from '../UI/ModuleAccessDenied/ModuleAccessDenied';
import PermissionGate from '../UI/PermissionGate/PermissionGate';
import Card from '../UI/Card/Card';
import TextInput from '../UI/TextInput/TextInput';
import Button from '../UI/Button/Button';
import DateInput from '../UI/DateInput/DateInput';
import Select from '../UI/Select/Select';
import SingleSelectSearch from '../UI/SingleSelectSearch/SingleSelectSearch';
import CustomerSearchInputLikeSupplier from '../UI/CustomerSearchInputLikeSupplier/CustomerSearchInputLikeSupplier';
import InvoiceConceptsTable from './InvoiceConceptsTable';
import ConfirmDialog from '../UI/ConfirmDialog/ConfirmDialog';
import { useProductsPOS } from '../../hooks/useProductsPOS';
import { useUser } from '../../contexts/UserContext';
import { useGlobalToast } from '../../contexts/ToastContext';
import { useNavigationContext } from '../MenuLayout/context/NavigationContext';
import usoCFDIData from '../../lib/billing/json/c_UsoCFDI.json';
import formaPagoData from '../../lib/billing/json/c_FormaPago.json';
import metodoPagoData from '../../lib/billing/json/c_MetodoPago.json';
import styles from './CreateInvoiceForm.module.css';

const CreateInvoiceForm = ({ onBack }) => {
  const navigation = useNavigationContext();
  const { hasModuleAccess, isLoading: isLoadingPermissions } = usePlanPermissions();
  const { hasPermission } = usePermissions();
  const { activeBranch } = useUser();
  const { products: productsPOS, loading: loadingProducts } = useProductsPOS({
    branchId: activeBranch?.id,
    isActive: true
  });
  const { showSuccess, showError } = useGlobalToast();

  // Transformar productos de useProductsPOS al formato esperado por InvoiceConceptsTable
  const products = useMemo(() => {
    if (!productsPOS || !activeBranch?.id) return [];

    return productsPOS.map(product => {
      // Obtener stock de la sucursal activa
      const branchStock = product.stocks?.find(stock =>
        stock?.branch?.id === activeBranch.id
      );
      
      // El stock que viene es el stock total de la BD
      const stockTotal = branchStock
        ? (typeof branchStock.stock === 'number'
          ? branchStock.stock
          : parseFloat(branchStock.stock?.toString() || '0'))
        : 0;
      
      // Obtener apartados de la sucursal activa
      const apartado = branchStock
        ? (typeof branchStock.apartado === 'number'
          ? branchStock.apartado
          : parseFloat(branchStock.apartado?.toString() || '0'))
        : 0;
      
      // Stock disponible = total - apartados
      const stockDisponible = Math.max(0, stockTotal - apartado);

      return {
        ...product,
        stock: stockDisponible, // Stock disponible (total - apartados)
        stockTotal: stockTotal, // Stock total de la BD
        stockApartados: apartado, // Cantidad apartada
      };
    });
  }, [productsPOS, activeBranch?.id]);

  const currentBranchId = activeBranch?.id || '';

  // Función para convertir Date a formato datetime-local en hora local del usuario
  const toDatetimeLocal = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day}T${hours}:${minutes}`;
  };

  // Estados del formulario
  const [formData, setFormData] = useState({
    customerId: '',
    customerName: '',
    branchId: currentBranchId,
    fechaCreacion: toDatetimeLocal(new Date()), // Fecha y hora actual en hora local del usuario
    fechaEmision: 'hoy', // 'hoy', 'ayer', 'anteayer'
    usoCFDI: '',
    metodoPago: '',
    formaPago: '',
    serieId: '',
  });

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [availableSeries, setAvailableSeries] = useState([]);
  const [pendingSaleId, setPendingSaleId] = useState(null); // ID de venta que falló al timbrar
  const [pendingInvoiceId, setPendingInvoiceId] = useState(null); // ID de factura pendiente
  const [showRetryDialog, setShowRetryDialog] = useState(false);
  const [lastError, setLastError] = useState(null);
  const [isRetry, setIsRetry] = useState(false); // Indica si es un reintento

  // Sincronizar isRetry con pendingSaleId
  useEffect(() => {
    setIsRetry(!!pendingSaleId);
  }, [pendingSaleId]);

  // Actualizar branchId cuando cambia la sucursal activa
  useEffect(() => {
    if (activeBranch?.id) {
      setFormData(prev => ({
        ...prev,
        branchId: activeBranch.id
      }));
      loadAvailableSeries(activeBranch.id);
    }
  }, [activeBranch?.id]);

  // Cargar series de facturas disponibles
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
          setFormData(prev => ({ ...prev, serieId: preferred.id }));
        } else if (activeSeries.length > 0) {
          setFormData(prev => ({ ...prev, serieId: activeSeries[0].id }));
        }
      }
    } catch (error) {
      console.error('Error al cargar series:', error);
    }
  };

  // Opciones de Uso CFDI transformadas para SingleSelectSearch
  const usoCFDIOptions = useMemo(() => {
    return usoCFDIData.map(u => ({
      value: u.id,
      label: `${u.id} - ${u.descripcion}`,
      code: u.id,
      descripcion: u.descripcion
    }));
  }, []);

  // Opciones de Forma de Pago transformadas
  const formaPagoOptions = useMemo(() => {
    return formaPagoData.map(fp => ({
      value: fp.id,
      label: `${fp.id} - ${fp.descripcion}`,
      code: fp.id,
      descripcion: fp.descripcion
    }));
  }, []);

  // Opciones de Método de Pago
  const metodoPagoOptions = useMemo(() => {
    return metodoPagoData.map(mp => ({
      value: mp.id,
      label: `${mp.id} - ${mp.descripcion}`,
      code: mp.id,
      descripcion: mp.descripcion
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
    switch (formData.fechaEmision) {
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

  // Manejar selección de cliente
  const handleCustomerSelect = (customer) => {
    if (customer) {
      setSelectedCustomer(customer);
      setFormData(prev => ({
        ...prev,
        customerId: customer.id,
        customerName: customer.name
      }));

      // Auto-llenar Uso CFDI desde el cliente
      if (customer.isSystem || customer.name === 'PÚBLICO GENERAL') {
        setFormData(prev => ({ ...prev, usoCFDI: 'S01' })); // Sin efectos fiscales
      } else {
        setFormData(prev => ({ ...prev, usoCFDI: customer.usoCFDI || '' }));
      }

      setErrors(prev => ({ ...prev, customerId: '' }));
    } else {
      setSelectedCustomer(null);
      setFormData(prev => ({
        ...prev,
        customerId: '',
        customerName: '',
        usoCFDI: ''
      }));
      setErrors(prev => ({ ...prev, customerId: '' }));
    }
  };

  // Manejar cambios en los items de TicketsConcept
  const handleItemsChange = useCallback((newItems) => {
    setItems(newItems);
    // Si el usuario modifica los items y hay una venta pendiente, limpiar el estado
    // para que se cree una nueva venta con los items actualizados
    if (pendingSaleId) {
      setPendingSaleId(null);
      setPendingInvoiceId(null);
      setIsRetry(false);
      setLastError(null);
    }
  }, [pendingSaleId]);

  // Calcular totales
  const calculateTotals = useCallback(() => {
    const subtotal = items.reduce((sum, item) => {
      return sum + (item.subtotal || 0);
    }, 0);

    const tax = items.reduce((sum, item) => {
      return sum + (item.impuesto || 0);
    }, 0);

    const total = subtotal + tax;

    return { subtotal, tax, total };
  }, [items]);

  const { subtotal, tax, total } = calculateTotals();

  // Validar formulario
  const validateForm = () => {
    const newErrors = {};

    if (!formData.customerId) {
      newErrors.customerId = 'El cliente es requerido';
    }

    if (!formData.fechaCreacion) {
      newErrors.fechaCreacion = 'La fecha de creación es requerida';
    } else {
      // Convertir fechaCreacion (formato datetime-local YYYY-MM-DDTHH:mm) a Date
      const fechaCreacionDate = new Date(formData.fechaCreacion);
      const hoy = new Date();
      hoy.setHours(23, 59, 59, 999);
      if (fechaCreacionDate > hoy) {
        newErrors.fechaCreacion = 'La fecha de creación no puede ser futura';
      }
    }

    if (!formData.usoCFDI) {
      newErrors.usoCFDI = 'El Uso CFDI es requerido';
    }

    if (!formData.metodoPago) {
      newErrors.metodoPago = 'El Método de Pago es requerido';
    }

    if (formData.metodoPago === 'PUE' && !formData.formaPago) {
      newErrors.formaPago = 'La Forma de Pago es requerida cuando el Método de Pago es PUE';
    }

    if (!items || items.length === 0) {
      newErrors.items = 'Debe agregar al menos un producto';
    }

    // ⭐ Validar campos obligatorios de conceptos (claveSAT y claveUnidad)
    if (window.validateInvoiceConceptsBeforeSubmit) {
      const validationResult = window.validateInvoiceConceptsBeforeSubmit();
      if (!validationResult.isValid) {
        newErrors.items = validationResult.errors.join(', ');
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Manejar envío del formulario
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validateForm()) {
      showError('Formulario incompleto', 'Por favor complete todos los campos requeridos');
      return;
    }

    // Mostrar diálogo de confirmación (isRetry ya está sincronizado con pendingSaleId)
    setShowConfirmDialog(true);
  };

  // Confirmar y crear factura
  const handleConfirmCreate = async () => {
    setShowConfirmDialog(false);
    setLoading(true);

    try {
      const fechaEmisionDate = getFechaEmisionDate();
      const fechaEmisionISO = fechaEmisionDate.toISOString().split('T')[0];

      // Preparar payload
      const payload = {
        ...(pendingSaleId ? { saleId: pendingSaleId } : {}), // Incluir saleId si hay uno pendiente
        customerId: formData.customerId,
        branchId: formData.branchId,
        fechaCreacion: formData.fechaCreacion,
        fechaEmision: fechaEmisionISO,
        usoCFDI: formData.usoCFDI,
        metodoPago: formData.metodoPago,
        formaPago: formData.formaPago,
        serieId: formData.serieId || undefined,
        items: items.map(item => ({
          productId: item.productId || null,
          sku: item.sku || '',
          name: item.name || item.descripcion,
          qty: item.kilos || item.quantity || item.cantidad,
          price: item.unitPrice || item.price || 0,
          subtotal: item.subtotal || 0,
          tax: item.impuesto || 0,
          claveSAT: item.claveSAT || '',        // ⭐ NUEVO
          claveUnidad: item.claveUnidad || '',  // ⭐ NUEVO
        })),
      };

      const response = await fetch('/api/billing/invoices/create-manual', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok || !data.ok) {
        // Si hay un saleId en la respuesta, significa que la venta se creó pero algo falló
        // (puede ser validación de Clave SAT o error de timbrado)
        if (data.data?.saleId && data.data?.canRetry) {
          setPendingSaleId(data.data.saleId);
          setPendingInvoiceId(data.data.invoiceId || null);
          setLastError(data.error || 'Error al procesar la factura');
          setIsRetry(true);

          // Si hay invoiceId, significa que se creó una factura pendiente (falló timbrado)
          // Si no hay invoiceId, solo se creó la venta (falló validación antes de timbrar)
          if (data.data.invoiceId) {
            setShowRetryDialog(true);
          } else {
            // Solo se creó la venta, mostrar mensaje y permitir reintentar desde el botón
            showError(
              'Venta creada',
              `${data.error}\n\nLa venta se creó correctamente. Corrija los productos y use el botón "Reintentar Timbrado" para continuar.`
            );
          }

          // No lanzar error aquí, el estado ya está configurado para reintento
          setLoading(false);
          return;
        }
        throw new Error(data.error || 'Error al crear la factura');
      }

      // Limpiar estado de reintento si había uno pendiente
      setPendingSaleId(null);
      setPendingInvoiceId(null);
      setIsRetry(false);
      setShowRetryDialog(false);
      setLastError(null);

      // Refrescar el balance de timbres después de timbrar exitosamente
      window.dispatchEvent(new CustomEvent('stampBalanceRefresh'));

      showSuccess('Factura Creada', 'La factura se ha creado y timbrado correctamente');

      // Disparar evento para que la lista se actualice
      window.dispatchEvent(new CustomEvent('invoicesUpdated'));

      // Volver a la lista
      if (onBack) {
        onBack();
      } else {
        // Usar navegación del contexto si no hay callback
        const pilaActual = navigation.obtenerPilaActual();
        if (pilaActual.length > 1) {
          navigation.navegarAPantalla(pilaActual.length - 2);
        } else {
          navigation.navegarAPantallaPorId('invoices-by-sales');
        }
      }
    } catch (error) {
      console.error('Error al crear factura:', error);
      showError('Error al crear factura', error.message || 'Ocurrió un error inesperado');
      setLoading(false);
    }
  };

  // Formatear moneda
  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(amount || 0);
  };

  // Obtener fecha máxima (hoy) para el input de fecha (formato datetime-local en hora local)
  const getMaxDate = () => {
    return toDatetimeLocal(new Date());
  };

  // Verificar acceso al módulo de facturación
  if (!isLoadingPermissions && !hasModuleAccess('BILLING_ENABLED')) {
    return (
      <ModuleAccessDenied
        moduleName="Facturación Electrónica"
        message="El módulo de facturación electrónica no está disponible en tu plan actual."
        moduleCode="BILLING_ENABLED"
      />
    );
  }

  // Verificar permiso para crear facturas
  if (!hasPermission('BILLING_CREATE')) {
    return (
      <div className={styles.container}>
        <div style={{ padding: '2rem', textAlign: 'center' }}>
          <AlertCircle size={48} style={{ color: 'var(--md-error)', marginBottom: '1rem' }} />
          <h2>Sin Permisos</h2>
          <p>No tienes permiso para crear facturas. Contacta al administrador para obtener este permiso.</p>
          {(onBack || navigation) && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                if (onBack) {
                  onBack();
                } else {
                  const pilaActual = navigation.obtenerPilaActual();
                  if (pilaActual.length > 1) {
                    navigation.navegarAPantalla(pilaActual.length - 2);
                  } else {
                    navigation.navegarAPantallaPorId('invoices-by-sales');
                  }
                }
              }}
              style={{ marginTop: '1rem' }}
            >
              <ArrowLeft size={18} />
              Volver
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      {/* Header */}
      <div className={styles.header}>
        <button
          onClick={() => {
            if (onBack) {
              onBack();
            } else {
              const pilaActual = navigation.obtenerPilaActual();
              if (pilaActual.length > 1) {
                navigation.navegarAPantalla(pilaActual.length - 2);
              } else {
                navigation.navegarAPantallaPorId('invoices-by-sales');
              }
            }
          }}
          className={styles.backButton}
          type="button"
        >
          <ArrowLeft size={20} />
          Volver
        </button>
        <h1 className={styles.title}>
          Nueva Factura
        </h1>
      </div>

      <form onSubmit={handleSubmit} className={styles.form}>
        {/* Información General */}
        <Card title="Información General" className={styles.card}>
          <div className={styles.formGrid}>
            {/* Cliente */}
            <div className={styles.formGroup}>
              <CustomerSearchInputLikeSupplier
                label="Cliente"
                value={formData.customerName}
                onChange={(value) => setFormData(prev => ({ ...prev, customerName: value }))}
                onCustomerSelect={handleCustomerSelect}
                placeholder="Escribe al menos 3 caracteres (F2)..."
                required
              />
              {errors.customerId && (
                <span className={styles.error}>{errors.customerId}</span>
              )}
            </div>

            {/* Fecha de Creación */}
            <div className={styles.formGroup}>
              <DateInput
                label="Fecha de Creación"
                value={formData.fechaCreacion || ''}
                onChange={(e) => {
                  const dateValue = e.target.value || '';
                  setFormData(prev => ({ ...prev, fechaCreacion: dateValue }));
                }}
                max={getMaxDate()}
                required
              />
              {errors.fechaCreacion && (
                <span className={styles.error}>{errors.fechaCreacion}</span>
              )}
            </div>

            {/* Fecha de Emisión */}
            <div className={styles.formGroup}>
              <Select
                label="Fecha de Emisión"
                value={formData.fechaEmision}
                onChange={(value) => setFormData(prev => ({ ...prev, fechaEmision: value }))}
                options={fechaEmisionOptions}
                required
              />
            </div>
          </div>
        </Card>

        {/* Información Fiscal */}
        <Card title="Información Fiscal" className={styles.card}>
          <div className={styles.formGrid}>
            {/* Uso CFDI */}
            <div className={styles.formGroup}>
              <SingleSelectSearch
                label="Uso CFDI"
                value={formData.usoCFDI}
                onChange={(value) => setFormData(prev => ({ ...prev, usoCFDI: value }))}
                options={usoCFDIOptions}
                placeholder="Buscar uso de CFDI..."
                searchKey="label"
                displayKey="label"
                required
              />
              {errors.usoCFDI && (
                <span className={styles.error}>{errors.usoCFDI}</span>
              )}
            </div>

            {/* Método de Pago */}
            <div className={styles.formGroup}>
              <Select
                label="Método de Pago"
                value={formData.metodoPago}
                onChange={(value) => {
                  setFormData(prev => ({ ...prev, metodoPago: value }));
                  // Si cambia a PPD, limpiar forma de pago
                  if (value === 'PPD') {
                    setFormData(prev => ({ ...prev, formaPago: '' }));
                  }
                }}
                options={metodoPagoOptions}
                placeholder="Seleccionar método de pago..."
                required
              />
              {errors.metodoPago && (
                <span className={styles.error}>{errors.metodoPago}</span>
              )}
            </div>

            {/* Forma de Pago */}
            {formData.metodoPago === 'PUE' && (
              <div className={styles.formGroup}>
                <SingleSelectSearch
                  label="Forma de Pago"
                  value={formData.formaPago}
                  onChange={(value) => setFormData(prev => ({ ...prev, formaPago: value }))}
                  options={formaPagoOptions}
                  placeholder="Buscar forma de pago..."
                  searchKey="label"
                  displayKey="label"
                  required
                />
                {errors.formaPago && (
                  <span className={styles.error}>{errors.formaPago}</span>
                )}
              </div>
            )}
          </div>
        </Card>

        {/* Productos */}
        <Card title="Conceptos" className={styles.card}>
          {loadingProducts ? (
            <div className={styles.loading}>Cargando productos...</div>
          ) : (
            <InvoiceConceptsTable
              items={items}
              onChange={handleItemsChange}
              products={products}
              operationType="sale"
              showValidationErrors={true}
            />
          )}
          {errors.items && (
            <span className={styles.error}>{errors.items}</span>
          )}
        </Card>

        {/* Desglose */}
        <Card title="Desglose" className={styles.card}>
          <div className={styles.breakdown}>
            <div className={styles.breakdownRow}>
              <span className={styles.breakdownLabel}>Subtotal:</span>
              <span className={styles.breakdownValue}>{formatCurrency(subtotal)}</span>
            </div>
            <div className={styles.breakdownRow}>
              <span className={styles.breakdownLabel}>Impuestos:</span>
              <span className={styles.breakdownValue}>{formatCurrency(tax)}</span>
            </div>
            <div className={`${styles.breakdownRow} ${styles.breakdownTotal}`}>
              <span className={styles.breakdownLabel}>Total:</span>
              <span className={styles.breakdownValue}>{formatCurrency(total)}</span>
            </div>
          </div>
        </Card>

        {/* Botones de acción */}
        <div className={styles.actions}>
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              if (onBack) {
                onBack();
              } else {
                const pilaActual = navigation.obtenerPilaActual();
                if (pilaActual.length > 1) {
                  navigation.navegarAPantalla(pilaActual.length - 2);
                } else {
                  navigation.navegarAPantallaPorId('invoices-by-sales');
                }
              }
            }}
            disabled={loading}
          >
            <X size={18} />
            Cancelar
          </Button>
          <PermissionGate permission="BILLING_STAMP">
            <Button
              type="submit"
              variant="primary"
              loading={loading}
              disabled={loading || items.length === 0}
            >
              <Save size={18} />
              {isRetry ? 'Reintentar Timbrado' : 'Guardar y Timbrar'}
            </Button>
          </PermissionGate>
        </div>
      </form>

      {/* Confirmación */}
      <ConfirmDialog
        open={showConfirmDialog}
        title={isRetry ? "Reintentar Timbrado de Factura" : "Confirmar Creación de Factura"}
        message={isRetry
          ? `¿Desea reintentar el timbrado de esta factura?\n\nCliente: ${formData.customerName || 'No seleccionado'}\nTotal: ${formatCurrency(total)}\nFecha de Emisión: ${fechaEmisionOptions.find(o => o.value === formData.fechaEmision)?.label || formData.fechaEmision}\n\nLa venta ya está creada, solo se intentará timbrar la factura.`
          : `¿Está seguro que desea crear y timbrar esta factura?\n\nCliente: ${formData.customerName || 'No seleccionado'}\nTotal: ${formatCurrency(total)}\nFecha de Emisión: ${fechaEmisionOptions.find(o => o.value === formData.fechaEmision)?.label || formData.fechaEmision}`
        }
        confirmText={isRetry ? "Sí, Reintentar Timbrado" : "Sí, Crear y Timbrar"}
        cancelText="Cancelar"
        variant={isRetry ? "warning" : "info"}
        onConfirm={handleConfirmCreate}
        onCancel={() => {
          setShowConfirmDialog(false);
          // NO limpiar isRetry aquí - debe mantenerse si hay pendingSaleId
        }}
        loading={loading}
      />

      <ConfirmDialog
        open={showRetryDialog}
        title="Error al Timbrar Factura"
        message={`${lastError || 'Ocurrió un error al timbrar la factura.'}\n\nLa venta se ha creado correctamente, pero el timbrado falló. Puede reintentar el timbrado más tarde o ahora mismo.\n\n¿Desea reintentar el timbrado ahora?`}
        confirmText="Sí, Reintentar Timbrado"
        cancelText="Cancelar (Reintentar más tarde)"
        variant="warning"
        onConfirm={() => {
          setShowRetryDialog(false);
          setLoading(true);
          handleConfirmCreate();
        }}
        onCancel={() => {
          setShowRetryDialog(false);
          // NO limpiar pendingSaleId ni isRetry - mantenerlos para que el usuario pueda reintentar
          // El botón y diálogo mostrarán "Reintentar Timbrado" automáticamente
          showError(
            'Timbrado pendiente',
            'La venta y factura se crearon pero el timbrado falló. Puede volver a intentar usando el botón "Reintentar Timbrado".'
          );
        }}
        loading={loading}
      />
    </div>
  );
};

export default CreateInvoiceForm;
