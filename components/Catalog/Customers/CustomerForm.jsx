'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { ArrowLeft, Save, X, FileText } from 'lucide-react';
import Card from '../../UI/Card/Card';
import TextInput from '../../UI/TextInput/TextInput';
import Button from '../../UI/Button/Button';
import SingleSelectSearch from '../../UI/SingleSelectSearch/SingleSelectSearch';
import regimenFiscalData from '../../../lib/billing/json/c_RegimenFiscal.json';
import usoCFDIData from '../../../lib/billing/json/c_UsoCFDI.json';
import { useCustomers } from '../../../hooks/useCustomers';
import { useGlobalToast } from '../../../contexts/ToastContext';
import { useNavigationContext } from '../../MenuLayout/context/NavigationContext';
import styles from './CustomerForm.module.css';

const CustomerForm = ({ mode: propMode = 'create', customerId: propCustomerId, customerData: propCustomerData, onBack }) => {
  const navigation = useNavigationContext();
  const { createCustomer, updateCustomer } = useCustomers({ autoFetch: false });
  const { showSuccess, showError } = useGlobalToast();
  
  // Obtener props desde navegación o usar props directas
  const screenProps = navigation.getCurrentScreenProps();
  const mode = screenProps?.mode || propMode;
  const customerId = screenProps?.customerId || propCustomerId;
  const customerData = propCustomerData; // customerData normalmente viene como prop directa

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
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
    regimenFiscal: '',
    usoCFDI: '',
  });

  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [isPhoneFocused, setIsPhoneFocused] = useState(false);
  const [tipoPersona, setTipoPersona] = useState('fisica'); // Por defecto física, se puede detectar del RFC

  // Transformar datos de Régimen Fiscal al formato de SingleSelectSearch
  const regimenFiscalOptions = useMemo(() => {
    return regimenFiscalData
      .filter(r => tipoPersona === 'fisica' ? r.fisica === 'Sí' : r.moral === 'Sí')
      .map(r => ({
        value: r.id,
        label: `${r.id} - ${r.descripcion}`,
        code: r.id,
        descripcion: r.descripcion
      }));
  }, [tipoPersona]);

  // Transformar datos de Uso CFDI al formato de SingleSelectSearch
  const usoCFDIOptions = useMemo(() => {
    return usoCFDIData
      .filter(u => tipoPersona === 'fisica' ? u.aplicaParaTipoPersonaFisica === 'Sí' : u.aplicaParaTipoPersonaMoral === 'Sí')
      .map(u => ({
        value: u.id,
        label: `${u.id} - ${u.descripcion}`,
        code: u.id,
        descripcion: u.descripcion
      }));
  }, [tipoPersona]);

  // Estado para almacenar los datos del cliente cargados
  const [loadedCustomerData, setLoadedCustomerData] = useState(null);

  // Cargar datos del cliente si estamos editando y solo tenemos el ID
  useEffect(() => {
    if (mode === 'edit' && customerId && !customerData && !loadedCustomerData) {
      const fetchCustomer = async () => {
        try {
          setLoading(true);
          const response = await fetch(`/api/customers/${customerId}`);
          if (response.ok) {
            const data = await response.json();
            if (data.customer) {
              setLoadedCustomerData(data.customer);
            }
          }
        } catch (error) {
          console.error('Error al cargar cliente:', error);
          showError('Error', 'No se pudo cargar el cliente');
        } finally {
          setLoading(false);
        }
      };
      fetchCustomer();
    }
  }, [mode, customerId, customerData, loadedCustomerData, showError]);

  // Usar customerData o loadedCustomerData
  const currentCustomerData = customerData || loadedCustomerData;

  // Cargar datos del cliente si estamos editando
  useEffect(() => {
    if (mode === 'edit' && currentCustomerData) {
      // Formatear teléfono si viene con código de país
      let formattedPhone = '';
      if (currentCustomerData.phone) {
        // Extraer solo los dígitos
        const digits = currentCustomerData.phone.replace(/\D/g, '');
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
        name: currentCustomerData.name || '',
        email: currentCustomerData.email || '',
        phone: formattedPhone,
        taxId: currentCustomerData.taxId || '',
        street: currentCustomerData.street || '',
        numberExterior: currentCustomerData.numberExterior || '',
        numberInterior: currentCustomerData.numberInterior || '',
        colony: currentCustomerData.colony || '',
        betweenStreets: currentCustomerData.betweenStreets || '',
        references: currentCustomerData.references || '',
        city: currentCustomerData.city || '',
        state: currentCustomerData.state || '',
        postalCode: currentCustomerData.postalCode || '',
        regimenFiscal: currentCustomerData.regimenFiscal || '',
        usoCFDI: currentCustomerData.usoCFDI || '',
      });
    }
  }, [mode, currentCustomerData]);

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

    // Formatear código postal mientras el usuario escribe
    if (field === 'postalCode') {
      // Solo permitir números
      processedValue = value.replace(/\D/g, '');
      
      // Limitar a 5 dígitos
      if (processedValue.length > 5) {
        processedValue = processedValue.substring(0, 5);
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
      // Regex más estricto para email: debe tener dominio válido, sin espacios
      const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
      
      if (!emailRegex.test(formData.email.trim())) {
        newErrors.email = 'El email no tiene un formato válido (ej: correo@ejemplo.com)';
      }
      
      // Validar longitud máxima
      if (formData.email.trim().length > 254) {
        newErrors.email = 'El email es demasiado largo (máximo 254 caracteres)';
      }
      
      // Validar que tenga al menos un punto después del @
      const parts = formData.email.trim().split('@');
      if (parts.length !== 2 || !parts[1].includes('.')) {
        newErrors.email = 'El email debe tener un dominio válido';
      }
    }

    // Validar teléfono si se proporciona
    if (formData.phone && formData.phone.trim()) {
      // Remover espacios, guiones, paréntesis y otros caracteres de formato
      const cleanPhone = formData.phone.replace(/[\s\-\(\)]/g, '');
      
      // Debe tener exactamente 10 dígitos (formato mexicano)
      if (cleanPhone.length !== 10) {
        newErrors.phone = 'El teléfono debe tener exactamente 10 dígitos';
      } else if (!/^[1-9][0-9]{9}$/.test(cleanPhone)) {
        // Debe empezar con dígito 1-9 y tener 10 dígitos en total
        newErrors.phone = 'El teléfono debe empezar con un dígito del 1 al 9 y tener 10 dígitos';
      } else {
        // Validar que el código de área (primeros 2 dígitos) sea válido para México
        const areaCode = cleanPhone.substring(0, 2);
        const validAreaCodes = ['55', '56', '81', '33', '664', '998', '999', '777', '618', '614', '744', '993', '998', '999'];
        // Simplificado: validar que área sea de 2 dígitos y empiece con 1-9
        if (!/^[1-9][0-9]$/.test(areaCode)) {
          newErrors.phone = 'El código de área no es válido';
        }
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
      // y concatenar con código de país +52
      let cleanPhone = null;
      if (formData.phone && formData.phone.trim()) {
        cleanPhone = formData.phone.replace(/[\s\-\(\)]/g, '').trim();
        // Si tiene 10 dígitos, agregar código de país
        if (cleanPhone.length === 10) {
          cleanPhone = `+52${cleanPhone}`;
        } else if (cleanPhone.startsWith('52') && cleanPhone.length === 12) {
          // Ya tiene código de país
          cleanPhone = `+${cleanPhone}`;
        } else if (!cleanPhone.startsWith('+')) {
          // Si no empieza con +, agregarlo
          cleanPhone = `+${cleanPhone}`;
        }
      }

      const payload = {
        name: formData.name.trim(),
        email: formData.email?.trim() || null,
        phone: cleanPhone,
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
        regimenFiscal: formData.regimenFiscal?.trim() || null,
        usoCFDI: formData.usoCFDI?.trim() || null,
      };

      if (mode === 'create') {
        await createCustomer(payload);
      } else {
        await updateCustomer(customerId, payload);
      }

      // Mostrar toast de éxito
      showSuccess(
        mode === 'create' ? 'Cliente Creado' : 'Cliente Actualizado',
        mode === 'create' 
          ? 'El cliente se ha creado correctamente' 
          : 'Los cambios se han guardado correctamente'
      );

      // Disparar evento para que la lista se actualice
      window.dispatchEvent(new CustomEvent('customersUpdated'));
      
      // Volver a la lista
      if (onBack) {
        onBack();
      } else {
        // Usar navegación del contexto si no hay callback
        const pilaActual = navigation.obtenerPilaActual();
        if (pilaActual.length > 1) {
          navigation.navegarAPantalla(pilaActual.length - 2);
        } else {
          navigation.navegarAPantallaPorId('clients-main');
        }
      }
    } catch (error) {
      console.error('Error al guardar cliente:', error);
      showError('Error al guardar cliente', error.message || 'Ocurrió un error inesperado');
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
        navigation.navegarAPantallaPorId('clients-main');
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
            {mode === 'create' ? 'Nuevo Cliente' : 'Editar Cliente'}
          </h1>
          <p className={styles.subtitle}>
            {mode === 'create'
              ? 'Completa la información del nuevo cliente'
              : 'Modifica la información del cliente'}
          </p>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className={styles.form}>
        {/* Información Personal */}
        <Card title="Información Personal" className={styles.card}>
          <div className={styles.formGrid}>
            <div className={styles.formFieldFull}>
              <TextInput
                label="Nombre"
                value={formData.name}
                onChange={(value) => handleInputChange('name', value)}
                error={errors.name}
                placeholder="Ej: Juan Pérez"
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
                placeholder="Ej: juan@example.com"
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

          </div>
        </Card>

        {/* Información Fiscal */}
        <Card title="Información Fiscal" className={styles.card}>
          <div className={styles.formGrid}>
            <div className={styles.formField}>
              <TextInput
                label="RFC / Tax ID"
                value={formData.taxId}
                onChange={(value) => handleInputChange('taxId', value)}
                placeholder="Ej: ABC123456789 o XAXX010101000"
                helperText="RFC del cliente. Para público general usar: XAXX010101000"
              />
            </div>

            <div className={styles.formField}>
              <TextInput
                label="Código Postal"
                value={formData.postalCode}
                onChange={(value) => handleInputChange('postalCode', value)}
                placeholder="Ej: 12345"
                helperText="Código postal de 5 dígitos (requerido para facturación)"
                maxLength={5}
              />
            </div>

            <div className={styles.formField}>
              <SingleSelectSearch
                label="Régimen Fiscal"
                value={formData.regimenFiscal}
                onChange={(value) => handleInputChange('regimenFiscal', value)}
                options={regimenFiscalOptions}
                placeholder="Buscar régimen fiscal..."
                searchKey="label"
                displayKey="label"
                helperText="Régimen fiscal según el SAT (requerido para facturación)"
                required
              />
            </div>

            <div className={styles.formField}>
              <SingleSelectSearch
                label="Uso CFDI"
                value={formData.usoCFDI}
                onChange={(value) => handleInputChange('usoCFDI', value)}
                options={usoCFDIOptions}
                placeholder="Buscar uso de CFDI..."
                searchKey="label"
                displayKey="label"
                helperText="Uso del CFDI según el SAT (requerido para facturación)"
                required
              />
            </div>
          </div>
        </Card>

        {/* Domicilio */}
        <Card title="Domicilio" className={styles.card}>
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

        {/* Actions */}
        <div className={styles.actions}>
          <Button type="button" variant="outline" onClick={handleCancel} disabled={loading}>
            <X size={16} />
            Cancelar
          </Button>

          <Button type="submit" variant="primary" disabled={loading}>
            <Save size={16} />
            {loading ? 'Guardando...' : mode === 'create' ? 'Crear Cliente' : 'Guardar Cambios'}
          </Button>
        </div>
      </form>
    </div>
  );
};

export default CustomerForm;

