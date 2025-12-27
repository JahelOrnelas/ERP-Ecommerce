'use client';

import React, { useState, useEffect } from 'react';
import { ArrowLeft, Save, AlertCircle, Info, Globe, Palette, Building2, User, Mail, Phone, CheckCircle, X } from 'lucide-react';
import Card from '../../UI/Card/Card';
import TextInput from '../../UI/TextInput/TextInput';
import Button from '../../UI/Button/Button';
import Select from '../../UI/Select/Select';
import Alert from '../../UI/Alert/Alert';
import FileBox from '../../UI/FileBox/FileBox';
import { usePlans } from '../../../hooks/usePlans';
import { useTenants } from '../../../hooks/useTenants';
import { useGlobalToast } from '../../../contexts/ToastContext';
import styles from './TenantForm.module.css';

const TenantForm = ({ tenant, onBack, onSave }) => {
  const { plans, loading: plansLoading, fetchPlans } = usePlans({ autoFetch: true });
  const { createTenant, updateTenant, loading: tenantsLoading } = useTenants({ autoFetch: false });
  const { showSuccess, showError: showToastError } = useGlobalToast();
  
  const isEditing = !!tenant;
  
  // Estados del formulario
  const [formData, setFormData] = useState({
    // Información básica
    name: '',
    companyName: '',
    ownerDisplayName: '',
    ownerEmail: '',
    ownerPhone: '',
    
    // Plan y permisos
    planId: '',
    isLifetimePlan: false,
    hasUnlimitedAccess: false,
    
    // Branding
    pageTitle: '',
    faviconUrl: '',
    logoUrl: '',
    primaryColor: '#0ea5e9',
    secondaryColor: '#64748b',
    
    // Catálogo online
    subdomain: ''
  });

  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [showErrorAlert, setShowErrorAlert] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [subdomainAvailable, setSubdomainAvailable] = useState(null);
  const [checkingSubdomain, setCheckingSubdomain] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingFavicon, setUploadingFavicon] = useState(false);
  const [pendingLogoFile, setPendingLogoFile] = useState(null);
  const [pendingFaviconFile, setPendingFaviconFile] = useState(null);

  // Cargar datos del tenant si estamos editando
  useEffect(() => {
    if (tenant) {
      // Cargar datos completos del tenant
      const loadTenantData = async () => {
        try {
          const response = await fetch(`/api/tenants/${tenant.id}`);
          if (response.ok) {
            const data = await response.json();
            const tenantData = data.tenant;
            
            // Obtener suscripción activa
            const subResponse = await fetch(`/api/subscriptions?tenantId=${tenant.id}`);
            let activeSubscription = null;
            if (subResponse.ok) {
              const subData = await subResponse.json();
              activeSubscription = subData.subscriptions?.find(s => s.status === 'ACTIVE');
            }
            
            setFormData({
              name: tenantData.name || '',
              companyName: tenantData.name || '',
              ownerDisplayName: tenantData.owner?.displayName || '',
              ownerEmail: tenantData.owner?.email || '',
              ownerPhone: '',
              planId: activeSubscription?.planId || '',
              isLifetimePlan: activeSubscription?.isLifetime || false,
              hasUnlimitedAccess: tenantData.hasUnlimitedAccess || false,
              pageTitle: tenantData.branding?.pageTitle || '',
              faviconUrl: tenantData.branding?.faviconUrl || '',
              logoUrl: tenantData.branding?.logoUrl || '',
              primaryColor: tenantData.branding?.primaryColor || '#0ea5e9',
              secondaryColor: tenantData.branding?.secondaryColor || '#64748b',
              subdomain: tenantData.onlineCatalog?.subdomain || ''
            });
          }
        } catch (error) {
          console.error('Error loading tenant data:', error);
        }
      };
      
      loadTenantData();
    }
  }, [tenant]);

  // Validar subdominio en tiempo real
  useEffect(() => {
    if (formData.subdomain && formData.subdomain.length > 0) {
      const timeoutId = setTimeout(() => {
        checkSubdomainAvailability(formData.subdomain);
      }, 500);
      
      return () => clearTimeout(timeoutId);
    } else {
      setSubdomainAvailable(null);
    }
  }, [formData.subdomain]);

  const checkSubdomainAvailability = async (subdomain) => {
    if (!subdomain || subdomain.length < 3) {
      setSubdomainAvailable(null);
      return;
    }

    // Validar formato
    const subdomainRegex = /^[a-z0-9-]+$/;
    if (!subdomainRegex.test(subdomain)) {
      setSubdomainAvailable(false);
      return;
    }

    setCheckingSubdomain(true);
    try {
      // Si estamos editando y el subdominio no cambió, está disponible
      if (isEditing && tenant?.onlineCatalog?.subdomain === subdomain) {
        setSubdomainAvailable(true);
        return;
      }

      const response = await fetch('/api/online-catalog/check-subdomain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subdomain })
      });
      if (response.ok) {
        const data = await response.json();
        setSubdomainAvailable(data.available);
      } else {
        setSubdomainAvailable(false);
      }
    } catch (error) {
      console.error('Error checking subdomain:', error);
      setSubdomainAvailable(false);
    } finally {
      setCheckingSubdomain(false);
    }
  };

  // Manejar cambios en campos
  const handleInputChange = (field, value) => {
    // Normalizar subdominio a lowercase
    if (field === 'subdomain') {
      value = value.toLowerCase().replace(/[^a-z0-9-]/g, '');
    }
    
    setFormData(prev => ({ ...prev, [field]: value }));
    
    // Limpiar error del campo
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: null }));
    }
  };

  // Manejar selección de logo (puede ser para crear o editar)
  const handleLogoFileSelect = async (file) => {
    if (isEditing) {
      // Si estamos editando, subir inmediatamente
      await handleUploadLogo(file);
    } else {
      // Si estamos creando, guardar el archivo para subirlo después
      setPendingLogoFile(file);
      // Crear preview temporal
      const url = URL.createObjectURL(file);
      setFormData(prev => ({ ...prev, logoUrl: url }));
    }
  };

  // Manejar upload de logo (solo cuando está editando)
  const handleUploadLogo = async (file) => {
    try {
      setUploadingLogo(true);
      setErrorMessage('');

      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch(`/api/admin/tenants/${tenant.id}/branding/upload-logo`, {
        method: 'POST',
        body: formData
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al subir el logo');
      }

      setFormData(prev => ({ ...prev, logoUrl: data.url }));
      setPendingLogoFile(null);
    } catch (error) {
      console.error('Error subiendo logo:', error);
      setErrorMessage(error.message || 'Error al subir el logo');
    } finally {
      setUploadingLogo(false);
    }
  };

  // Manejar selección de favicon (puede ser para crear o editar)
  const handleFaviconFileSelect = async (file) => {
    if (isEditing) {
      // Si estamos editando, subir inmediatamente
      await handleUploadFavicon(file);
    } else {
      // Si estamos creando, guardar el archivo para subirlo después
      setPendingFaviconFile(file);
      // Crear preview temporal
      const url = URL.createObjectURL(file);
      setFormData(prev => ({ ...prev, faviconUrl: url }));
    }
  };

  // Manejar upload de favicon (solo cuando está editando)
  const handleUploadFavicon = async (file) => {
    try {
      setUploadingFavicon(true);
      setErrorMessage('');

      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch(`/api/admin/tenants/${tenant.id}/branding/upload-favicon`, {
        method: 'POST',
        body: formData
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al subir el favicon');
      }

      setFormData(prev => ({ ...prev, faviconUrl: data.url }));
      setPendingFaviconFile(null);
    } catch (error) {
      console.error('Error subiendo favicon:', error);
      setErrorMessage(error.message || 'Error al subir el favicon');
    } finally {
      setUploadingFavicon(false);
    }
  };

  // Validar formulario
  const validateForm = () => {
    const newErrors = {};

    // Validaciones básicas
    if (!formData.name.trim()) {
      newErrors.name = 'El nombre de la empresa es requerido';
    }
    if (!formData.companyName.trim()) {
      newErrors.companyName = 'El nombre de la empresa es requerido';
    }
    if (!formData.ownerDisplayName.trim()) {
      newErrors.ownerDisplayName = 'El nombre del dueño es requerido';
    }
    if (!formData.ownerEmail.trim()) {
      newErrors.ownerEmail = 'El correo del dueño es requerido';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.ownerEmail)) {
      newErrors.ownerEmail = 'El correo no tiene un formato válido';
    }

    // Validar subdominio si se proporciona
    if (formData.subdomain) {
      const subdomainRegex = /^[a-z0-9-]+$/;
      if (!subdomainRegex.test(formData.subdomain)) {
        newErrors.subdomain = 'El subdominio solo puede contener letras minúsculas, números y guiones';
      } else if (subdomainAvailable === false) {
        newErrors.subdomain = 'Este subdominio ya está en uso';
      } else if (checkingSubdomain) {
        newErrors.subdomain = 'Verificando disponibilidad...';
      }
    }

    // Validar URLs de imágenes (acepta URLs completas o rutas relativas)
    if (formData.faviconUrl && formData.faviconUrl.trim()) {
      const faviconUrl = formData.faviconUrl.trim();
      // Acepta URLs completas (http/https) o rutas relativas (que empiezan con /)
      const isValidUrl = /^https?:\/\/.+/.test(faviconUrl) || /^\/.+/.test(faviconUrl);
      if (!isValidUrl) {
        newErrors.faviconUrl = 'Debe ser una URL completa (https://...) o una ruta relativa (/uploads/...)';
      }
    }
    
    if (formData.logoUrl && formData.logoUrl.trim()) {
      const logoUrl = formData.logoUrl.trim();
      // Acepta URLs completas (http/https) o rutas relativas (que empiezan con /)
      const isValidUrl = /^https?:\/\/.+/.test(logoUrl) || /^\/.+/.test(logoUrl);
      if (!isValidUrl) {
        newErrors.logoUrl = 'Debe ser una URL completa (https://...) o una ruta relativa (/uploads/...)';
      }
    }

    // Validar colores hex
    if (formData.primaryColor && !/^#[0-9A-Fa-f]{6}$/.test(formData.primaryColor)) {
      newErrors.primaryColor = 'El color debe estar en formato hexadecimal (#RRGGBB)';
    }
    if (formData.secondaryColor && !/^#[0-9A-Fa-f]{6}$/.test(formData.secondaryColor)) {
      newErrors.secondaryColor = 'El color debe estar en formato hexadecimal (#RRGGBB)';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Manejar envío del formulario
  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!validateForm()) {
      setShowErrorAlert(true);
      setErrorMessage('Por favor, corrige los errores en el formulario');
      return;
    }

    setSaving(true);
    setShowErrorAlert(false);
    setErrorMessage('');

    try {
      // Limpiar URLs temporales si hay archivos pendientes
      let finalLogoUrl = formData.logoUrl;
      let finalFaviconUrl = formData.faviconUrl;
      
      // Si hay URLs temporales (object URLs), limpiarlas
      if (finalLogoUrl && finalLogoUrl.startsWith('blob:')) {
        finalLogoUrl = undefined;
      }
      if (finalFaviconUrl && finalFaviconUrl.startsWith('blob:')) {
        finalFaviconUrl = undefined;
      }

      const payload = {
        name: formData.name,
        companyName: formData.companyName,
        ownerDisplayName: formData.ownerDisplayName,
        ownerEmail: formData.ownerEmail,
        ownerPhone: formData.ownerPhone || undefined,
        status: isEditing ? undefined : 'ACTIVE', // Al crear siempre es ACTIVE, al editar no se cambia desde aquí
        hasUnlimitedAccess: formData.hasUnlimitedAccess,
        planId: formData.planId || undefined,
        isLifetimePlan: formData.planId ? formData.isLifetimePlan : false,
        branding: {
          pageTitle: formData.pageTitle || undefined,
          faviconUrl: finalFaviconUrl || undefined,
          logoUrl: finalLogoUrl || undefined,
          primaryColor: formData.primaryColor,
          secondaryColor: formData.secondaryColor
        },
        subdomain: formData.subdomain || undefined
      };

      let createdTenantId = null;
      
      if (isEditing) {
        const updated = await updateTenant(tenant.id, payload);
        createdTenantId = tenant.id;
      } else {
        const created = await createTenant(payload);
        // El hook retorna el tenant completo
        createdTenantId = created?.id || created?.tenant?.id;
      }

      // Si hay archivos pendientes y se creó/actualizó el tenant, subirlos ahora
      if (createdTenantId) {
        if (pendingLogoFile) {
          try {
            const formDataUpload = new FormData();
            formDataUpload.append('file', pendingLogoFile);

            const response = await fetch(`/api/admin/tenants/${createdTenantId}/branding/upload-logo`, {
              method: 'POST',
              body: formDataUpload
            });

            if (response.ok) {
              const data = await response.json();
              // Actualizar el tenant con la URL del logo
              await updateTenant(createdTenantId, {
                branding: {
                  ...payload.branding,
                  logoUrl: data.url
                }
              });
            }
          } catch (error) {
            console.error('Error subiendo logo después de crear tenant:', error);
          }
        }

        if (pendingFaviconFile) {
          try {
            const formDataUpload = new FormData();
            formDataUpload.append('file', pendingFaviconFile);

            const response = await fetch(`/api/admin/tenants/${createdTenantId}/branding/upload-favicon`, {
              method: 'POST',
              body: formDataUpload
            });

            if (response.ok) {
              const data = await response.json();
              // Actualizar el tenant con la URL del favicon
              await updateTenant(createdTenantId, {
                branding: {
                  ...payload.branding,
                  faviconUrl: data.url
                }
              });
            }
          } catch (error) {
            console.error('Error subiendo favicon después de crear tenant:', error);
          }
        }
      }

      // Mostrar toast de éxito
      showSuccess(
        isEditing ? 'Tenant Actualizado' : 'Tenant Creado',
        isEditing 
          ? 'El tenant se ha actualizado correctamente' 
          : 'El tenant se ha creado correctamente'
      );

      // Dar tiempo al toast para renderizarse antes de navegar
      if (onSave) {
        setTimeout(() => {
          onSave();
        }, 100);
      }
    } catch (error) {
      console.error('Error saving tenant:', error);
      setShowErrorAlert(true);
      setErrorMessage(error.message || 'Error al guardar el tenant');
      showToastError('Error al guardar tenant', error.message || 'Ocurrió un error inesperado');
    } finally {
      setSaving(false);
    }
  };

  // Filtrar solo planes activos
  const activePlans = plans.filter(p => p.isActive !== false);

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <button onClick={onBack} className={styles.backButton}>
          <ArrowLeft size={20} />
          Volver
        </button>
        <h1 className={styles.title}>
          {isEditing ? 'Editar Tenant' : 'Nuevo Tenant'}
        </h1>
      </div>

      {showErrorAlert && (
        <Alert
          type="error"
          message={errorMessage}
          onClose={() => setShowErrorAlert(false)}
        />
      )}

      <form onSubmit={handleSubmit} className={styles.form}>
        {/* Sección 1: Información Básica */}
        <Card className={styles.section}>
          <div className={styles.sectionHeader}>
            <Building2 size={20} />
            <h2>Información Básica</h2>
          </div>
          
          <div className={styles.formGrid}>
            <TextInput
              label="Nombre de la Empresa"
              value={formData.companyName}
              onChange={(value) => {
                handleInputChange('companyName', value);
                handleInputChange('name', value);
              }}
              required
              error={errors.companyName}
              disabled={saving}
            />
            
            <TextInput
              label="Nombre del Dueño"
              value={formData.ownerDisplayName}
              onChange={(value) => handleInputChange('ownerDisplayName', value)}
              required
              error={errors.ownerDisplayName}
              disabled={saving}
            />
            
            <TextInput
              label="Correo del Dueño"
              type="email"
              value={formData.ownerEmail}
              onChange={(value) => handleInputChange('ownerEmail', value)}
              required
              error={errors.ownerEmail}
              disabled={saving || isEditing}
            />
            
            <TextInput
              label="Teléfono del Dueño"
              type="tel"
              value={formData.ownerPhone}
              onChange={(value) => handleInputChange('ownerPhone', value)}
              error={errors.ownerPhone}
              disabled={saving}
            />
          </div>
        </Card>

        {/* Sección 2: Plan y Permisos */}
        <Card className={styles.section}>
          <div className={styles.sectionHeader}>
            <CheckCircle size={20} />
            <h2>Plan y Permisos</h2>
          </div>
          
          <div className={styles.formGrid}>
            <Select
              label="Plan"
              value={formData.planId}
              onChange={(value) => handleInputChange('planId', value)}
              options={[
                { value: '', label: 'Sin plan (Trial)' },
                ...activePlans.map(plan => ({
                  value: plan.id,
                  label: `${plan.name} (${plan.billingCycle === 'MONTHLY' ? 'Mensual' : 'Anual'})`
                }))
              ]}
              disabled={saving || plansLoading}
              helperText="Selecciona un plan para asignar al tenant"
            />
            
            <div className={styles.checkboxGroup}>
              <label className={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  checked={formData.isLifetimePlan}
                  onChange={(e) => handleInputChange('isLifetimePlan', e.target.checked)}
                  disabled={saving || !formData.planId}
                  className={styles.checkbox}
                />
                <span>Plan Vitalicio</span>
                <Info size={14} className={styles.infoIcon} />
              </label>
              <p className={styles.helperText}>
                El plan se asignará sin cobros recurrentes ni suscripción a Stripe
              </p>
            </div>
            
            <div className={styles.checkboxGroup}>
              <label className={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  checked={formData.hasUnlimitedAccess}
                  onChange={(e) => handleInputChange('hasUnlimitedAccess', e.target.checked)}
                  disabled={saving}
                  className={styles.checkbox}
                />
                <span>Sin Límites</span>
                <Info size={14} className={styles.infoIcon} />
              </label>
              <p className={styles.helperText}>
                El tenant tendrá acceso ilimitado sin restricciones de plan. Tiene prioridad sobre cualquier plan seleccionado.
              </p>
            </div>
          </div>
        </Card>

        {/* Sección 3: Branding */}
        <Card className={styles.section}>
          <div className={styles.sectionHeader}>
            <Palette size={20} />
            <h2>Branding</h2>
          </div>
          
          <div className={styles.formGrid}>
            <TextInput
              label="Título de Página"
              value={formData.pageTitle}
              onChange={(value) => handleInputChange('pageTitle', value)}
              error={errors.pageTitle}
              disabled={saving}
              placeholder="Título que aparecerá en el navegador"
            />
            
            <div className={styles.imageUploadGroup}>
              <label className={styles.imageLabel}>Favicon</label>
              {formData.faviconUrl && (
                <div className={styles.imagePreviewContainer}>
                  <div className={styles.imagePreview}>
                    <img src={formData.faviconUrl} alt="Favicon preview" onError={(e) => e.target.style.display = 'none'} />
                    <button
                      type="button"
                      className={styles.removeImage}
                      onClick={() => handleInputChange('faviconUrl', '')}
                      disabled={saving}
                    >
                      <X size={16} />
                    </button>
                  </div>
                </div>
              )}
              <FileBox
                onChange={handleFaviconFileSelect}
                accept="image/*"
                disabled={saving || uploadingFavicon}
                maxSize={1}
                placeholder={uploadingFavicon ? 'Subiendo...' : isEditing ? 'Subir favicon o arrastra aquí' : 'Selecciona un archivo (se subirá al crear el tenant)'}
              />
              {!isEditing && pendingFaviconFile && (
                <p className={styles.helperText}>
                  ✓ Archivo seleccionado: {pendingFaviconFile.name} (se subirá al crear el tenant)
                </p>
              )}
              <TextInput
                label="O ingresa URL del Favicon"
                type="text"
                value={formData.faviconUrl}
                onChange={(value) => handleInputChange('faviconUrl', value)}
                error={errors.faviconUrl}
                disabled={saving}
                placeholder="https://ejemplo.com/favicon.ico o /uploads/branding/..."
                helperText="Puedes subir un archivo o ingresar una URL completa o ruta relativa"
              />
            </div>
            
            <div className={styles.imageUploadGroup}>
              <label className={styles.imageLabel}>Logo</label>
              {formData.logoUrl && (
                <div className={styles.imagePreviewContainer}>
                  <div className={styles.imagePreview}>
                    <img src={formData.logoUrl} alt="Logo preview" onError={(e) => e.target.style.display = 'none'} />
                    <button
                      type="button"
                      className={styles.removeImage}
                      onClick={() => handleInputChange('logoUrl', '')}
                      disabled={saving}
                    >
                      <X size={16} />
                    </button>
                  </div>
                </div>
              )}
              <FileBox
                onChange={handleLogoFileSelect}
                accept="image/*"
                disabled={saving || uploadingLogo}
                maxSize={2}
                placeholder={uploadingLogo ? 'Subiendo...' : isEditing ? 'Subir logo o arrastra aquí' : 'Selecciona un archivo (se subirá al crear el tenant)'}
              />
              {!isEditing && pendingLogoFile && (
                <p className={styles.helperText}>
                  ✓ Archivo seleccionado: {pendingLogoFile.name} (se subirá al crear el tenant)
                </p>
              )}
              <TextInput
                label="O ingresa URL del Logo"
                type="text"
                value={formData.logoUrl}
                onChange={(value) => handleInputChange('logoUrl', value)}
                error={errors.logoUrl}
                disabled={saving}
                placeholder="https://ejemplo.com/logo.png o /uploads/branding/..."
                helperText="Puedes subir un archivo o ingresar una URL completa o ruta relativa"
              />
            </div>
            
            <div className={styles.colorInputGroup}>
              <label className={styles.colorLabel}>
                Color Primario
                <div className={styles.colorPickerContainer}>
                  <input
                    type="color"
                    value={formData.primaryColor}
                    onChange={(e) => handleInputChange('primaryColor', e.target.value)}
                    disabled={saving}
                    className={styles.colorPicker}
                  />
                  <TextInput
                    value={formData.primaryColor}
                    onChange={(value) => handleInputChange('primaryColor', value)}
                    error={errors.primaryColor}
                    disabled={saving}
                    placeholder="#0ea5e9"
                  />
                </div>
              </label>
            </div>
            
            <div className={styles.colorInputGroup}>
              <label className={styles.colorLabel}>
                Color Secundario
                <div className={styles.colorPickerContainer}>
                  <input
                    type="color"
                    value={formData.secondaryColor}
                    onChange={(e) => handleInputChange('secondaryColor', e.target.value)}
                    disabled={saving}
                    className={styles.colorPicker}
                  />
                  <TextInput
                    value={formData.secondaryColor}
                    onChange={(value) => handleInputChange('secondaryColor', value)}
                    error={errors.secondaryColor}
                    disabled={saving}
                    placeholder="#64748b"
                  />
                </div>
              </label>
            </div>
          </div>
        </Card>

        {/* Sección 4: Catálogo Online */}
        <Card className={styles.section}>
          <div className={styles.sectionHeader}>
            <Globe size={20} />
            <h2>Catálogo Online</h2>
          </div>
          
          <div className={styles.formGrid}>
            <div>
              <TextInput
                label="Subdominio"
                value={formData.subdomain}
                onChange={(value) => handleInputChange('subdomain', value)}
                error={errors.subdomain}
                disabled={saving}
                placeholder="mi-tienda"
                helperText={subdomainAvailable === true ? 'Subdominio disponible' : subdomainAvailable === false ? 'Subdominio no disponible' : formData.subdomain ? 'Verificando...' : 'Solo letras minúsculas, números y guiones'}
              />
              {formData.subdomain && (
                <div className={styles.subdomainPreview}>
                  <Globe size={14} />
                  <span>{formData.subdomain}.tudominio.com</span>
                  {subdomainAvailable === true && (
                    <CheckCircle size={14} className={styles.checkIcon} />
                  )}
                </div>
              )}
            </div>
          </div>
        </Card>

        {/* Botones de acción */}
        <div className={styles.actions}>
          <Button
            type="button"
            variant="secondary"
            onClick={onBack}
            disabled={saving}
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            variant="primary"
            disabled={saving || tenantsLoading}
          >
            {saving ? 'Guardando...' : isEditing ? 'Actualizar Tenant' : 'Crear Tenant'}
            <Save size={18} />
          </Button>
        </div>
      </form>
    </div>
  );
};

export default TenantForm;

