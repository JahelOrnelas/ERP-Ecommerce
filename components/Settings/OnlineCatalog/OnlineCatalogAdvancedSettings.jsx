'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Globe, Eye, Check, Copy, AlertCircle, Info, X, Settings, Palette, Package, Phone, Search, Loader2, Facebook, Instagram, MessageCircle, Mail, Plus, ArrowRight, FolderTree, Warehouse, CreditCard, History, ChevronUp, ChevronDown } from 'lucide-react';
import styles from './OnlineCatalogAdvancedSettings.module.css';
import Button from '../../UI/Button/Button';
import Card from '../../UI/Card/Card';
import FieldWithTooltip from '../../UI/FieldWithTooltip/FieldWithTooltip';
import ImageUploadWithPreview from '../../UI/ImageUploadWithPreview/ImageUploadWithPreview';
import ProductSelectorVisual from '../../UI/ProductSelectorVisual/ProductSelectorVisual';
import CategorySelectorVisual from '../../UI/CategorySelectorVisual/CategorySelectorVisual';
import ProgressIndicator from '../../UI/ProgressIndicator/ProgressIndicator';
import TextInput from '../../UI/TextInput/TextInput';
import TextArea from '../../UI/TextArea/TextArea';
import PhoneInput from '../../UI/PhoneInput/PhoneInput';
import SocialInput from '../../UI/SocialInput/SocialInput';
import Select from '../../UI/Select/Select';
import { useCatalogValidation } from '../../../hooks/useCatalogValidation';
import { useCatalogProgress } from '../../../hooks/useCatalogProgress';
import { useAutoSave } from '../../../hooks/useAutoSave';
import ColorPresetCard from './ColorPresetCard';
import { COLOR_FAMILIES, COLOR_PRESETS, getPresetsByFamily, getFamilyName, findPresetByColors } from './colorPresets';
import Toast from '../../UI/Toast/Toast';
import StripeConnectSection from './StripeConnectSection';
import PaymentsHistorySection from './PaymentsHistorySection';
import ShippingBoxesManager from './ShippingBoxesManager';
import { MapPin } from 'lucide-react';

const SECTIONS = [
  { id: 'main-info', name: 'Información Principal', icon: Settings },
  { id: 'visual-identity', name: 'Identidad Visual', icon: Palette },
  { id: 'featured-content', name: 'Contenido Destacado', icon: Package },
  { id: 'contact-social', name: 'Contacto y Redes', icon: Phone },
  { id: 'stock-management', name: 'Inventario y Envíos', icon: Warehouse },
  { id: 'payments', name: 'Pagos Online', icon: CreditCard },
];

const OnlineCatalogAdvancedSettings = ({ catalog, onSave }) => {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [activeSection, setActiveSection] = useState('main-info');
  const [selectedColorFamily, setSelectedColorFamily] = useState(COLOR_FAMILIES.PASTEL);
  const [toasts, setToasts] = useState([]);
  const [activeFeaturedTab, setActiveFeaturedTab] = useState('products');
  
  // Ocultar progreso por defecto si está al 100%
  const [showProgress, setShowProgress] = useState(false);

  // Estados del formulario
  const [config, setConfig] = useState({
    isActive: catalog.isActive,
    welcomeTitle: catalog.welcomeTitle || '',
    welcomeMessage: catalog.welcomeMessage || '',
    logoUrl: catalog.logoUrl || '',
    primaryColor: catalog.primaryColor || '#007bff',
    secondaryColor: catalog.secondaryColor || '#6c757d',
    bannerUrl: catalog.bannerUrl || '',
    bannerImages: catalog.bannerImages || [],
    contactPhone: catalog.contactPhone || '',
    contactEmail: catalog.contactEmail || '',
    contactAddress: catalog.contactAddress || '',
    socialFacebook: catalog.socialFacebook || '',
    socialInstagram: catalog.socialInstagram || '',
    socialWhatsapp: catalog.socialWhatsapp || '',
    featuredProductIds: catalog.featuredProductIds || [],
    featuredCategoryIds: catalog.featuredCategoryIds || [],
    faviconUrl: catalog.faviconUrl || '',
    pageTitle: catalog.pageTitle || '',
    stockBranchId: catalog.stockBranchId || catalog.effectiveStockBranchId || null,
    lowStockThreshold: catalog.lowStockThreshold ?? 5,
    // Configuración de envíos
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

  // Estados para datos adicionales
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [branches, setBranches] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [loadingBranches, setLoadingBranches] = useState(false);
  const [shippingBoxesCount, setShippingBoxesCount] = useState(0);
  const [stripeConnectActive, setStripeConnectActive] = useState(false);

  // Hooks de validación y progreso
  const validation = useCatalogValidation(config, false);
  const progressConfig = {
    ...config,
    shippingBoxesCount,
    stripeConnectActive,
  };
  const progress = useCatalogProgress(progressConfig);

  // Auto-guardado
  const autoSave = useAutoSave({
    data: config,
    onSave: async (data) => {
      try {
        await fetch('/api/online-catalog/config', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data)
        });
      } catch (error) {
        console.error('Auto-save error:', error);
      }
    },
    delay: 30000,
    enabled: true,
    storageKey: `catalog-draft-${catalog.id}`,
  });

  // Cargar productos, categorías, sucursales, configuración de envíos y estado de pagos
  useEffect(() => {
    loadProducts();
    loadCategories();
    loadBranches();
    loadShippingConfig();
    loadStripeConnectStatus();
  }, []);

  // Ocultar progreso por defecto si está al 100%
  useEffect(() => {
    if (progress.overallPercentage === 100) {
      setShowProgress(false);
    }
  }, [progress.overallPercentage]);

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

  const loadBranches = async () => {
    try {
      setLoadingBranches(true);
      const response = await fetch('/api/branches?status=ACTIVE');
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

  const loadShippingConfig = async () => {
    try {
      const response = await fetch('/api/shipping/config');
      if (response.ok) {
        const data = await response.json();
        if (data.config) {
          setConfig(prev => ({
            ...prev,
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
          }));
          // Contar cajas activas
          if (data.config.boxes) {
            const activeBoxes = data.config.boxes.filter(box => box.isActive).length;
            setShippingBoxesCount(activeBoxes);
          }
        }
      }
    } catch (error) {
      console.error('Error cargando configuración de envíos:', error);
    }
  };

  const loadStripeConnectStatus = async () => {
    try {
      const response = await fetch('/api/stripe-connect/account');
      if (response.ok) {
        const data = await response.json();
        setStripeConnectActive(data.chargesEnabled === true);
      }
    } catch (error) {
      console.error('Error cargando estado de Stripe Connect:', error);
    }
  };

  const getCurrentDomain = () => {
    if (typeof window !== 'undefined') {
      return window.location.origin;
    }
    return 'localhost:3000';
  };

  const catalogUrl = `${getCurrentDomain()}/shop/${catalog.subdomain}`;

  const handleCopyUrl = () => {
    navigator.clipboard.writeText(catalogUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleImageUpload = async (file, field) => {
    if (!file) {
      setConfig({ ...config, [field]: '' });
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
        setConfig({ ...config, [field]: data.url });
      } else {
        showToast(data.error || 'Error al subir la imagen', 'error');
      }
    } catch (error) {
      console.error('Error subiendo imagen:', error);
      showToast('Error al subir la imagen', 'error');
    }
  };

  const handleBannerImageAdd = async (file) => {
    if (!file) return;

    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/online-catalog/upload-banner', {
        method: 'POST',
        body: formData
      });

      const data = await response.json();
      if (response.ok) {
        setConfig({
          ...config,
          bannerImages: [...config.bannerImages, data.url]
        });
      } else {
        showToast(data.error || 'Error al subir la imagen', 'error');
      }
    } catch (error) {
      console.error('Error subiendo imagen:', error);
      showToast('Error al subir la imagen', 'error');
    }
  };

  const handleBannerImageRemove = (index) => {
    const newImages = config.bannerImages.filter((_, i) => i !== index);
    setConfig({ ...config, bannerImages: newImages });
  };

  // Funciones para manejar toasts
  const showToast = (message, type = 'success') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(toast => toast.id !== id));
    }, 3000);
  };

  const dismissToast = (toastId) => {
    setToasts(prev => prev.filter(toast => toast.id !== toastId));
  };

  const handleSave = async () => {

    if (!validation.canSave) {
      const errorMessages = Object.values(validation.errors);
      const errorMessage = errorMessages.length > 0
        ? errorMessages[0]
        : 'No se puede guardar. Completa los campos requeridos.';
      showToast(errorMessage, 'error');
      return;
    }

    try {
      setSaving(true);

      const response = await fetch('/api/online-catalog/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al guardar la configuración');
      }

      // Guardar configuración de envíos si hay datos
      if (config.pickupStreet || config.pickupNumber || config.pickupZipCode) {
        try {
          const shippingData = {
            pickupCompany: config.pickupCompany,
            pickupRfc: config.pickupRfc,
            pickupFirstName: config.pickupFirstName,
            pickupLastName: config.pickupLastName,
            pickupEmail: config.pickupEmail,
            pickupPhone: config.pickupPhone,
            pickupStreet: config.pickupStreet,
            pickupNumber: config.pickupNumber,
            pickupIntNumber: config.pickupIntNumber,
            pickupSuburb: config.pickupSuburb,
            pickupCity: config.pickupCity,
            pickupState: config.pickupState,
            pickupZipCode: config.pickupZipCode,
            pickupReferences: config.pickupReferences,
            pickupCrossStreet: config.pickupCrossStreet,
            pickupAvailableDays: config.pickupAvailableDays || [1, 2, 3, 4, 5],
          };

          const shippingResponse = await fetch('/api/shipping/config', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(shippingData)
          });

          if (!shippingResponse.ok) {
            console.error('Error al guardar configuración de envíos');
          }
        } catch (error) {
          console.error('Error guardando configuración de envíos:', error);
        }
      }

      showToast('Configuración guardada exitosamente', 'success');
      autoSave.clearDraft();

      if (onSave) {
        onSave(data.catalog);
      }
    } catch (error) {
      console.error('Error guardando configuración:', error);
      showToast(error.message || 'Error al guardar la configuración', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = () => {
    if (config.isActive) {
      if (window.confirm('¿Estás seguro de que deseas desactivar tu catálogo? Los clientes no podrán acceder a él.')) {
        setConfig({ ...config, isActive: false });
      }
    } else {
      setConfig({ ...config, isActive: true });
    }
  };

  // Detectar el preset seleccionado basado en los colores actuales
  const getSelectedPreset = () => {
    return findPresetByColors(config.primaryColor, config.secondaryColor);
  };

  // Manejar selección de preset
  const handlePresetSelect = (preset) => {
    setConfig({
      ...config,
      primaryColor: preset.primaryColor,
      secondaryColor: preset.secondaryColor,
    });
  };

  // Detectar la familia del preset seleccionado
  useEffect(() => {
    const selectedPreset = findPresetByColors(config.primaryColor, config.secondaryColor);
    if (selectedPreset) {
      // Encontrar la familia del preset seleccionado
      for (const family of Object.values(COLOR_FAMILIES)) {
        const preset = COLOR_PRESETS[family].find(p => p.id === selectedPreset.id);
        if (preset) {
          setSelectedColorFamily(family);
          break;
        }
      }
    }
  }, [config.primaryColor, config.secondaryColor]);

  const getSectionProgress = (sectionId) => {
    return progress.sections.find(s => s.id === sectionId);
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'complete':
        return <Check size={14} className={styles.menuIconComplete} />;
      case 'incomplete':
        return <AlertCircle size={14} className={styles.menuIconIncomplete} />;
      case 'optional':
        return <Info size={14} className={styles.menuIconOptional} />;
      default:
        return null;
    }
  };

  const renderSectionContent = () => {
    switch (activeSection) {
      case 'main-info':
        return (
          <div className={styles.sectionContent}>
            <h2 className={styles.sectionTitle}>Información Principal</h2>
            <p className={styles.sectionDescription}>Datos fundamentales y configuración SEO de tu catálogo</p>

            {/* Información Básica */}
            <Card
              title={
                <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Settings size={20} />
                  Información Básica
                </span>
              }
              subtitle="Datos fundamentales de tu catálogo"
              className={styles.sectionCard}
            >
              <TextInput
                label="Nombre de tu tienda"
                value={config.welcomeTitle}
                onChange={(value) => setConfig({ ...config, welcomeTitle: value })}
                placeholder="Mi Tienda"
                required
                maxLength={50}
                helperText={`Este nombre aparecerá en el encabezado de tu catálogo${config.welcomeTitle ? ` (${config.welcomeTitle.length}/50)` : ''}`}
                error={validation.errors.welcomeTitle}
              />

              <TextArea
                label="Mensaje de Bienvenida"
                value={config.welcomeMessage}
                onChange={(value) => setConfig({ ...config, welcomeMessage: value })}
                placeholder="Explora nuestros productos..."
                rows={4}
                maxLength={200}
                helperText={`Un mensaje corto que recibirá a tus visitantes${config.welcomeMessage ? ` (${config.welcomeMessage.length}/200)` : ''}`}
              />
            </Card>

            {/* SEO y Configuración Avanzada */}
            <Card
              title={
                <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Search size={20} />
                  SEO y Configuración Avanzada
                </span>
              }
              subtitle="Optimización para motores de búsqueda"
              className={styles.sectionCard}
            >
              <ImageUploadWithPreview
                label="Favicon (Icono de la pestaña)"
                value={config.faviconUrl}
                onChange={(file) => handleImageUpload(file, 'faviconUrl')}
                recommendedDimensions="32×32"
                maxSize={1}
              />

              <FieldWithTooltip
                label="Título de la Página"
                optional
                tooltip="Este título aparecerá en la pestaña del navegador y en resultados de búsqueda"
                characterCount={config.pageTitle.length}
                maxCharacters={60}
                warning={validation.warnings.pageTitle}
              >
                <input
                  type="text"
                  value={config.pageTitle}
                  onChange={(e) => setConfig({ ...config, pageTitle: e.target.value })}
                  placeholder="Mi Empresa - Catálogo en Línea"
                  className={styles.input}
                />
              </FieldWithTooltip>
            </Card>
          </div>
        );

      case 'visual-identity':
        return (
          <div className={styles.sectionContent}>
            <h2 className={styles.sectionTitle}>Identidad Visual</h2>
            <p className={styles.sectionDescription}>Logo, colores y banners</p>

            {/* Logo */}
            <div className={styles.visualGroup}>
              <h3 className={styles.groupTitle}>Logo</h3>
              <p className={styles.groupDescription}>
                El logo aparecerá en el encabezado de tu catálogo. Usa una imagen horizontal con fondo transparente.
              </p>
              <ImageUploadWithPreview
                label="Logo del Catálogo"
                value={config.logoUrl}
                onChange={(file) => handleImageUpload(file, 'logoUrl')}
                required
                recommendedDimensions="400×100"
                recommendedRatio="4:1"
                maxSize={5}
                error={validation.errors.logoUrl}
              />
            </div>

            {/* Colores */}
            <div className={styles.visualGroup}>
              <h3 className={styles.groupTitle}>Colores de tu Marca</h3>
              <p className={styles.groupDescription}>
                Selecciona una familia de colores y elige el preset que mejor represente tu marca. Cada preset incluye un color principal y secundario que contrastan perfectamente.
              </p>

              {/* Selector de Familias */}
              <div className={styles.colorFamilySelector}>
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
                  const selectedPreset = getSelectedPreset();
                  const isSelected = selectedPreset?.id === preset.id;
                  return (
                    <ColorPresetCard
                      key={preset.id}
                      preset={preset}
                      isSelected={isSelected}
                      onClick={() => handlePresetSelect(preset)}
                    />
                  );
                })}
              </div>
            </div>

            {/* Banner Principal */}
            <div className={styles.visualGroup}>
              <h3 className={styles.groupTitle}>Banner Principal</h3>
              <p className={styles.groupDescription}>
                Imagen grande que se mostrará en la parte superior de tu catálogo. Esta imagen será estática (no cambia automáticamente).
              </p>
              <ImageUploadWithPreview
                label="Subir Banner Principal"
                value={config.bannerUrl}
                onChange={(file) => handleImageUpload(file, 'bannerUrl')}
                recommendedDimensions="1920×822"
                recommendedRatio="21:9"
                maxSize={5}
              />
            </div>

            {/* Banner Slider */}
            <div className={styles.visualGroup}>
              <h3 className={styles.groupTitle}>Banner con Slider (Carrusel)</h3>
              <p className={styles.groupDescription}>
                Crea un carrusel automático con múltiples imágenes. Si subes imágenes aquí, el banner principal se reemplazará por este slider.
              </p>

              {config.bannerImages.length > 0 && (
                <div className={styles.bannerImagesList}>
                  <label className={styles.label}>Imágenes del Slider ({config.bannerImages.length})</label>
                  <div className={styles.bannerImagesGrid}>
                    {config.bannerImages.map((image, index) => (
                      <div key={index} className={styles.bannerImageItem}>
                        <img src={image} alt={`Banner ${index + 1}`} />
                        <button
                          type="button"
                          onClick={() => handleBannerImageRemove(index)}
                          className={styles.removeImageBtn}
                          title="Eliminar imagen"
                        >
                          <X size={16} />
                        </button>
                        <div className={styles.bannerImageNumber}>{index + 1}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className={styles.bannerAddContainer}>
                <ImageUploadWithPreview
                  label={config.bannerImages.length === 0 ? "Subir primera imagen del slider" : "Agregar otra imagen al slider"}
                  value={null}
                  onChange={handleBannerImageAdd}
                  recommendedDimensions="1920×822"
                  recommendedRatio="21:9"
                  maxSize={5}
                />
              </div>
            </div>
          </div>
        );

      case 'featured-content':
        return (
          <div className={styles.sectionContent}>
            <h2 className={styles.sectionTitle}>Contenido Destacado</h2>
            <p className={styles.sectionDescription}>Productos y categorías principales</p>

            {/* Tabs */}
            <div className={styles.tabsContainer}>
              <button
                type="button"
                className={`${styles.tab} ${activeFeaturedTab === 'products' ? styles.tabActive : ''}`}
                onClick={() => setActiveFeaturedTab('products')}
              >
                <Package size={18} />
                <span>Productos</span>
              </button>
              <button
                type="button"
                className={`${styles.tab} ${activeFeaturedTab === 'categories' ? styles.tabActive : ''}`}
                onClick={() => setActiveFeaturedTab('categories')}
              >
                <FolderTree size={18} />
                <span>Categorías</span>
              </button>
            </div>

            {/* Tab Panel: Productos */}
            {activeFeaturedTab === 'products' && (
              <div className={styles.tabPanel}>
                <div className={styles.tabPanelHeader}>
                  <div className={styles.tabPanelInfo}>
                    <h3 className={styles.tabPanelTitle}>Productos Destacados</h3>
                    <p className={styles.tabPanelDescription}>
                      Estos son productos de tu catálogo del sistema que están activos para el catálogo en línea.
                      Selecciona los productos que quieres destacar en la página principal de tu catálogo.
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    size="small"
                    icon={<Plus size={16} />}
                    onClick={() => {
                      // Disparar evento para navegar a productos
                      window.dispatchEvent(new CustomEvent('navigateToOption', {
                        detail: { optionId: 'catalog', screenId: 'products-list' }
                      }));
                    }}
                  >
                    Añadir más productos
                  </Button>
                </div>

                <FieldWithTooltip
                  label=""
                  required
                  tooltip="Estos productos aparecerán en la página principal de tu catálogo"
                  error={validation.errors.featuredProductIds}
                >
                  <ProductSelectorVisual
                    products={products}
                    selectedIds={config.featuredProductIds}
                    onChange={(ids) => setConfig({ ...config, featuredProductIds: ids })}
                    loading={loadingProducts}
                    showCounter={true}
                  />
                </FieldWithTooltip>
              </div>
            )}

            {/* Tab Panel: Categorías */}
            {activeFeaturedTab === 'categories' && (
              <div className={styles.tabPanel}>
                <div className={styles.tabPanelHeader}>
                  <div className={styles.tabPanelInfo}>
                    <h3 className={styles.tabPanelTitle}>Categorías Destacadas</h3>
                    <p className={styles.tabPanelDescription}>
                      Estas son categorías que tienes en tu sistema. Selecciona las categorías que quieres destacar
                      en la página principal de tu catálogo para facilitar la navegación de tus clientes.
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    size="small"
                    icon={<Plus size={16} />}
                    onClick={() => {
                      // Disparar evento para navegar a características (que incluye categorías)
                      window.dispatchEvent(new CustomEvent('navigateToOption', {
                        detail: { optionId: 'catalog', screenId: 'characteristics-main' }
                      }));
                      // Disparar evento adicional para activar la sección de categorías dentro de CharacteristicsMain
                      setTimeout(() => {
                        window.dispatchEvent(new CustomEvent('navigateToCharacteristicsScreen', {
                          detail: { screenId: 'categories' }
                        }));
                      }, 100);
                    }}
                  >
                    Añadir más categorías
                  </Button>
                </div>

                <FieldWithTooltip
                  label=""
                  optional
                  tooltip="Facilita la navegación mostrando categorías principales"
                  warning={validation.warnings.featuredCategoryIds}
                >
                  <CategorySelectorVisual
                    categories={categories}
                    selectedIds={config.featuredCategoryIds}
                    onChange={(ids) => setConfig({ ...config, featuredCategoryIds: ids })}
                    loading={loadingCategories}
                  />
                </FieldWithTooltip>
              </div>
            )}
          </div>
        );

      case 'contact-social':
        return (
          <div className={styles.sectionContent}>
            <h2 className={styles.sectionTitle}>Contacto y Redes Sociales</h2>
            <p className={styles.sectionDescription}>Información de contacto y redes sociales</p>

            {validation.errors.contact && (
              <div className={styles.sectionError}>
                <AlertCircle size={16} />
                <span>{validation.errors.contact}</span>
              </div>
            )}

            {/* Información de Contacto */}
            <Card
              title={
                <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Phone size={20} />
                  Información de Contacto
                </span>
              }
              subtitle="Proporciona al menos un método de contacto para que tus clientes puedan comunicarse contigo"
              className={styles.sectionCard}
            >
              <div className={styles.contactGrid}>
                <PhoneInput
                  label="Teléfono"
                  value={config.contactPhone}
                  onChange={(value) => setConfig({ ...config, contactPhone: value })}
                  placeholder="123 456 7890"
                  helperText="Ingresa tu número de teléfono"
                  error={validation.errors.contactPhone}
                  defaultCountryCode="+52"
                />

                <TextInput
                  label="Email"
                  type="email"
                  value={config.contactEmail}
                  onChange={(value) => {
                    // Permitir cualquier valor mientras se escribe, la validación se hace al guardar
                    setConfig({ ...config, contactEmail: value });
                  }}
                  placeholder="contacto@ejemplo.com"
                  helperText="Ejemplo: contacto@ejemplo.com"
                  error={validation.errors.contactEmail}
                  icon={Mail}
                />
              </div>

              <TextArea
                label="Dirección"
                value={config.contactAddress}
                onChange={(value) => setConfig({ ...config, contactAddress: value })}
                placeholder="Calle, Número, Colonia, Ciudad, Estado, Código Postal"
                rows={3}
                helperText="Dirección completa de tu negocio"
              />
            </Card>

            {/* Redes Sociales */}
            <Card
              title={
                <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Globe size={20} />
                  Redes Sociales
                </span>
              }
              subtitle="Agrega los enlaces de tus redes sociales para que los clientes puedan seguirte"
              className={styles.sectionCard}
            >
              <div className={styles.socialGrid}>
                <SocialInput
                  label="Facebook"
                  type="text"
                  value={config.socialFacebook}
                  onChange={(value) => setConfig({ ...config, socialFacebook: value })}
                  placeholder="tu-pagina"
                  helperText="Solo ingresa el nombre de tu página (ej: mi-empresa)"
                  error={validation.errors.socialFacebook}
                  icon={Facebook}
                  prefix="https://facebook.com/"
                />

                <SocialInput
                  label="Instagram"
                  type="text"
                  value={config.socialInstagram}
                  onChange={(value) => setConfig({ ...config, socialInstagram: value })}
                  placeholder="tu-cuenta"
                  helperText="Solo ingresa tu nombre de usuario (ej: @miempresa)"
                  error={validation.errors.socialInstagram}
                  icon={Instagram}
                  prefix="https://instagram.com/"
                />

                <PhoneInput
                  label="WhatsApp"
                  value={config.socialWhatsapp}
                  onChange={(value) => setConfig({ ...config, socialWhatsapp: value })}
                  placeholder="123 456 7890"
                  helperText="Número de WhatsApp para contacto directo"
                  error={validation.errors.socialWhatsapp}
                  defaultCountryCode="+52"
                  icon={MessageCircle}
                />
              </div>
            </Card>
          </div>
        );

      case 'stock-management':
        // Determinar la sucursal efectiva a mostrar
        const effectiveBranchId = config.stockBranchId || catalog.effectiveStockBranchId || null;
        const effectiveBranch = branches.find(b => b.id === effectiveBranchId) || catalog.stockBranch;

        // Preparar opciones para el Select de sucursales
        const branchOptions = [
          { value: '', label: 'Usar sucursal principal (por defecto)' },
          ...branches.map(branch => ({
            value: branch.id,
            label: `${branch.name}${branch.isDefault ? ' (Principal)' : ''}`
          }))
        ];

        return (
          <div className={styles.sectionContent}>
            <h2 className={styles.sectionTitle}>Inventario y Envíos</h2>
            <p className={styles.sectionDescription}>Configuración de inventario y dirección de recolección para envíos</p>

            {/* Sección de Inventario */}
            <Card
              title="Inventario"
              subtitle="Configuración de inventario para el catálogo en línea"
              className={styles.sectionCard}
            >
              <Select
                label="Sucursal para Stock del Catálogo"
                value={config.stockBranchId || ''}
                onChange={(value) => setConfig({ ...config, stockBranchId: value || null })}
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

              {effectiveBranch && !loadingBranches && (
                <p style={{ marginTop: '8px', color: '#666', fontSize: '0.875rem' }}>
                  <strong>Sucursal activa:</strong> {effectiveBranch.name} {effectiveBranch.code && `(${effectiveBranch.code})`}
                </p>
              )}

              <TextInput
                label="Umbral de Stock Bajo"
                type="number"
                value={config.lowStockThreshold?.toString() || '5'}
                onChange={(value) => {
                  const numValue = parseInt(value, 10);
                  if (!isNaN(numValue) && numValue >= 1) {
                    setConfig({ ...config, lowStockThreshold: numValue });
                  } else if (value === '') {
                    setConfig({ ...config, lowStockThreshold: 5 });
                  }
                }}
                placeholder="5"
                required
                helperText="Número de unidades mínimas para mostrar el aviso 'Últimas unidades' en los productos. Cuando el stock disponible esté por debajo o igual a este número, se mostrará el aviso."
                error={validation.errors.lowStockThreshold}
              />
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
              className={styles.sectionCard}
            >

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
                <TextInput
                  label="Empresa"
                  value={config.pickupCompany || ''}
                  onChange={(value) => setConfig({ ...config, pickupCompany: value })}
                  placeholder="Nombre de la empresa (opcional)"
                />
                <TextInput
                  label="RFC"
                  value={config.pickupRfc || ''}
                  onChange={(value) => setConfig({ ...config, pickupRfc: value })}
                  placeholder="RFC (opcional)"
                  maxLength={13}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
                <TextInput
                  label="Nombre"
                  value={config.pickupFirstName || ''}
                  onChange={(value) => setConfig({ ...config, pickupFirstName: value })}
                  placeholder="Nombre"
                  required
                />
                <TextInput
                  label="Apellidos"
                  value={config.pickupLastName || ''}
                  onChange={(value) => setConfig({ ...config, pickupLastName: value })}
                  placeholder="Apellidos"
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
                <TextInput
                  label="Email"
                  type="email"
                  value={config.pickupEmail || ''}
                  onChange={(value) => setConfig({ ...config, pickupEmail: value })}
                  placeholder="email@ejemplo.com"
                  required
                />
                <PhoneInput
                  label="Teléfono"
                  value={config.pickupPhone || ''}
                  onChange={(value) => setConfig({ ...config, pickupPhone: value })}
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: '16px', marginBottom: '16px' }}>
                <TextInput
                  label="Calle"
                  value={config.pickupStreet || ''}
                  onChange={(value) => setConfig({ ...config, pickupStreet: value })}
                  placeholder="Nombre de la calle"
                  required
                />
                <TextInput
                  label="Número Exterior"
                  value={config.pickupNumber || ''}
                  onChange={(value) => setConfig({ ...config, pickupNumber: value })}
                  placeholder="123"
                  required
                />
                <TextInput
                  label="Número Interior"
                  value={config.pickupIntNumber || ''}
                  onChange={(value) => setConfig({ ...config, pickupIntNumber: value })}
                  placeholder="A (opcional)"
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
                <TextInput
                  label="Colonia"
                  value={config.pickupSuburb || ''}
                  onChange={(value) => setConfig({ ...config, pickupSuburb: value })}
                  placeholder="Nombre de la colonia"
                  required
                />
                <TextInput
                  label="Ciudad"
                  value={config.pickupCity || ''}
                  onChange={(value) => setConfig({ ...config, pickupCity: value })}
                  placeholder="Ciudad (opcional)"
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
                <TextInput
                  label="Estado"
                  value={config.pickupState || ''}
                  onChange={(value) => setConfig({ ...config, pickupState: value })}
                  placeholder="Estado (opcional)"
                />
                <TextInput
                  label="Código Postal"
                  value={config.pickupZipCode || ''}
                  onChange={(value) => setConfig({ ...config, pickupZipCode: value })}
                  placeholder="12345"
                  maxLength={5}
                  required
                />
              </div>

              <TextInput
                label="Referencias"
                value={config.pickupReferences || ''}
                onChange={(value) => setConfig({ ...config, pickupReferences: value })}
                placeholder="Referencias adicionales (opcional)"
              />

              <TextInput
                label="Entre calles"
                value={config.pickupCrossStreet || ''}
                onChange={(value) => setConfig({ ...config, pickupCrossStreet: value })}
                placeholder="Entre calle X y calle Y (opcional)"
              />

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
                    const isSelected = (config.pickupAvailableDays || []).includes(day.value);
                    return (
                      <button
                        key={day.value}
                        type="button"
                        onClick={() => {
                          const currentDays = config.pickupAvailableDays || [];
                          const newDays = isSelected
                            ? currentDays.filter(d => d !== day.value)
                            : [...currentDays, day.value].sort((a, b) => a - b);
                          setConfig({ ...config, pickupAvailableDays: newDays });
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
                {(!config.pickupAvailableDays || config.pickupAvailableDays.length === 0) && (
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
              <ShippingBoxesManager onBoxesChange={(count) => {
                setShippingBoxesCount(count);
                // Recargar configuración para actualizar el progreso
                loadShippingConfig();
              }} />
            </Card>
          </div>
        );

      case 'payments':
        return (
          <div className={styles.sectionContent}>
            <h2 className={styles.sectionTitle}>Pagos</h2>
            <p className={styles.sectionDescription}>Configuración de pagos en línea e historial de transacciones</p>

            {/* Configuración de Pagos Online */}
            <Card
              title={
                <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <CreditCard size={20} />
                  Pagos Online
                </span>
              }
              subtitle="Recibe pagos con tarjeta directamente en tu catálogo"
              className={styles.sectionCard}
            >
              <StripeConnectSection 
                hideHeader={true} 
                onStatusChange={(isActive) => {
                  setStripeConnectActive(isActive);
                }}
              />
            </Card>

            {/* Historial de Pagos */}
            <PaymentsHistorySection />
          </div>
        );



      default:
        return null;
    }
  };

  return (
    <div className={styles.container}>
      {/* Header Compacto con Progress Indicator integrado */}
      <div className={styles.header}>
        <div className={styles.headerTop}>
          <div className={styles.headerLeft}>
            <Globe size={20} className={styles.headerIcon} />
            <h1 className={styles.headerTitle}>Catálogo en Línea</h1>
            <button
              type="button"
              onClick={handleToggleActive}
              className={`${styles.statusChip} ${config.isActive ? styles.statusActive : styles.statusInactive}`}
            >
              {config.isActive ? 'ACTIVO' : 'INACTIVO'}
            </button>
          </div>
          <div className={styles.headerRight}>
            <button
              type="button"
              onClick={handleCopyUrl}
              className={styles.urlChip}
              title="Copiar URL"
            >
              <span className={styles.urlText}>{catalogUrl}</span>
              {copied ? <Check size={14} /> : <Copy size={14} />}
            </button>
            <Button
              variant="secondary"
              size="small"
              icon={<Eye size={16} />}
              onClick={() => window.open(catalogUrl, '_blank', 'noopener,noreferrer')}
            >
              Ver Catálogo
            </Button>
          </div>
        </div>
        <div className={styles.headerProgress}>
          <div className={styles.progressHeader}>
            <Button
              variant="text"
              size="small"
              onClick={() => setShowProgress(!showProgress)}
              icon={showProgress ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              style={{ padding: '4px 8px', minHeight: 'auto' }}
            >
              {showProgress ? 'Ocultar' : 'Mostrar'} Progreso
            </Button>
          </div>
          {showProgress && (
            <ProgressIndicator
              overallPercentage={progress.overallPercentage}
              sections={progress.sections}
              totalFields={progress.totalFields}
              completedFields={progress.completedFields}
              onSectionClick={(sectionId) => setActiveSection(sectionId)}
            />
          )}
        </div>
      </div>

      {/* Main Layout: Sidebar + Content */}
      <div className={styles.mainLayout}>
        {/* Sidebar */}
        <div className={styles.sidebar}>
          <nav className={styles.sidebarNav}>
            {SECTIONS.map((section) => {
              const sectionProgress = getSectionProgress(section.id);
              const Icon = section.icon;
              return (
                <button
                  key={section.id}
                  type="button"
                  onClick={() => setActiveSection(section.id)}
                  className={`${styles.sidebarItem} ${activeSection === section.id ? styles.sidebarItemActive : ''}`}
                  title={section.name}
                >
                  <div className={styles.sidebarItemLeft}>
                    <Icon size={14} className={styles.sidebarIcon} />
                    <span className={styles.sidebarItemName}>{section.name}</span>
                  </div>
                  <div className={styles.sidebarItemRight}>
                    {sectionProgress && (
                      <>
                        {getStatusIcon(sectionProgress.status)}
                        <span className={styles.sidebarPercentage}>{sectionProgress.percentage}%</span>
                      </>
                    )}
                  </div>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Content Area */}
        <div className={styles.contentArea}>
          {renderSectionContent()}
        </div>
      </div>

      {/* Auto-save indicator */}
      {autoSave.isSaving && (
        <div className={styles.autoSaveIndicator}>
          <Loader2 size={12} className={styles.autoSaveSpinner} />
          <span>Guardando borrador...</span>
        </div>
      )}

      {/* Toast Container */}
      {toasts.length > 0 && (
        <div className={styles.toastContainer}>
          {toasts.map(toast => (
            <Toast
              key={toast.id}
              id={toast.id}
              type={toast.type}
              message={toast.message}
              autoClose
              autoCloseMs={3000}
              onClose={dismissToast}
            />
          ))}
        </div>
      )}

      {/* Footer Compacto */}
      <div className={styles.footer}>
        <Button
          onClick={handleSave}
          disabled={saving || !validation.canSave}
          variant="primary"
          loading={saving}
          icon={!saving ? <Check size={18} /> : undefined}
        >
          {saving ? 'Guardando...' : 'Guardar Cambios'}
        </Button>
      </div>
    </div>
  );
};

export default OnlineCatalogAdvancedSettings;
