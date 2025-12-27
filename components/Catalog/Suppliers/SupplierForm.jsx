'use client';

import React, { useState, useEffect } from 'react';
import { ArrowLeft, Save, X } from 'lucide-react';
import Card from '../../UI/Card/Card';
import TextInput from '../../UI/TextInput/TextInput';
import Button from '../../UI/Button/Button';
import { useSuppliers } from '../../../hooks/useSuppliers';
import { useGlobalToast } from '../../../contexts/ToastContext';
import { useNavigationContext } from '../../MenuLayout/context/NavigationContext';
import styles from './SupplierForm.module.css';

const SupplierForm = ({ mode: propMode = 'create', supplierId: propSupplierId, supplierData: propSupplierData, onBack }) => {
  const navigation = useNavigationContext();
  const { createSupplier, updateSupplier } = useSuppliers({ autoFetch: false });
  const { showSuccess, showError } = useGlobalToast();
  
  // Obtener props desde navegación o usar props directas
  const screenProps = navigation.getCurrentScreenProps();
  const mode = screenProps?.mode || propMode;
  const supplierId = screenProps?.supplierId || propSupplierId;
  const supplierData = propSupplierData; // supplierData normalmente viene como prop directa

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    contactName: '',
    taxId: '',
    street: '',
    numberExterior: '',
    numberInterior: '',
    colony: '',
    betweenStreets: '',
    references: '',
    city: '',
    state: '',
    postalCode: '',
    website: '',
    paymentTerms: '',
    notes: '',
    status: 'ACTIVE',
  });

  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [isPhoneFocused, setIsPhoneFocused] = useState(false);

  // Estado para almacenar los datos del proveedor cargados
  const [loadedSupplierData, setLoadedSupplierData] = useState(null);

  // Cargar datos del proveedor si estamos editando y solo tenemos el ID
  useEffect(() => {
    if (mode === 'edit' && supplierId && !supplierData && !loadedSupplierData) {
      const fetchSupplier = async () => {
        try {
          setLoading(true);
          const response = await fetch(`/api/suppliers/${supplierId}`);
          if (response.ok) {
            const data = await response.json();
            if (data.supplier) {
              setLoadedSupplierData(data.supplier);
            }
          }
        } catch (error) {
          console.error('Error al cargar proveedor:', error);
          showError('Error', 'No se pudo cargar el proveedor');
        } finally {
          setLoading(false);
        }
      };
      fetchSupplier();
    }
  }, [mode, supplierId, supplierData, loadedSupplierData, showError]);

  // Usar supplierData o loadedSupplierData
  const currentSupplierData = supplierData || loadedSupplierData;

  // Cargar datos del proveedor si estamos editando
  useEffect(() => {
    if (mode === 'edit' && currentSupplierData) {
      // Formatear teléfono si viene con código de país
      let formattedPhone = '';
      if (currentSupplierData.phone) {
        // Extraer solo los dígitos
        const digits = currentSupplierData.phone.replace(/\D/g, '');
        // Si tiene código de país +52, extraer solo los 10 últimos dígitos
        if (digits.startsWith('52') && digits.length === 12) {
          formattedPhone = digits.substring(2); // Quitar el 52
        } else if (digits.length === 10) {
          formattedPhone = digits;
        } else {
          formattedPhone = digits.substring(digits.length - 10); // Tomar últimos 10 dígitos
        }
        // Formatear el teléfono
        if (formattedPhone.length === 10) {
          formattedPhone = `(${formattedPhone.substring(0, 2)}) ${formattedPhone.substring(2, 6)}-${formattedPhone.substring(6)}`;
        }
      }

      setFormData({
        name: currentSupplierData.name || '',
        email: currentSupplierData.email || '',
        phone: formattedPhone,
        contactName: currentSupplierData.contactName || '',
        taxId: currentSupplierData.taxId || '',
        street: currentSupplierData.street || '',
        numberExterior: currentSupplierData.numberExterior || '',
        numberInterior: currentSupplierData.numberInterior || '',
        colony: currentSupplierData.colony || '',
        betweenStreets: currentSupplierData.betweenStreets || '',
        references: currentSupplierData.references || '',
        city: currentSupplierData.city || '',
        state: currentSupplierData.state || '',
        postalCode: currentSupplierData.postalCode || '',
        website: currentSupplierData.website || '',
        paymentTerms: currentSupplierData.paymentTerms || '',
        notes: currentSupplierData.notes || '',
        status: currentSupplierData.status || 'ACTIVE',
      });
    }
  }, [mode, currentSupplierData]);

  const handleInputChange = (field, value) => {
    let processedValue = value;

    // Formatear teléfono mientras el usuario escribe
    if (field === 'phone') {
      // Solo permitir números
      processedValue = value.replace(/\D/g, '');

      // Limitar a 10 dígitos
      if (processedValue.length > 10) {
        processedValue = processedValue.substring(0, 10);
      }

      // Formatear con paréntesis y guiones: (55) 1234-5678
      if (processedValue.length > 6) {
        processedValue = `(${processedValue.substring(0, 2)}) ${processedValue.substring(2, 6)}-${processedValue.substring(6)}`;
      } else if (processedValue.length > 2) {
        processedValue = `(${processedValue.substring(0, 2)}) ${processedValue.substring(2)}`;
      } else if (processedValue.length > 0) {
        processedValue = `(${processedValue}`;
      }
    }

    setFormData((prev) => ({
      ...prev,
      [field]: processedValue,
    }));

    // Limpiar error del campo
    if (errors[field]) {
      setErrors((prev) => ({
        ...prev,
        [field]: null,
      }));
    }
  };

  const validateForm = () => {
    const newErrors = {};

    // Validar nombre (requerido)
    if (!formData.name.trim()) {
      newErrors.name = 'El nombre es requerido';
    }

    // Validar formato de email si se proporciona
    if (formData.email && formData.email.trim()) {
      const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;

      if (!emailRegex.test(formData.email.trim())) {
        newErrors.email = 'El email no tiene un formato válido (ej: correo@ejemplo.com)';
      }

      if (formData.email.trim().length > 254) {
        newErrors.email = 'El email es demasiado largo (máximo 254 caracteres)';
      }

      const parts = formData.email.trim().split('@');
      if (parts.length !== 2 || !parts[1].includes('.')) {
        newErrors.email = 'El email debe tener un dominio válido';
      }
    }

    // Validar teléfono si se proporciona
    if (formData.phone && formData.phone.trim()) {
      const cleanPhone = formData.phone.replace(/[\s\-\(\)]/g, '');

      if (cleanPhone.length !== 10) {
        newErrors.phone = 'El teléfono debe tener exactamente 10 dígitos';
      } else if (!/^[1-9][0-9]{9}$/.test(cleanPhone)) {
        newErrors.phone = 'El teléfono debe empezar con un dígito del 1 al 9 y tener 10 dígitos';
      }
    }

    // Validar website si se proporciona
    if (formData.website && formData.website.trim()) {
      try {
        const url = new URL(formData.website.trim().startsWith('http') ? formData.website.trim() : `https://${formData.website.trim()}`);
        if (!url.hostname) {
          newErrors.website = 'El sitio web no tiene un formato válido';
        }
      } catch {
        newErrors.website = 'El sitio web no tiene un formato válido (ej: ejemplo.com)';
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    try {
      setLoading(true);

      // Limpiar teléfono (remover espacios y caracteres especiales para guardar)
      let cleanPhone = null;
      if (formData.phone && formData.phone.trim()) {
        cleanPhone = formData.phone.replace(/[\s\-\(\)]/g, '').trim();
        if (cleanPhone.length === 10) {
          cleanPhone = `+52${cleanPhone}`;
        } else if (cleanPhone.startsWith('52') && cleanPhone.length === 12) {
          cleanPhone = `+${cleanPhone}`;
        } else if (!cleanPhone.startsWith('+')) {
          cleanPhone = `+${cleanPhone}`;
        }
      }

      const payload = {
        name: formData.name.trim(),
        email: formData.email?.trim() || null,
        phone: cleanPhone,
        contactName: formData.contactName?.trim() || null,
        taxId: formData.taxId?.trim() || null,
        street: formData.street?.trim() || null,
        numberExterior: formData.numberExterior?.trim() || null,
        numberInterior: formData.numberInterior?.trim() || null,
        colony: formData.colony?.trim() || null,
        betweenStreets: formData.betweenStreets?.trim() || null,
        references: formData.references?.trim() || null,
        city: formData.city?.trim() || null,
        state: formData.state?.trim() || null,
        postalCode: formData.postalCode?.trim() || null,
        website: formData.website?.trim() || null,
        paymentTerms: formData.paymentTerms?.trim() || null,
        notes: formData.notes?.trim() || null,
        status: 'ACTIVE', // Siempre activo por defecto
      };

      if (mode === 'create') {
        await createSupplier(payload);
      } else {
        // En modo edición, no enviar el status para mantener el actual
        // El status solo se cambia desde la lista o desde otra acción
        const { status, ...updatePayload } = payload;
        await updateSupplier(supplierId, updatePayload);
      }

      // Mostrar toast de éxito
      showSuccess(
        mode === 'create' ? 'Proveedor Creado' : 'Proveedor Actualizado',
        mode === 'create' 
          ? 'El proveedor se ha creado correctamente' 
          : 'Los cambios se han guardado correctamente'
      );

      // Disparar evento para que la lista se actualice
      window.dispatchEvent(new CustomEvent('suppliersUpdated'));
      
      // Volver a la lista
      if (onBack) {
        onBack();
      } else {
        // Usar navegación del contexto si no hay callback
        const pilaActual = navigation.obtenerPilaActual();
        if (pilaActual.length > 1) {
          navigation.navegarAPantalla(pilaActual.length - 2);
        } else {
          navigation.navegarAPantallaPorId('suppliers');
        }
      }
    } catch (error) {
      console.error('Error al guardar proveedor:', error);
      showError('Error al guardar proveedor', error.message || 'Ocurrió un error inesperado');
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    if (onBack) {
      onBack();
    } else {
      // Usar navegación del contexto si no hay callback
      const pilaActual = navigation.obtenerPilaActual();
      if (pilaActual.length > 1) {
        navigation.navegarAPantalla(pilaActual.length - 2);
      } else {
        navigation.navegarAPantallaPorId('suppliers');
      }
    }
  };

  return (
    <div className={styles.container}>
      {/* Header */}
      <div className={styles.header}>
        <button onClick={handleCancel} className={styles.backButton} title="Volver a la lista">
          <ArrowLeft size={20} />
        </button>
        <div className={styles.titleSection}>
          <h1 className={styles.title}>
            {mode === 'create' ? 'Nuevo Proveedor' : 'Editar Proveedor'}
          </h1>
          <p className={styles.subtitle}>
            {mode === 'create'
              ? 'Completa la información del nuevo proveedor'
              : 'Modifica la información del proveedor'}
          </p>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className={styles.form}>
        {/* Información Básica */}
        <Card title="Información Básica" className={styles.card}>
          <div className={styles.formGrid}>
            <div className={styles.formFieldFull}>
              <TextInput
                label="Nombre del Proveedor"
                value={formData.name}
                onChange={(value) => handleInputChange('name', value)}
                error={errors.name}
                placeholder="Ej: Distribuidora ABC S.A. de C.V."
                required
              />
            </div>

            <div className={styles.formField}>
              <TextInput
                label="Email"
                type="email"
                value={formData.email}
                onChange={(value) => handleInputChange('email', value)}
                error={errors.email}
                placeholder="Ej: contacto@proveedor.com"
              />
            </div>

            <div className={styles.formField}>
              <div className={styles.phoneInputContainer}>
                <div className={styles.phoneInputWrapper}>
                  <span className={styles.countryCodeBadge}>+52</span>
                  <input
                    type="tel"
                    className={`${styles.phoneInput} ${errors.phone ? styles.phoneInputError : ''}`}
                    value={formData.phone}
                    onChange={(e) => handleInputChange('phone', e.target.value)}
                    onFocus={(e) => {
                      setIsPhoneFocused(true);
                      e.target.parentElement.classList.add(styles.focused);
                    }}
                    onBlur={(e) => {
                      setIsPhoneFocused(false);
                      e.target.parentElement.classList.remove(styles.focused);
                    }}
                    placeholder="(55) 1234-5678"
                    maxLength={15}
                  />
                </div>
                <label className={`${styles.phoneLabel} ${(formData.phone || isPhoneFocused) ? styles.phoneLabelFloating : ''} ${errors.phone ? styles.phoneLabelError : ''}`}>
                  Teléfono
                </label>
              </div>
              {errors.phone && (
                <div className={styles.phoneErrorText}>{errors.phone}</div>
              )}
            </div>

            <div className={styles.formField}>
              <TextInput
                label="Nombre de Contacto"
                value={formData.contactName}
                onChange={(value) => handleInputChange('contactName', value)}
                placeholder="Ej: Juan Pérez"
              />
            </div>

            <div className={styles.formField}>
              <TextInput
                label="RFC / Tax ID"
                value={formData.taxId}
                onChange={(value) => handleInputChange('taxId', value)}
                placeholder="Ej: ABC123456789"
              />
            </div>
          </div>
        </Card>

        {/* Domicilio Fiscal */}
        <Card title="Domicilio Fiscal" className={styles.card}>
          <div className={styles.formGrid}>
            <div className={styles.formFieldFull}>
              <TextInput
                label="Calle"
                value={formData.street}
                onChange={(value) => handleInputChange('street', value)}
                placeholder="Ej: Avenida Principal"
              />
            </div>

            <div className={styles.formField}>
              <TextInput
                label="Número Exterior"
                value={formData.numberExterior}
                onChange={(value) => handleInputChange('numberExterior', value)}
                placeholder="Ej: 123"
              />
            </div>

            <div className={styles.formField}>
              <TextInput
                label="Número Interior"
                value={formData.numberInterior}
                onChange={(value) => handleInputChange('numberInterior', value)}
                placeholder="Ej: Apto 4B (opcional)"
              />
            </div>

            <div className={styles.formFieldFull}>
              <TextInput
                label="Colonia"
                value={formData.colony}
                onChange={(value) => handleInputChange('colony', value)}
                placeholder="Ej: Colonia Centro"
              />
            </div>

            <div className={styles.formField}>
              <TextInput
                label="Entre Calles"
                value={formData.betweenStreets}
                onChange={(value) => handleInputChange('betweenStreets', value)}
                placeholder="Ej: Calle 1 y Calle 2 (opcional)"
              />
            </div>

            <div className={styles.formField}>
              <TextInput
                label="Ciudad"
                value={formData.city}
                onChange={(value) => handleInputChange('city', value)}
                placeholder="Ej: Ciudad de México"
              />
            </div>

            <div className={styles.formField}>
              <TextInput
                label="Estado"
                value={formData.state}
                onChange={(value) => handleInputChange('state', value)}
                placeholder="Ej: CDMX"
              />
            </div>

            <div className={styles.formField}>
              <TextInput
                label="Código Postal"
                value={formData.postalCode}
                onChange={(value) => handleInputChange('postalCode', value)}
                placeholder="Ej: 12345"
              />
            </div>

            <div className={styles.formFieldFull}>
              <TextInput
                label="Referencias"
                value={formData.references}
                onChange={(value) => handleInputChange('references', value)}
                placeholder="Ej: Cerca del parque, edificio azul (opcional)"
              />
            </div>
          </div>
        </Card>

        {/* Información Adicional */}
        <Card title="Información Adicional" className={styles.card}>
          <div className={styles.formGrid}>
            <div className={styles.formField}>
              <TextInput
                label="Sitio Web"
                type="url"
                value={formData.website}
                onChange={(value) => handleInputChange('website', value)}
                error={errors.website}
                placeholder="Ej: www.proveedor.com"
              />
            </div>

            <div className={styles.formField}>
              <TextInput
                label="Términos de Pago"
                value={formData.paymentTerms}
                onChange={(value) => handleInputChange('paymentTerms', value)}
                placeholder="Ej: 30 días, contado, etc."
              />
            </div>

            <div className={styles.formFieldFull}>
              <TextInput
                label="Notas"
                value={formData.notes}
                onChange={(value) => handleInputChange('notes', value)}
                placeholder="Información adicional sobre el proveedor (opcional)"
                multiline
                rows={3}
              />
            </div>
          </div>
        </Card>

        {/* Actions */}
        <div className={styles.actions}>
          <Button type="button" variant="outline" onClick={handleCancel} disabled={loading}>
            <X size={16} />
            Cancelar
          </Button>

          <Button type="submit" variant="primary" disabled={loading}>
            <Save size={16} />
            {loading ? 'Guardando...' : mode === 'create' ? 'Crear Proveedor' : 'Guardar Cambios'}
          </Button>
        </div>
      </form>
    </div>
  );
};

export default SupplierForm;

