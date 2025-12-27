'use client';

import React, { useState, useEffect } from 'react';
import { Globe, Check, X, Loader2, ArrowRight, ArrowLeft, Sparkles, Mail, MessageCircle, CreditCard, Package, Warehouse, Info, MapPin, AlertCircle } from 'lucide-react';
import styles from './OnlineCatalogWizard.module.css';
import Button from '../../UI/Button/Button';
import FieldWithTooltip from '../../UI/FieldWithTooltip/FieldWithTooltip';
import ImageUploadWithPreview from '../../UI/ImageUploadWithPreview/ImageUploadWithPreview';
import ProductSelectorVisual from '../../UI/ProductSelectorVisual/ProductSelectorVisual';
import CategorySelectorVisual from '../../UI/CategorySelectorVisual/CategorySelectorVisual';
import TextInput from '../../UI/TextInput/TextInput';
import TextArea from '../../UI/TextArea/TextArea';
import PhoneInput from '../../UI/PhoneInput/PhoneInput';
import ColorPresetCard from './ColorPresetCard';
import StripeConnectSection from './StripeConnectSection';
import ShippingBoxesManager from './ShippingBoxesManager';
import Card from '../../UI/Card/Card';
import Select from '../../UI/Select/Select';
import { COLOR_FAMILIES, COLOR_PRESETS, getPresetsByFamily, getFamilyName, findPresetByColors } from './colorPresets';
import { useCatalogValidation, validateField } from '../../../hooks/useCatalogValidation';

const STEPS = [
  { id: 1, title: 'Subdominio', description: 'Elige tu dirección web única', required: true },
  { id: 2, title: 'Identidad Visual', description: 'Logo y colores de marca', required: true },
  { id: 3, title: 'Información Esencial', description: 'Datos de contacto básicos', required: true },
  { id: 4, title: 'Contenido Inicial', description: 'Productos y categorías destacadas', required: true },
  { id: 5, title: 'Pagos Online', description: 'Configura pagos con tarjeta (Opcional)', required: false },
  { id: 6, title: 'Inventario y Envíos', description: 'Configura envíos de paquetería (Opcional)', required: false },
];

const OnlineCatalogWizard = ({ tenantName, onComplete, onCancel }) => {
  const [currentStep, setCurrentStep] = useState(1);
  const [activating, setActivating] = useState(false);
  const [error, setError] = useState(null);
  const [catalogCreated, setCatalogCreated] = useState(false);
  const [saving, setSaving] = useState(false);

  // Estados del formulario
  const [subdomain, setSubdomain] = useState('');
  const [checkingSubdomain, setCheckingSubdomain] = useState(false);
  const [subdomainAvailable, setSubdomainAvailable] = useState(null);

  const [logoFile, setLogoFile] = useState(null);
  const [logoUrl, setLogoUrl] = useState('');
  const [primaryColor, setPrimaryColor] = useState('#007bff');
  const [secondaryColor, setSecondaryColor] = useState('#6c757d');
  const [selectedColorFamily, setSelectedColorFamily] = useState(COLOR_FAMILIES.PASTEL);

  const [welcomeTitle, setWelcomeTitle] = useState(tenantName || '');
  const [welcomeMessage, setWelcomeMessage] = useState('Explora nuestros productos y encuentra lo que necesitas');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactWhatsapp, setContactWhatsapp] = useState('');

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [featuredProductIds, setFeaturedProductIds] = useState([]);
  const [featuredCategoryIds, setFeaturedCategoryIds] = useState([]);
  
  // Estados para pasos opcionales
  const [skipPayments, setSkipPayments] = useState(false);
  const [skipShipping, setSkipShipping] = useState(false);

  // Estados para inventario y envíos
  const [branches, setBranches] = useState([]);
  const [loadingBranches, setLoadingBranches] = useState(false);
  const [stockBranchId, setStockBranchId] = useState(null);
  const [lowStockThreshold, setLowStockThreshold] = useState(5);
  
  // Estados para configuración de envíos
  const [shippingConfig, setShippingConfig] = useState({
    pickupCompany: '',
    pickupRfc: '',
    pickupFirstName: '',
    pickupLastName: '',
    pickupEmail: '',
    pickupPhone: '',
    pickupStreet: '',
    pickupNumber: '',
    pickupIntNumber: '',
    pickupSuburb: '',
    pickupCity: '',
    pickupState: '',
    pickupZipCode: '',
    pickupReferences: '',
    pickupCrossStreet: '',
    pickupAvailableDays: [1, 2, 3, 4, 5], // Por defecto: Lunes a Viernes
  });
  const [loadingShippingConfig, setLoadingShippingConfig] = useState(false);

  // Obtener dominio actual
  const getCurrentDomain = () => {
    if (typeof window !== 'undefined') {
      return window.location.origin;
    }
    return 'localhost:3000';
  };

  // Cargar productos y categorías y verificar catálogo existente
  useEffect(() => {
    loadProducts();
    loadCategories();
    loadBranches();
    checkExistingCatalog();
    loadShippingConfig();
  }, []);

  const loadShippingConfig = async () => {
    try {
      setLoadingShippingConfig(true);
      const response = await fetch('/api/shipping/config');
      if (response.ok) {
        const data = await response.json();
        if (data.config) {
          setShippingConfig({
            pickupCompany: data.config.pickupCompany || '',
            pickupRfc: data.config.pickupRfc || '',
            pickupFirstName: data.config.pickupFirstName || '',
            pickupLastName: data.config.pickupLastName || '',
            pickupEmail: data.config.pickupEmail || '',
            pickupPhone: data.config.pickupPhone || '',
            pickupStreet: data.config.pickupStreet || '',
            pickupNumber: data.config.pickupNumber || '',
            pickupIntNumber: data.config.pickupIntNumber || '',
            pickupSuburb: data.config.pickupSuburb || '',
            pickupCity: data.config.pickupCity || '',
            pickupState: data.config.pickupState || '',
            pickupZipCode: data.config.pickupZipCode || '',
            pickupReferences: data.config.pickupReferences || '',
            pickupCrossStreet: data.config.pickupCrossStreet || '',
            pickupAvailableDays: data.config.pickupAvailableDays || [1, 2, 3, 4, 5],
          });
        }
      }
    } catch (error) {
      console.error('Error cargando configuración de envíos:', error);
    } finally {
      setLoadingShippingConfig(false);
    }
  };

  const loadBranches = async () => {
    try {
      setLoadingBranches(true);
      const response = await fetch('/api/branches');
      if (response.ok) {
        const data = await response.json();
        setBranches(data.branches || []);
      }
    } catch (error) {
      console.error('Error cargando sucursales:', error);
    } finally {
      setLoadingBranches(false);
    }
  };

  // Verificar si existe catálogo y cargar datos
  const checkExistingCatalog = async () => {
    try {
      const response = await fetch('/api/online-catalog/config');
      if (response.ok) {
        const data = await response.json();
        if (data.catalog) {
          setCatalogCreated(true);
          const catalog = data.catalog;
          
          // Pre-llenar campos con datos existentes
          setSubdomain(catalog.subdomain || '');
          // Si el catálogo ya existe, el subdominio ya está validado
          if (catalog.subdomain) {
            setSubdomainAvailable(true);
          }
          setLogoUrl(catalog.logoUrl || '');
          setPrimaryColor(catalog.primaryColor || '#007bff');
          setSecondaryColor(catalog.secondaryColor || '#6c757d');
          setWelcomeTitle(catalog.welcomeTitle || tenantName || '');
          setWelcomeMessage(catalog.welcomeMessage || 'Explora nuestros productos y encuentra lo que necesitas');
          setContactPhone(catalog.contactPhone || '');
          setContactEmail(catalog.contactEmail || '');
          setContactWhatsapp(catalog.socialWhatsapp || '');
          setFeaturedProductIds(catalog.featuredProductIds || []);
          setFeaturedCategoryIds(catalog.featuredCategoryIds || []);
          setStockBranchId(catalog.stockBranchId || catalog.effectiveStockBranchId || null);
          setLowStockThreshold(catalog.lowStockThreshold ?? 5);

          // Determinar el primer paso incompleto
          let firstIncompleteStep = 1;

          // Paso 1: Subdominio - si ya existe, está completo
          if (catalog.subdomain && catalog.subdomain.length >= 3) {
            firstIncompleteStep = 2;
          }

          // Paso 2: Identidad Visual - verificar si tiene logo
          if (firstIncompleteStep === 2 && catalog.logoUrl && catalog.logoUrl.trim() !== '') {
            firstIncompleteStep = 3;
          }

          // Paso 3: Información Esencial - verificar si tiene título y al menos un contacto
          if (firstIncompleteStep === 3 && catalog.welcomeTitle && 
              (catalog.contactPhone || catalog.contactEmail || catalog.socialWhatsapp)) {
            firstIncompleteStep = 4;
          }

          // Paso 4: Contenido Inicial - verificar si tiene productos destacados
          if (firstIncompleteStep === 4 && catalog.featuredProductIds && 
              Array.isArray(catalog.featuredProductIds) && catalog.featuredProductIds.length > 0) {
            firstIncompleteStep = 5;
          }

          // Establecer el paso inicial al primer paso incompleto
          setCurrentStep(firstIncompleteStep);
        }
      }
    } catch (error) {
      // Si no existe catálogo, continuar normalmente desde el paso 1
      console.log('No existe catálogo previo, iniciando wizard desde cero');
    }
  };

  const loadProducts = async () => {
    try {
      setLoadingProducts(true);
      const response = await fetch('/api/products');
      if (response.ok) {
        const data = await response.json();
        setProducts(data.products || []);
      }
    } catch (error) {
      console.error('Error cargando productos:', error);
    } finally {
      setLoadingProducts(false);
    }
  };

  const loadCategories = async () => {
    try {
      setLoadingCategories(true);
      const response = await fetch('/api/categories');
      if (response.ok) {
        const data = await response.json();
        const leafCategories = data.categories.filter(cat => !cat.hasChildren);
        setCategories(leafCategories);
      }
    } catch (error) {
      console.error('Error cargando categorías:', error);
    } finally {
      setLoadingCategories(false);
    }
  };

  // Verificar disponibilidad de subdominio
  useEffect(() => {
    // Si el catálogo ya está creado, no verificar disponibilidad (ya está validado)
    if (catalogCreated && subdomain) {
      setSubdomainAvailable(true);
      return;
    }

    const timer = setTimeout(() => {
      if (subdomain && subdomain.length >= 3) {
        checkSubdomainAvailability();
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [subdomain, catalogCreated]);

  // Crear catálogo cuando el subdominio esté disponible y validado
  useEffect(() => {
    if (subdomainAvailable === true && !catalogCreated && subdomain && subdomain.length >= 3) {
      createCatalog();
    }
  }, [subdomainAvailable, subdomain, catalogCreated]);

  const checkSubdomainAvailability = async () => {
    // Si el catálogo ya está creado, no verificar (ya está validado)
    if (catalogCreated) {
      setSubdomainAvailable(true);
      return;
    }

    try {
      setCheckingSubdomain(true);
      const response = await fetch('/api/online-catalog/check-subdomain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subdomain })
      });

      const data = await response.json();
      setSubdomainAvailable(data.available);
    } catch (error) {
      console.error('Error verificando subdominio:', error);
    } finally {
      setCheckingSubdomain(false);
    }
  };

  // Crear catálogo inicial desde el paso 1
  const createCatalog = async () => {
    try {
      const response = await fetch('/api/online-catalog/activate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subdomain })
      });

      const data = await response.json();
      if (response.ok) {
        setCatalogCreated(true);
      } else {
        // Si ya existe, marcar como creado para continuar
        if (response.status === 400 && data.error?.includes('Ya existe')) {
          setCatalogCreated(true);
        } else {
          setError(data.error || 'Error al crear el catálogo');
        }
      }
    } catch (error) {
      console.error('Error creando catálogo:', error);
      // No mostrar error si ya existe
      setCatalogCreated(true);
    }
  };

  // Guardar progreso del paso actual
  const saveStepProgress = async (stepNumber) => {
    if (!catalogCreated) return; // No guardar si el catálogo no existe aún

    try {
      setSaving(true);
      const updateData = {};

      switch (stepNumber) {
        case 1:
          // El subdominio ya se guardó al crear el catálogo
          break;
        case 2:
          updateData.logoUrl = logoUrl || '';
          updateData.primaryColor = primaryColor;
          updateData.secondaryColor = secondaryColor;
          break;
        case 3:
          updateData.welcomeTitle = welcomeTitle;
          updateData.welcomeMessage = welcomeMessage;
          updateData.contactPhone = contactPhone || '';
          updateData.contactEmail = contactEmail || '';
          updateData.socialWhatsapp = contactWhatsapp || '';
          break;
        case 4:
          updateData.featuredProductIds = featuredProductIds;
          updateData.featuredCategoryIds = featuredCategoryIds;
          break;
        case 6:
          updateData.stockBranchId = stockBranchId;
          updateData.lowStockThreshold = lowStockThreshold;
          // Guardar configuración de envíos en su propia API
          await saveShippingConfig();
          break;
        // El paso 5 no necesita guardado aquí (Stripe se maneja por separado)
      }

      if (Object.keys(updateData).length > 0) {
        const response = await fetch('/api/online-catalog/config', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updateData)
        });

        if (!response.ok) {
          const data = await response.json();
          console.error('Error guardando progreso:', data.error);
          // No mostrar error al usuario, solo loguear
        }
      }
    } catch (error) {
      console.error('Error guardando progreso:', error);
      // No mostrar error al usuario, solo loguear
    } finally {
      setSaving(false);
    }
  };

  // Guardar configuración de envíos
  const saveShippingConfig = async () => {
    try {
      const response = await fetch('/api/shipping/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(shippingConfig)
      });

      if (!response.ok) {
        const data = await response.json();
        console.error('Error guardando configuración de envíos:', data.error);
      }
    } catch (error) {
      console.error('Error guardando configuración de envíos:', error);
    }
  };

  // Subir logo
  const handleLogoUpload = async (file) => {
    if (!file) {
      setLogoFile(null);
      setLogoUrl('');
      return;
    }

    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/online-catalog/upload-banner', {
        method: 'POST',
        body: formData
      });

      const data = await response.json();
      if (response.ok) {
        setLogoUrl(data.url);
        setLogoFile(file);
      } else {
        setError(data.error || 'Error al subir el logo');
      }
    } catch (error) {
      console.error('Error subiendo logo:', error);
      setError('Error al subir el logo');
    }
  };

  // Validación por paso
  const canProceedToNextStep = () => {
    switch (currentStep) {
      case 1:
        // Si el catálogo ya está creado, el subdominio ya está validado
        if (catalogCreated && subdomain) {
          return true;
        }
        return subdomain && subdomain.length >= 3 && subdomainAvailable === true;
      case 2:
        return logoUrl && logoUrl.trim() !== '';
      case 3:
        return welcomeTitle && (contactPhone || contactEmail || contactWhatsapp);
      case 4:
        return featuredProductIds.length > 0;
      case 5:
      case 6:
        // Pasos opcionales, siempre permitir avanzar
        return true;
      default:
        return false;
    }
  };

  const handleNext = async () => {
    const currentStepData = STEPS.find(s => s.id === currentStep);
    const isOptional = currentStepData && !currentStepData.required;
    
    // Para pasos opcionales, siempre permitir avanzar
    if (isOptional || (canProceedToNextStep() && currentStep < STEPS.length)) {
      // Guardar progreso del paso actual antes de avanzar
      await saveStepProgress(currentStep);
      setCurrentStep(currentStep + 1);
      setError(null);
    }
  };

  const handleSkip = () => {
    if (currentStep === 5) {
      setSkipPayments(true);
    } else if (currentStep === 6) {
      setSkipShipping(true);
    }
    handleNext();
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
      setError(null);
    }
  };

  const handleActivate = async () => {
    // Solo validar pasos obligatorios
    const requiredStepsValid = 
      subdomain && subdomain.length >= 3 && subdomainAvailable === true &&
      logoUrl && logoUrl.trim() !== '' &&
      welcomeTitle && (contactPhone || contactEmail || contactWhatsapp) &&
      featuredProductIds.length > 0;
    
    if (!requiredStepsValid) {
      setError('Por favor completa todos los campos obligatorios');
      return;
    }

    if (!catalogCreated) {
      setError('El catálogo debe estar creado. Por favor, verifica el subdominio.');
      return;
    }

    try {
      setActivating(true);
      setError(null);

      // Guardar cualquier configuración pendiente
      await saveStepProgress(4);

      // Marcar onboarding como completado
      const completeResponse = await fetch('/api/online-catalog/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          onboardingCompleted: true
        })
      });

      if (!completeResponse.ok) {
        const errorData = await completeResponse.json();
        throw new Error(errorData.error || 'Error al completar el onboarding');
      }

      // Obtener el catálogo actualizado
      const configResponse = await fetch('/api/online-catalog/config');
      const configData = await configResponse.json();
      
      if (!configResponse.ok) {
        throw new Error(configData.error || 'Error al obtener la configuración');
      }

      // Éxito
      if (onComplete) {
        onComplete(configData.catalog);
      }
    } catch (error) {
      console.error('Error activando catálogo:', error);
      setError(error.message);
    } finally {
      setActivating(false);
    }
  };

  const renderStepIndicator = () => (
    <div className={styles.stepIndicator}>
      {STEPS.map((step, index) => (
        <div key={step.id} className={styles.stepItem}>
          <div className={`${styles.stepCircle} ${currentStep >= step.id ? styles.stepActive : ''} ${currentStep > step.id ? styles.stepComplete : ''} ${!step.required ? styles.stepOptional : ''}`}>
            {currentStep > step.id ? <Check size={16} /> : step.id}
          </div>
          <div className={styles.stepInfo}>
            <span className={styles.stepTitle}>
              {step.title}
              {!step.required && <span style={{ fontSize: '0.75rem', color: 'var(--md-text-secondary)', marginLeft: '4px' }}>(Opcional)</span>}
            </span>
            <span className={styles.stepDescription}>{step.description}</span>
          </div>
          {index < STEPS.length - 1 && (
            <div className={`${styles.stepLine} ${currentStep > step.id ? styles.stepLineComplete : ''}`} />
          )}
        </div>
      ))}
    </div>
  );

  const renderStep1 = () => (
    <div className={styles.stepContent}>
      <div className={styles.stepHeader}>
        <Globe size={40} className={styles.stepIcon} />
        <h2>¡Activa tu Catálogo en Línea en 4 Pasos!</h2>
        <p>Elige un subdominio único para tu catálogo. Tus clientes podrán acceder a través de esta dirección web.</p>
      </div>

      {catalogCreated && subdomain && (
        <div style={{
          padding: '16px',
          background: 'var(--md-info-50)',
          border: '1px solid var(--md-info-200)',
          borderRadius: 'var(--md-radius-md)',
          marginBottom: '24px',
          display: 'flex',
          gap: '12px',
          alignItems: 'flex-start'
        }}>
          <Info size={20} style={{ color: 'var(--md-info-600)', flexShrink: 0, marginTop: '2px' }} />
          <div>
            <p style={{ margin: 0, fontWeight: 500, color: 'var(--md-text-primary)' }}>
              <strong>Subdominio ya configurado</strong>
            </p>
            <p style={{ margin: '4px 0 0', fontSize: '0.875rem', color: 'var(--md-text-secondary)' }}>
              Tu catálogo ya tiene un subdominio asignado. Puedes continuar al siguiente paso.
            </p>
          </div>
        </div>
      )}

      <div className={styles.urlPreview}>
        <span className={styles.urlValue}>
          {getCurrentDomain()}/shop/{subdomain || 'tu-negocio'}
        </span>
      </div>

      <FieldWithTooltip
        tooltip={
          <div>
            <p>Este será tu dirección web única para el catálogo.</p>
            <p><strong>Características:</strong></p>
            <ul>
              <li>Solo letras minúsculas, números y guiones</li>
              <li>Entre 3 y 63 caracteres</li>
              <li>Debe ser único</li>
            </ul>
          </div>
        }
        error={subdomain && subdomain.length >= 3 && subdomainAvailable === false && !catalogCreated ? 'Este subdominio no está disponible' : null}
        success={subdomainAvailable === true ? (catalogCreated ? 'Subdominio configurado' : 'Subdominio disponible') : null}
        showExample
        exampleText="mi-tienda, productos-abc, tienda-online"
      >
        <div style={{ position: 'relative' }}>
          <TextInput
            label="Subdominio"
            value={subdomain}
            onChange={(value) => {
              // Si el catálogo ya está creado, no permitir cambiar el subdominio
              if (!catalogCreated) {
                setSubdomain(value.toLowerCase().replace(/[^a-z0-9-]/g, ''));
              }
            }}
            placeholder="mi-negocio"
            required
            disabled={catalogCreated}
            error={subdomain && subdomain.length >= 3 && subdomainAvailable === false && !catalogCreated ? 'Este subdominio no está disponible' : null}
            helperText={subdomainAvailable === true ? (catalogCreated ? 'Subdominio ya configurado' : 'Subdominio disponible') : null}
          />
          {checkingSubdomain && !catalogCreated && (
            <div style={{
              position: 'absolute',
              right: '12px',
              top: '50%',
              transform: 'translateY(-50%)',
              display: 'flex',
              alignItems: 'center',
              pointerEvents: 'none',
              zIndex: 1
            }}>
              <Loader2 size={18} style={{ animation: 'spin 1s linear infinite', color: 'var(--md-text-secondary)' }} />
            </div>
          )}
          {!checkingSubdomain && subdomainAvailable === true && (
            <div style={{
              position: 'absolute',
              right: '12px',
              top: '50%',
              transform: 'translateY(-50%)',
              display: 'flex',
              alignItems: 'center',
              pointerEvents: 'none',
              zIndex: 1
            }}>
              <Check size={18} style={{ color: 'var(--md-success-600)' }} />
            </div>
          )}
          {!checkingSubdomain && subdomainAvailable === false && subdomain && subdomain.length >= 3 && !catalogCreated && (
            <div style={{
              position: 'absolute',
              right: '12px',
              top: '50%',
              transform: 'translateY(-50%)',
              display: 'flex',
              alignItems: 'center',
              pointerEvents: 'none',
              zIndex: 1
            }}>
              <X size={18} style={{ color: 'var(--md-error-600)' }} />
            </div>
          )}
        </div>
      </FieldWithTooltip>
    </div>
  );

  const renderStep2 = () => (
    <div className={styles.stepContent}>
      <div className={styles.stepHeader}>
        <Sparkles size={40} className={styles.stepIcon} />
        <h2>Identidad Visual</h2>
        <p>Define cómo se verá tu catálogo con tu logo y colores de marca.</p>
      </div>

      <ImageUploadWithPreview
        label="Logo de tu Catálogo"
        value={logoUrl}
        onChange={handleLogoUpload}
        required
        recommendedDimensions="400×100"
        recommendedRatio="4:1"
        maxSize={5}
      />

      <FieldWithTooltip
        label="Colores de Marca"
        tooltip="Selecciona una paleta de colores predefinida para tu catálogo. Los colores se aplicarán automáticamente a botones, enlaces y elementos destacados."
      >
        <div>
          {/* Botones de Familias de Colores */}
          <div className={styles.colorFamilyButtons}>
            {Object.values(COLOR_FAMILIES).map((family) => (
              <button
                key={family}
                type="button"
                className={`${styles.familyButton} ${selectedColorFamily === family ? styles.familyButtonActive : ''}`}
                onClick={() => setSelectedColorFamily(family)}
              >
                {getFamilyName(family)}
              </button>
            ))}
          </div>

          {/* Grid de Presets */}
          <div className={styles.colorPresetsGrid}>
            {getPresetsByFamily(selectedColorFamily).map((preset) => {
              const isSelected = primaryColor === preset.primaryColor && secondaryColor === preset.secondaryColor;
              return (
                <ColorPresetCard
                  key={preset.id}
                  preset={preset}
                  isSelected={isSelected}
                  onClick={() => {
                    setPrimaryColor(preset.primaryColor);
                    setSecondaryColor(preset.secondaryColor);
                  }}
                />
              );
            })}
          </div>
        </div>
      </FieldWithTooltip>
    </div>
  );

  const renderStep3 = () => (
    <div className={styles.stepContent}>
      <div className={styles.stepHeader}>
        <h2>Información Esencial</h2>
        <p>Ayuda a tus clientes a conocerte y contactarte fácilmente.</p>
      </div>

      <TextInput
        label="Nombre de tu Empresa"
        value={welcomeTitle}
        onChange={(value) => setWelcomeTitle(value)}
        placeholder="Mi Empresa"
        required
        maxLength={50}
        helperText={`Este nombre aparecerá en el encabezado de tu catálogo${welcomeTitle ? ` (${welcomeTitle.length}/50)` : ''}`}
      />

      <TextArea
        label="Mensaje de Bienvenida"
        value={welcomeMessage}
        onChange={(value) => setWelcomeMessage(value)}
        placeholder="Explora nuestros productos..."
        rows={4}
        maxLength={200}
        helperText={`Un mensaje corto que recibirá a tus visitantes${welcomeMessage ? ` (${welcomeMessage.length}/200)` : ''}`}
      />

      <div className={styles.contactInfo}>
        <p className={styles.contactTitle}>Métodos de Contacto (al menos uno obligatorio)</p>

        <div className={styles.contactGrid}>
          <PhoneInput
            label="Teléfono"
            value={contactPhone}
            onChange={(value) => setContactPhone(value)}
            placeholder="123 456 7890"
            helperText="Ingresa tu número de teléfono"
            defaultCountryCode="+52"
          />

          <TextInput
            label="Email"
            type="email"
            value={contactEmail}
            onChange={(value) => setContactEmail(value)}
            placeholder="contacto@ejemplo.com"
            helperText="Ejemplo: contacto@ejemplo.com"
            icon={Mail}
          />
        </div>

        <PhoneInput
          label="WhatsApp"
          value={contactWhatsapp}
          onChange={(value) => setContactWhatsapp(value)}
          placeholder="123 456 7890"
          helperText="Número de WhatsApp para contacto directo"
          defaultCountryCode="+52"
          icon={MessageCircle}
        />
      </div>
    </div>
  );

  const renderStep4 = () => (
    <div className={styles.stepContent}>
      <div className={styles.stepHeader}>
        <h2>Contenido Inicial</h2>
        <p>Selecciona los productos y categorías que quieres destacar en tu catálogo.</p>
      </div>

      <FieldWithTooltip
        label=""
        required
        tooltip="Estos productos aparecerán en la página principal de tu catálogo"
      >
        <ProductSelectorVisual
          products={products}
          selectedIds={featuredProductIds}
          onChange={setFeaturedProductIds}
          maxSelections={4}
          loading={loadingProducts}
          showCounter={true}
        />
      </FieldWithTooltip>

      <FieldWithTooltip
        label=""
        optional
        tooltip="Facilita la navegación mostrando categorías principales"
      >
        <CategorySelectorVisual
          categories={categories}
          selectedIds={featuredCategoryIds}
          onChange={setFeaturedCategoryIds}
          maxSelections={4}
          loading={loadingCategories}
        />
      </FieldWithTooltip>
    </div>
  );

  const renderStep5 = () => (
    <div className={styles.stepContent}>
      {catalogCreated ? (
        <StripeConnectSection hideHeader={true} />
      ) : (
        <div style={{
          padding: '20px',
          background: 'var(--md-card-background)',
          border: '1px solid var(--md-divider)',
          borderRadius: 'var(--md-radius-md)',
          textAlign: 'center'
        }}>
          <Loader2 size={48} style={{ color: 'var(--md-text-secondary)', marginBottom: '16px', animation: 'spin 1s linear infinite' }} />
          <p style={{ margin: 0, color: 'var(--md-text-secondary)' }}>
            Preparando configuración de pagos...
          </p>
        </div>
      )}

      <div style={{
        padding: '20px',
        background: 'var(--md-info-50)',
        border: '1px solid var(--md-info-200)',
        borderRadius: 'var(--md-radius-md)',
        marginTop: '24px',
        display: 'flex',
        gap: '12px',
        alignItems: 'flex-start'
      }}>
        <Info size={20} style={{ color: 'var(--md-info-600)', flexShrink: 0, marginTop: '2px' }} />
        <div>
          <p style={{ margin: 0, fontWeight: 500, color: 'var(--md-text-primary)' }}>
            <strong>Este paso es opcional.</strong>
          </p>
          <p style={{ margin: '8px 0 0', fontSize: '0.875rem', color: 'var(--md-text-secondary)' }}>
            Si omites este paso, tu catálogo funcionará para mostrar productos y recibir pedidos, pero los clientes no podrán pagar en línea. Tendrás que procesar los pagos manualmente.
          </p>
        </div>
      </div>
    </div>
  );

  const renderStep6 = () => {
    const branchOptions = branches.map(branch => ({
      value: branch.id,
      label: `${branch.name}${branch.isDefault ? ' (Principal)' : ''}`
    }));

    return (
      <div className={styles.stepContent}>
        {catalogCreated ? (
          <>
            {/* Sección de Inventario */}
            <Card
              title="Inventario"
              subtitle="Configuración de inventario para el catálogo en línea"
            >
              <Select
                label="Sucursal para Stock del Catálogo"
                value={stockBranchId || ''}
                onChange={(value) => setStockBranchId(value || null)}
                options={branchOptions}
                placeholder="Seleccionar sucursal..."
                helperText="Selecciona la sucursal que se utilizará para gestionar el stock del catálogo en línea. Si no se selecciona ninguna, se usará la sucursal principal por defecto."
                disabled={loadingBranches}
              />

              {loadingBranches && (
                <div style={{ marginTop: '8px', display: 'flex', alignItems: 'center', gap: '8px', color: '#666' }}>
                  <Loader2 size={16} className={styles.spinner} />
                  <span>Cargando sucursales...</span>
                </div>
              )}

              <div style={{ marginTop: '16px' }}>
                <TextInput
                  label="Umbral de Stock Bajo"
                  type="number"
                  value={lowStockThreshold.toString()}
                  onChange={(value) => {
                    const numValue = parseInt(value, 10);
                    if (!isNaN(numValue) && numValue >= 1) {
                      setLowStockThreshold(numValue);
                    } else if (value === '') {
                      setLowStockThreshold(5);
                    }
                  }}
                  placeholder="5"
                  required
                  helperText="Número de unidades mínimas para mostrar el aviso 'Últimas unidades' en los productos. Cuando el stock disponible esté por debajo o igual a este número, se mostrará el aviso."
                />
              </div>
            </Card>

            {/* Sección de Envíos */}
            <Card
              title={
                <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <MapPin size={20} />
                  Dirección de Recolección
                </span>
              }
              subtitle="Configura la dirección desde donde se recogerán los paquetes. Los envíos se activarán automáticamente cuando completes esta dirección y configures al menos 3 cajas de envío."
            >
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
                <TextInput
                  label="Empresa"
                  value={shippingConfig.pickupCompany || ''}
                  onChange={(value) => setShippingConfig({ ...shippingConfig, pickupCompany: value })}
                  placeholder="Nombre de la empresa (opcional)"
                />
                <TextInput
                  label="RFC"
                  value={shippingConfig.pickupRfc || ''}
                  onChange={(value) => setShippingConfig({ ...shippingConfig, pickupRfc: value })}
                  placeholder="RFC (opcional)"
                  maxLength={13}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
                <TextInput
                  label="Nombre"
                  value={shippingConfig.pickupFirstName || ''}
                  onChange={(value) => setShippingConfig({ ...shippingConfig, pickupFirstName: value })}
                  placeholder="Nombre"
                  required
                />
                <TextInput
                  label="Apellidos"
                  value={shippingConfig.pickupLastName || ''}
                  onChange={(value) => setShippingConfig({ ...shippingConfig, pickupLastName: value })}
                  placeholder="Apellidos"
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
                <TextInput
                  label="Email"
                  type="email"
                  value={shippingConfig.pickupEmail || ''}
                  onChange={(value) => setShippingConfig({ ...shippingConfig, pickupEmail: value })}
                  placeholder="email@ejemplo.com"
                  required
                />
                <PhoneInput
                  label="Teléfono"
                  value={shippingConfig.pickupPhone || ''}
                  onChange={(value) => setShippingConfig({ ...shippingConfig, pickupPhone: value })}
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: '16px', marginBottom: '16px' }}>
                <TextInput
                  label="Calle"
                  value={shippingConfig.pickupStreet || ''}
                  onChange={(value) => setShippingConfig({ ...shippingConfig, pickupStreet: value })}
                  placeholder="Nombre de la calle"
                  required
                />
                <TextInput
                  label="Número Exterior"
                  value={shippingConfig.pickupNumber || ''}
                  onChange={(value) => setShippingConfig({ ...shippingConfig, pickupNumber: value })}
                  placeholder="123"
                  required
                />
                <TextInput
                  label="Número Interior"
                  value={shippingConfig.pickupIntNumber || ''}
                  onChange={(value) => setShippingConfig({ ...shippingConfig, pickupIntNumber: value })}
                  placeholder="A (opcional)"
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
                <TextInput
                  label="Colonia"
                  value={shippingConfig.pickupSuburb || ''}
                  onChange={(value) => setShippingConfig({ ...shippingConfig, pickupSuburb: value })}
                  placeholder="Nombre de la colonia"
                  required
                />
                <TextInput
                  label="Ciudad"
                  value={shippingConfig.pickupCity || ''}
                  onChange={(value) => setShippingConfig({ ...shippingConfig, pickupCity: value })}
                  placeholder="Ciudad (opcional)"
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
                <TextInput
                  label="Estado"
                  value={shippingConfig.pickupState || ''}
                  onChange={(value) => setShippingConfig({ ...shippingConfig, pickupState: value })}
                  placeholder="Estado (opcional)"
                />
                <TextInput
                  label="Código Postal"
                  value={shippingConfig.pickupZipCode || ''}
                  onChange={(value) => setShippingConfig({ ...shippingConfig, pickupZipCode: value })}
                  placeholder="12345"
                  maxLength={5}
                  required
                />
              </div>

              <TextInput
                label="Referencias"
                value={shippingConfig.pickupReferences || ''}
                onChange={(value) => setShippingConfig({ ...shippingConfig, pickupReferences: value })}
                placeholder="Referencias adicionales (opcional)"
              />

              <div style={{ marginTop: '16px' }}>
                <TextInput
                  label="Entre calles"
                  value={shippingConfig.pickupCrossStreet || ''}
                  onChange={(value) => setShippingConfig({ ...shippingConfig, pickupCrossStreet: value })}
                  placeholder="Entre calle X y calle Y (opcional)"
                />
              </div>

              {/* Días disponibles para recolección */}
              <div style={{ marginTop: '24px' }}>
                <label style={{ 
                  display: 'block', 
                  marginBottom: '12px', 
                  fontSize: '14px', 
                  fontWeight: 600,
                  color: 'var(--md-text-primary)'
                }}>
                  Días disponibles para recolección
                  <span style={{ 
                    marginLeft: '8px', 
                    fontSize: '12px', 
                    fontWeight: 400,
                    color: 'var(--md-text-secondary)'
                  }}>
                    (Selecciona los días en que puedes recibir recolecciones)
                  </span>
                </label>
                <div style={{ 
                  display: 'flex', 
                  flexWrap: 'wrap', 
                  gap: '8px'
                }}>
                  {[
                    { value: 0, label: 'Domingo', short: 'Dom' },
                    { value: 1, label: 'Lunes', short: 'Lun' },
                    { value: 2, label: 'Martes', short: 'Mar' },
                    { value: 3, label: 'Miércoles', short: 'Mié' },
                    { value: 4, label: 'Jueves', short: 'Jue' },
                    { value: 5, label: 'Viernes', short: 'Vie' },
                    { value: 6, label: 'Sábado', short: 'Sáb' },
                  ].map((day) => {
                    const isSelected = (shippingConfig.pickupAvailableDays || []).includes(day.value);
                    return (
                      <button
                        key={day.value}
                        type="button"
                        onClick={() => {
                          const currentDays = shippingConfig.pickupAvailableDays || [];
                          const newDays = isSelected
                            ? currentDays.filter(d => d !== day.value)
                            : [...currentDays, day.value].sort((a, b) => a - b);
                          setShippingConfig({ ...shippingConfig, pickupAvailableDays: newDays });
                        }}
                        style={{
                          padding: '8px 16px',
                          borderRadius: '8px',
                          border: `2px solid ${isSelected ? 'var(--md-primary-500)' : 'var(--md-border-light)'}`,
                          background: isSelected ? 'var(--md-primary-50)' : 'transparent',
                          color: isSelected ? 'var(--md-primary-700)' : 'var(--md-text-primary)',
                          fontSize: '14px',
                          fontWeight: isSelected ? 600 : 400,
                          cursor: 'pointer',
                          transition: 'all 0.2s',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                        }}
                        onMouseEnter={(e) => {
                          if (!isSelected) {
                            e.currentTarget.style.borderColor = 'var(--md-primary-300)';
                            e.currentTarget.style.background = 'var(--md-primary-50)';
                          }
                        }}
                        onMouseLeave={(e) => {
                          if (!isSelected) {
                            e.currentTarget.style.borderColor = 'var(--md-border-light)';
                            e.currentTarget.style.background = 'transparent';
                          }
                        }}
                      >
                        {isSelected && <Check size={16} />}
                        <span>{day.label}</span>
                      </button>
                    );
                  })}
                </div>
                {(!shippingConfig.pickupAvailableDays || shippingConfig.pickupAvailableDays.length === 0) && (
                  <div style={{
                    marginTop: '8px',
                    padding: '12px',
                    background: 'var(--md-warning-50)',
                    color: 'var(--md-warning-800)',
                    borderRadius: '6px',
                    fontSize: '13px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                  }}>
                    <AlertCircle size={16} />
                    <span>Debes seleccionar al menos un día para recolección</span>
                  </div>
                )}
              </div>
            </Card>

            {/* Gestor de Cajas */}
            <Card
              title={
                <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Package size={20} />
                  Cajas de Envío
                </span>
              }
              subtitle="Configura las cajas disponibles para calcular los costos de envío. Se requieren al menos 3 cajas activas."
            >
              <ShippingBoxesManager onBoxesChange={() => {}} />
            </Card>

            <div style={{
              padding: '20px',
              background: 'var(--md-info-50)',
              border: '1px solid var(--md-info-200)',
              borderRadius: 'var(--md-radius-md)',
              marginTop: '24px',
              display: 'flex',
              gap: '12px',
              alignItems: 'flex-start'
            }}>
              <Info size={20} style={{ color: 'var(--md-info-600)', flexShrink: 0, marginTop: '2px' }} />
              <div>
                <p style={{ margin: 0, fontWeight: 500, color: 'var(--md-text-primary)' }}>
                  <strong>Este paso es opcional.</strong>
                </p>
                <p style={{ margin: '8px 0 0', fontSize: '0.875rem', color: 'var(--md-text-secondary)' }}>
                  Si omites este paso, tu catálogo funcionará para mostrar productos y recibir pedidos, pero no podrás ofrecer envíos de paquetería. Los clientes tendrán que recoger sus pedidos o coordinar el envío contigo directamente.
                </p>
              </div>
            </div>
          </>
        ) : (
          <div style={{
            padding: '20px',
            background: 'var(--md-card-background)',
            border: '1px solid var(--md-divider)',
            borderRadius: 'var(--md-radius-md)',
            textAlign: 'center'
          }}>
            <Loader2 size={48} style={{ color: 'var(--md-text-secondary)', marginBottom: '16px', animation: 'spin 1s linear infinite' }} />
            <p style={{ margin: 0, color: 'var(--md-text-secondary)' }}>
              Preparando configuración de inventario y envíos...
            </p>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className={styles.container}>
      <div className={styles.wizard}>
        {/* Header */}
        <div className={styles.header}>
          <Globe size={28} />
          <div>
            <h1>Activar Catálogo en Línea</h1>
            <p>Paso {currentStep} de {STEPS.length} ({STEPS.filter(s => s.required).length} obligatorios)</p>
          </div>
        </div>

        {/* Step Indicator */}
        {renderStepIndicator()}

        {/* Step Content */}
        <div className={styles.content}>
          {currentStep === 1 && renderStep1()}
          {currentStep === 2 && renderStep2()}
          {currentStep === 3 && renderStep3()}
          {currentStep === 4 && renderStep4()}
          {currentStep === 5 && renderStep5()}
          {currentStep === 6 && renderStep6()}
        </div>

        {/* Error */}
        {error && (
          <div className={styles.error}>
            {error}
          </div>
        )}

        {/* Indicador de guardado */}
        {saving && (
          <div style={{
            padding: '12px 20px',
            background: 'var(--md-info-50)',
            border: '1px solid var(--md-info-200)',
            borderRadius: 'var(--md-radius-md)',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            marginTop: '16px'
          }}>
            <Loader2 size={16} style={{ animation: 'spin 1s linear infinite', color: 'var(--md-info-600)' }} />
            <span style={{ fontSize: '0.875rem', color: 'var(--md-text-secondary)' }}>
              Guardando progreso...
            </span>
          </div>
        )}

        {/* Actions */}
        <div className={styles.actions}>
          {currentStep > 1 && (
            <Button
              variant="secondary"
              onClick={handleBack}
              icon={<ArrowLeft size={20} />}
              disabled={activating}
            >
              Atrás
            </Button>
          )}

          {onCancel && currentStep === 1 && (
            <Button
              variant="secondary"
              onClick={onCancel}
              disabled={activating}
            >
              Cancelar
            </Button>
          )}

          <div style={{ flex: 1 }} />

          {currentStep < STEPS.length ? (
            <>
              {STEPS.find(s => s.id === currentStep)?.required === false && (
                <Button
                  variant="secondary"
                  onClick={handleSkip}
                  disabled={activating}
                >
                  Omitir este paso
                </Button>
              )}
              <Button
                variant="primary"
                onClick={handleNext}
                disabled={!canProceedToNextStep()}
                icon={<ArrowRight size={20} />}
                iconPosition="right"
              >
                Siguiente
              </Button>
            </>
          ) : (
            <Button
              variant="primary"
              onClick={handleActivate}
              disabled={!canProceedToNextStep() || activating}
              loading={activating}
              icon={!activating ? <Check size={20} /> : undefined}
            >
              {activating ? 'Activando...' : 'Activar Mi Catálogo'}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

export default OnlineCatalogWizard;
