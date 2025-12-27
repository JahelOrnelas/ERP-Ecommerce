import { useMemo } from 'react';
import { CatalogConfig } from './useCatalogValidation';

export interface SectionProgress {
  id: string;
  name: string;
  status: 'complete' | 'incomplete' | 'optional';
  percentage: number;
  missingFields: string[];
  totalFields: number;
  completedFields: number;
}

export interface CatalogProgress {
  overallPercentage: number;
  sections: SectionProgress[];
  totalFields: number;
  completedFields: number;
  isComplete: boolean;
}

export interface ExtendedCatalogConfig extends CatalogConfig {
  // Campos de envíos
  pickupStreet?: string;
  pickupNumber?: string;
  pickupZipCode?: string;
  pickupSuburb?: string;
  pickupEmail?: string;
  pickupPhone?: string;
  shippingBoxesCount?: number;
  // Estado de pagos
  stripeConnectActive?: boolean;
}

export const useCatalogProgress = (config: CatalogConfig | ExtendedCatalogConfig): CatalogProgress => {
  const progress = useMemo(() => {
    // Sección 1: Información Principal (fusiona Información Básica + SEO)
    const mainInfoFields = [
      { name: 'Nombre de empresa', value: config.welcomeTitle, required: true },
      { name: 'Mensaje de bienvenida', value: config.welcomeMessage, required: false },
      { name: 'Favicon', value: config.faviconUrl, required: false },
      { name: 'Título de página', value: config.pageTitle, required: false },
    ];

    const mainInfoCompleted = mainInfoFields.filter(f => f.value && f.value.trim() !== '').length;
    const mainInfoRequired = mainInfoFields.filter(f => f.required).length;
    const mainInfoTotal = mainInfoFields.length;
    const mainInfoMissing = mainInfoFields.filter(f => f.required && (!f.value || f.value.trim() === '')).map(f => f.name);

    const mainInfoSection: SectionProgress = {
      id: 'main-info',
      name: 'Información Principal',
      status: mainInfoMissing.length === 0 ? 'complete' : 'incomplete',
      percentage: Math.round((mainInfoCompleted / mainInfoTotal) * 100),
      missingFields: mainInfoMissing,
      totalFields: mainInfoTotal,
      completedFields: mainInfoCompleted,
    };

    // Sección 2: Identidad Visual
    const visualFields = [
      { name: 'Logo', value: config.logoUrl, required: true },
      { name: 'Color principal', value: config.primaryColor, required: false },
      { name: 'Color secundario', value: config.secondaryColor, required: false },
      { name: 'Banner principal', value: config.bannerUrl || (config.bannerImages && config.bannerImages.length > 0), required: false },
    ];

    const visualCompleted = visualFields.filter(f => {
      if (f.name === 'Banner principal') {
        return config.bannerUrl || (config.bannerImages && config.bannerImages.length > 0);
      }
      return f.value && (typeof f.value === 'string' ? f.value.trim() !== '' : true);
    }).length;
    const visualRequired = visualFields.filter(f => f.required).length;
    const visualTotal = visualFields.length;
    const visualMissing = visualFields.filter(f => {
      if (f.name === 'Banner principal') {
        return false; // Banner no es obligatorio
      }
      return f.required && (!f.value || (typeof f.value === 'string' && f.value.trim() === ''));
    }).map(f => f.name);

    const visualSection: SectionProgress = {
      id: 'visual-identity',
      name: 'Identidad Visual',
      status: visualMissing.length === 0 ? 'complete' : 'incomplete',
      percentage: Math.round((visualCompleted / visualTotal) * 100),
      missingFields: visualMissing,
      totalFields: visualTotal,
      completedFields: visualCompleted,
    };

    // Sección 3: Contenido Destacado
    const contentFields = [
      { name: 'Productos destacados', value: config.featuredProductIds && config.featuredProductIds.length > 0, required: true },
      { name: 'Categorías destacadas', value: config.featuredCategoryIds && config.featuredCategoryIds.length > 0, required: false },
    ];

    const contentCompleted = contentFields.filter(f => f.value).length;
    const contentRequired = contentFields.filter(f => f.required).length;
    const contentTotal = contentFields.length;
    const contentMissing = contentFields.filter(f => f.required && !f.value).map(f => f.name);

    const contentSection: SectionProgress = {
      id: 'featured-content',
      name: 'Contenido Destacado',
      status: contentMissing.length === 0 ? 'complete' : 'incomplete',
      percentage: Math.round((contentCompleted / contentTotal) * 100),
      missingFields: contentMissing,
      totalFields: contentTotal,
      completedFields: contentCompleted,
    };

    // Sección 4: Contacto y Redes
    const hasPhone = config.contactPhone && config.contactPhone.trim() !== '';
    const hasEmail = config.contactEmail && config.contactEmail.trim() !== '';
    const hasWhatsapp = config.socialWhatsapp && config.socialWhatsapp.trim() !== '';
    const hasAnyContact = hasPhone || hasEmail || hasWhatsapp;

    const contactFields = [
      { name: 'Al menos un método de contacto', value: hasAnyContact, required: true },
      { name: 'Dirección', value: config.contactAddress, required: false },
      { name: 'Facebook', value: config.socialFacebook, required: false },
      { name: 'Instagram', value: config.socialInstagram, required: false },
    ];

    const contactCompleted = contactFields.filter(f => {
      if (f.name === 'Al menos un método de contacto') {
        return f.value;
      }
      return f.value && f.value.trim() !== '';
    }).length;
    const contactRequired = contactFields.filter(f => f.required).length;
    const contactTotal = contactFields.length;
    const contactMissing = contactFields.filter(f => {
      if (f.name === 'Al menos un método de contacto') {
        return f.required && !f.value;
      }
      return f.required && (!f.value || f.value.trim() === '');
    }).map(f => f.name);

    const contactSection: SectionProgress = {
      id: 'contact-social',
      name: 'Contacto y Redes',
      status: contactMissing.length === 0 ? 'complete' : 'incomplete',
      percentage: Math.round((contactCompleted / contactTotal) * 100),
      missingFields: contactMissing,
      totalFields: contactTotal,
      completedFields: contactCompleted,
    };

    // Sección 5: Inventario y Envíos (opcional)
    const extendedConfig = config as ExtendedCatalogConfig;
    const hasPickupStreet = extendedConfig.pickupStreet && extendedConfig.pickupStreet.trim() !== '';
    const hasPickupNumber = extendedConfig.pickupNumber && extendedConfig.pickupNumber.trim() !== '';
    const hasPickupZipCode = extendedConfig.pickupZipCode && extendedConfig.pickupZipCode.trim() !== '';
    const hasPickupSuburb = extendedConfig.pickupSuburb && extendedConfig.pickupSuburb.trim() !== '';
    const hasPickupEmail = extendedConfig.pickupEmail && extendedConfig.pickupEmail.trim() !== '';
    const hasPickupPhone = extendedConfig.pickupPhone && extendedConfig.pickupPhone.trim() !== '';
    const hasCompleteAddress = hasPickupStreet && hasPickupNumber && hasPickupZipCode && hasPickupSuburb && hasPickupEmail && hasPickupPhone;
    const hasEnoughBoxes = (extendedConfig.shippingBoxesCount || 0) >= 3;

    const shippingFields = [
      { name: 'Dirección de recolección completa', value: hasCompleteAddress, required: false },
      { name: 'Al menos 3 cajas de envío', value: hasEnoughBoxes, required: false },
    ];

    const shippingCompleted = shippingFields.filter(f => f.value).length;
    const shippingTotal = shippingFields.length;

    const shippingSection: SectionProgress = {
      id: 'stock-management',
      name: 'Inventario y Envíos',
      status: shippingCompleted === shippingTotal ? 'complete' : 'optional',
      percentage: Math.round((shippingCompleted / shippingTotal) * 100),
      missingFields: shippingFields.filter(f => !f.value).map(f => f.name),
      totalFields: shippingTotal,
      completedFields: shippingCompleted,
    };

    // Sección 6: Pagos Online (opcional)
    const paymentsFields = [
      { name: 'Cuenta Stripe Connect activa', value: extendedConfig.stripeConnectActive === true, required: false },
    ];

    const paymentsCompleted = paymentsFields.filter(f => f.value).length;
    const paymentsTotal = paymentsFields.length;

    const paymentsSection: SectionProgress = {
      id: 'payments',
      name: 'Pagos Online',
      status: paymentsCompleted === paymentsTotal ? 'complete' : 'optional',
      percentage: Math.round((paymentsCompleted / paymentsTotal) * 100),
      missingFields: paymentsFields.filter(f => !f.value).map(f => f.name),
      totalFields: paymentsTotal,
      completedFields: paymentsCompleted,
    };

    // Calcular progreso global (solo secciones obligatorias para el porcentaje)
    const requiredSections = [mainInfoSection, visualSection, contentSection, contactSection];
    const optionalSections = [shippingSection, paymentsSection];
    const allSections = [...requiredSections, ...optionalSections];

    // Para el porcentaje general, solo contar secciones obligatorias
    const totalFields = requiredSections.reduce((sum, s) => sum + s.totalFields, 0);
    const completedFields = requiredSections.reduce((sum, s) => sum + s.completedFields, 0);
    const overallPercentage = Math.round((completedFields / totalFields) * 100);

    // Verificar si está completo (todas las secciones obligatorias completas)
    const isComplete = requiredSections
      .filter(s => s.status !== 'optional')
      .every(s => s.status === 'complete');

    return {
      overallPercentage,
      sections: allSections,
      totalFields,
      completedFields,
      isComplete,
    };
  }, [config]);

  return progress;
};

// Helper para obtener el estado visual de una sección
export const getSectionStatusIcon = (status: SectionProgress['status']): string => {
  switch (status) {
    case 'complete':
      return '✓';
    case 'incomplete':
      return '⚠';
    case 'optional':
      return 'ⓘ';
    default:
      return '';
  }
};

// Helper para obtener el color de una sección
export const getSectionStatusColor = (status: SectionProgress['status']): string => {
  switch (status) {
    case 'complete':
      return 'var(--md-success-600)';
    case 'incomplete':
      return 'var(--md-warning-600)';
    case 'optional':
      return 'var(--md-info-600)';
    default:
      return 'var(--md-text-secondary)';
  }
};
