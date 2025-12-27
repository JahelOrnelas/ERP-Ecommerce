'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { ArrowLeft, Save, X, Calendar, FileText } from 'lucide-react';
import Card from '../../UI/Card/Card';
import TextInput from '../../UI/TextInput/TextInput';
import Button from '../../UI/Button/Button';
import SupplierSearchInput from '../../UI/SupplierSearchInput/SupplierSearchInput';
import TicketsConceptOptimized from '../../TicketsConcept/TicketsConceptOptimized';
import { usePurchases } from '../../../hooks/usePurchases';
import { useProducts } from '../../../hooks/useProducts';
import { useUser } from '../../../contexts/UserContext';
import { useGlobalToast } from '../../../contexts/ToastContext';
import styles from './PurchasesForm.module.css';

const PurchasesForm = ({ onBack }) => {
  const { createPurchase } = usePurchases({ autoFetch: false });
  const { products, loading: loadingProducts } = useProducts({ autoFetch: true });
  const { activeBranch } = useUser();
  const { showSuccess, showError } = useGlobalToast();

  // Obtener sucursal activa del contexto
  const currentBranchId = activeBranch?.id || '';

  const [formData, setFormData] = useState({
    supplierId: '',
    supplierName: '',
    branchId: currentBranchId,
    purchaseDate: new Date().toISOString().slice(0, 10), // Fecha actual por defecto
    purchaseNumber: '', // Se generará automáticamente
  });

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  // Actualizar branchId cuando cambia la sucursal activa
  useEffect(() => {
    if (activeBranch?.id && !formData.branchId) {
      setFormData(prev => ({
        ...prev,
        branchId: activeBranch.id
      }));
    }
  }, [activeBranch?.id, formData.branchId]);

  // Manejar cambio de fecha
  const handleDateChange = (value) => {
    setFormData(prev => ({
      ...prev,
      purchaseDate: value
    }));
  };

  // Manejar selección de proveedor
  const handleSupplierSelect = (supplier) => {
    if (supplier) {
      setFormData(prev => ({
        ...prev,
        supplierId: supplier.id,
        supplierName: supplier.name
      }));
      setErrors(prev => ({ ...prev, supplierId: '' }));
    } else {
      // Si se limpia el proveedor
      setFormData(prev => ({
        ...prev,
        supplierId: '',
        supplierName: ''
      }));
      setErrors(prev => ({ ...prev, supplierId: '' }));
    }
  };

  // Manejar cambios en los items de TicketsConcept
  const handleItemsChange = useCallback((newItems) => {
    setItems(newItems);
  }, []);

  // Calcular totales
  const calculateTotals = useCallback(() => {
    // Sumar subtotales de cada item (ya calculados en cada fila)
    const subtotal = items.reduce((sum, item) => {
      return sum + (item.subtotal || 0);
    }, 0);

    // Sumar impuestos de cada item (ya calculados en cada fila)
    const tax = items.reduce((sum, item) => {
      return sum + (item.impuesto || 0);
    }, 0);

    // El total es subtotal + impuestos
    const total = subtotal + tax;

    return { subtotal, tax, total };
  }, [items]);

  const { subtotal, tax, total } = calculateTotals();

  // Validar formulario
  const validateForm = () => {
    const newErrors = {};

    if (!formData.supplierId) {
      newErrors.supplierId = 'El proveedor es requerido';
    }

    if (!formData.purchaseDate) {
      newErrors.purchaseDate = 'La fecha es requerida';
    }

    if (!items || items.length === 0) {
      newErrors.items = 'Debe agregar al menos un producto';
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

    setLoading(true);

    try {
      const purchasePayload = {
        supplierId: formData.supplierId,
        branchId: formData.branchId,
        purchaseDate: formData.purchaseDate,
        items: items.map(item => ({
          productId: item.productId || null,
          sku: item.sku || '',
          name: item.name,
          qty: item.kilos || item.quantity,
          price: item.unitPrice,
        })),
      };

      await createPurchase(purchasePayload);
      
      // Mostrar toast de éxito
      showSuccess('Compra Creada', 'La compra se ha registrado correctamente');

      // Volver a la lista
      onBack();
    } catch (error) {
      console.error('Error al guardar compra:', error);
      showError('Error al guardar compra', error.message || 'Ocurrió un error inesperado');
    } finally {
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

  return (
    <div className={styles.container}>
      {/* Header */}
      <div className={styles.header}>
        <button
          onClick={onBack}
          className={styles.backButton}
          type="button"
        >
          <ArrowLeft size={20} />
          Volver
        </button>
        <h1 className={styles.title}>
          Nueva Compra
        </h1>
      </div>

      <form onSubmit={handleSubmit} className={styles.form}>
        {/* Información General */}
        <Card title="Información General" className={styles.card}>
          <div className={styles.formGrid}>
            {/* Proveedor */}
            <div className={styles.formGroup}>
              <SupplierSearchInput
                label="Proveedor"
                value={formData.supplierName}
                onChange={(value) => setFormData(prev => ({ ...prev, supplierName: value }))}
                onSupplierSelect={handleSupplierSelect}
                placeholder="Escribe al menos 3 caracteres (F2)..."
                required
              />
              {errors.supplierId && (
                <span className={styles.error}>{errors.supplierId}</span>
              )}
            </div>

            {/* Fecha */}
            <div className={styles.formGroup}>
              <TextInput
                label="Fecha de Compra"
                value={formData.purchaseDate}
                onChange={handleDateChange}
                type="date"
                icon={Calendar}
                required
              />
              {errors.purchaseDate && (
                <span className={styles.error}>{errors.purchaseDate}</span>
              )}
            </div>

            {/* Folio (readonly si existe) */}
            {formData.purchaseNumber && (
              <div className={styles.formGroup}>
                <TextInput
                  label="Folio"
                  value={formData.purchaseNumber}
                  icon={FileText}
                  disabled
                />
              </div>
            )}
          </div>
        </Card>

        {/* Productos */}
        <Card title="Productos" className={styles.card}>
          {loadingProducts ? (
            <div className={styles.loading}>Cargando productos...</div>
          ) : (
            <TicketsConceptOptimized
              items={items}
              onChange={handleItemsChange}
              products={products}
              operationType="purchase"
              showValidationErrors={false}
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
            onClick={onBack}
            disabled={loading}
          >
            <X size={18} />
            Cancelar
          </Button>
          <Button
            type="submit"
            variant="primary"
            loading={loading}
            disabled={loading || items.length === 0}
          >
            <Save size={18} />
            Guardar Compra
          </Button>
        </div>
      </form>
    </div>
  );
};

export default PurchasesForm;

