import { useMemo } from 'react';

export interface CatalogConfig {
  subdomain?: string;
  logoUrl?: string | null;
  primaryColor?: string;
  secondaryColor?: string;
  welcomeTitle?: string;
  welcomeMessage?: string;
  contactPhone?: string;
  contactEmail?: string;
  contactAddress?: string;
  socialFacebook?: string;
  socialInstagram?: string;
  socialWhatsapp?: string;
  bannerUrl?: string | null;
  bannerImages?: string[];
  featuredProductIds?: string[];
  featuredCategoryIds?: string[];
  faviconUrl?: string | null;
  pageTitle?: string;
}

export interface FieldValidation {
  isValid: boolean;
  error?: string;
  warning?: string;
}

export interface ValidationResult {
  isValid: boolean;
  errors: Record<string, string>;
  warnings: Record<string, string>;
  canActivate: boolean;
  canSave: boolean;
}

export const useCatalogValidation = (config: CatalogConfig, isActivating: boolean = false) => {
  const validations = useMemo(() => {
    const errors: Record<string, string> = {};
    const warnings: Record<string, string> = {};

    // Validación de subdominio (solo al activar)
    if (isActivating) {
      if (!config.subdomain || config.subdomain.trim().length === 0) {
        errors.subdomain = 'El subdominio es obligatorio';
      } else if (config.subdomain.length < 3) {
        errors.subdomain = 'El subdominio debe tener al menos 3 caracteres';
      } else if (config.subdomain.length > 63) {
        errors.subdomain = 'El subdominio no puede tener más de 63 caracteres';
      } else if (!/^[a-z0-9][a-z0-9-]*[a-z0-9]$/.test(config.subdomain)) {
        errors.subdomain = 'El subdominio solo puede contener letras minúsculas, números y guiones, y debe empezar y terminar con letra o número';
      }
    }

    // Validación de logo (obligatorio solo al activar, opcional en edición)
    if (isActivating && (!config.logoUrl || config.logoUrl.trim() === '')) {
      errors.logoUrl = 'El logo es obligatorio para activar tu catálogo';
    }

    // Validación de nombre de empresa (obligatorio solo al activar, opcional en edición)
    if (isActivating && (!config.welcomeTitle || config.welcomeTitle.trim() === '')) {
      errors.welcomeTitle = 'El nombre de tu empresa es obligatorio';
    }

    // Validación de productos destacados (obligatorio solo al activar, opcional en edición)
    if (isActivating) {
      if (!config.featuredProductIds || config.featuredProductIds.length === 0) {
        errors.featuredProductIds = 'Debes seleccionar al menos 1 producto destacado';
      }
    }

    // Validación de al menos un método de contacto (obligatorio solo al activar, opcional en edición)
    if (isActivating) {
      const hasPhone = config.contactPhone && config.contactPhone.trim() !== '';
      const hasEmail = config.contactEmail && config.contactEmail.trim() !== '';
      const hasWhatsapp = config.socialWhatsapp && config.socialWhatsapp.trim() !== '';

      if (!hasPhone && !hasEmail && !hasWhatsapp) {
        errors.contact = 'Debes proporcionar al menos un método de contacto: teléfono, email o WhatsApp';
      }
    }

    // Validación de formato de email
    if (config.contactEmail && config.contactEmail.trim() !== '') {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(config.contactEmail)) {
        errors.contactEmail = 'El formato del email no es válido. Ejemplo: contacto@ejemplo.com';
      }
    }

    // Validación de formato de teléfono (al menos 10 dígitos, sin contar la LADA)
    if (config.contactPhone && config.contactPhone.trim() !== '') {
      // Extraer solo el número sin la LADA (remover código de país y espacios)
      const phoneMatch = config.contactPhone.match(/^\+\d{1,3}\s*(.+)$/);
      const numberOnly = phoneMatch ? phoneMatch[1].replace(/\D/g, '') : config.contactPhone.replace(/\D/g, '');

      if (numberOnly.length < 10) {
        errors.contactPhone = 'El teléfono debe tener al menos 10 dígitos (sin contar la LADA). Ejemplo: +52 123 456 7890';
      }
    }

    // Validación de formato de WhatsApp (al menos 10 dígitos, sin contar la LADA)
    if (config.socialWhatsapp && config.socialWhatsapp.trim() !== '') {
      // Extraer solo el número sin la LADA (remover código de país y espacios)
      const whatsappMatch = config.socialWhatsapp.match(/^\+\d{1,3}\s*(.+)$/);
      const numberOnly = whatsappMatch ? whatsappMatch[1].replace(/\D/g, '') : config.socialWhatsapp.replace(/\D/g, '');

      if (numberOnly.length < 10) {
        errors.socialWhatsapp = 'El WhatsApp debe tener al menos 10 dígitos (sin contar la LADA). Ejemplo: +52 123 456 7890';
      }
    }

    // Validación de redes sociales
    // El componente SocialInput guarda el valor con el prefijo (ej: https://facebook.com/jahel)
    // Necesitamos extraer solo la parte del nombre de usuario para validar
    if (config.socialFacebook && config.socialFacebook.trim() !== '') {
      // Extraer solo el nombre de usuario (remover el prefijo si está presente)
      let username = config.socialFacebook;
      if (username.includes('facebook.com/')) {
        username = username.split('facebook.com/')[1] || '';
      } else if (username.startsWith('https://') || username.startsWith('http://')) {
        // Si es una URL completa pero no de Facebook, es un error
        errors.socialFacebook = 'Solo ingresa el nombre de tu página, no la URL completa. Ejemplo: mi-empresa';
      }

      // Validar el nombre de usuario extraído
      if (username && username.trim() !== '') {
        if (username.includes(' ')) {
          errors.socialFacebook = 'El nombre no puede contener espacios. Ejemplo: mi-empresa';
        } else if (username.length < 1) {
          errors.socialFacebook = 'El nombre de la página no puede estar vacío';
        }
      }
    }

    if (config.socialInstagram && config.socialInstagram.trim() !== '') {
      // Extraer solo el nombre de usuario (remover el prefijo si está presente)
      let username = config.socialInstagram;
      if (username.includes('instagram.com/')) {
        username = username.split('instagram.com/')[1] || '';
        // Remover el @ si está presente
        username = username.replace(/^@/, '');
      } else if (username.startsWith('https://') || username.startsWith('http://')) {
        // Si es una URL completa pero no de Instagram, es un error
        errors.socialInstagram = 'Solo ingresa tu nombre de usuario, no la URL completa. Ejemplo: @miempresa';
      } else if (username.startsWith('@')) {
        // Si solo tiene @, removerlo para validar
        username = username.substring(1);
      }

      // Validar el nombre de usuario extraído
      if (username && username.trim() !== '') {
        if (username.includes(' ')) {
          errors.socialInstagram = 'El nombre de usuario no puede contener espacios. Ejemplo: @miempresa';
        } else if (username.length < 1) {
          errors.socialInstagram = 'El nombre de usuario no puede estar vacío';
        }
      }
    }

    // Validación de categorías destacadas (máximo 4)

    // Validación de colores (solo validar si el color tiene contenido completo pero formato inválido)
    const hexColorRegex = /^#[0-9A-Fa-f]{6}$/;
    // Solo validar si el color tiene 7 caracteres (incluyendo el #) pero no coincide con el formato
    // Esto permite que el usuario escriba sin errores mientras completa el color
    if (config.primaryColor && config.primaryColor.length === 7 && !hexColorRegex.test(config.primaryColor)) {
      errors.primaryColor = 'El color principal debe estar en formato hexadecimal. Ejemplo: #007bff';
    }
    if (config.secondaryColor && config.secondaryColor.length === 7 && !hexColorRegex.test(config.secondaryColor)) {
      errors.secondaryColor = 'El color secundario debe estar en formato hexadecimal. Ejemplo: #6c757d';
    }

    // ADVERTENCIAS (campos recomendados pero no obligatorios)

    if (!config.welcomeMessage || config.welcomeMessage.trim() === '') {
      warnings.welcomeMessage = 'Recomendamos agregar un mensaje de bienvenida para tus clientes';
    }

    if (!config.bannerUrl && (!config.bannerImages || config.bannerImages.length === 0)) {
      warnings.banner = 'Recomendamos agregar un banner para hacer tu catálogo más atractivo';
    }

    if (!config.featuredCategoryIds || config.featuredCategoryIds.length === 0) {
      warnings.featuredCategoryIds = 'Recomendamos seleccionar categorías destacadas para facilitar la navegación';
    }

    if (!config.faviconUrl || config.faviconUrl.trim() === '') {
      warnings.faviconUrl = 'Recomendamos agregar un favicon para que tu catálogo se vea profesional en el navegador';
    }

    if (!config.pageTitle || config.pageTitle.trim() === '') {
      warnings.pageTitle = 'Recomendamos agregar un título personalizado para mejorar el SEO';
    } else if (config.pageTitle.length > 60) {
      warnings.pageTitle = 'El título es muy largo. Para SEO óptimo, mantén entre 50-60 caracteres';
    }

    return { errors, warnings };
  }, [config, isActivating]);

  const result: ValidationResult = {
    isValid: Object.keys(validations.errors).length === 0,
    errors: validations.errors,
    warnings: validations.warnings,
    canActivate: isActivating && Object.keys(validations.errors).length === 0,
    canSave: Object.keys(validations.errors).length === 0,
  };

  return result;
};

// Helper para validar un campo específico
export const validateField = (fieldName: keyof CatalogConfig, value: any): FieldValidation => {
  const result: FieldValidation = { isValid: true };

  switch (fieldName) {
    case 'subdomain':
      if (!value || value.trim().length === 0) {
        result.isValid = false;
        result.error = 'El subdominio es obligatorio';
      } else if (value.length < 3) {
        result.isValid = false;
        result.error = 'Mínimo 3 caracteres';
      } else if (value.length > 63) {
        result.isValid = false;
        result.error = 'Máximo 63 caracteres';
      } else if (!/^[a-z0-9][a-z0-9-]*[a-z0-9]$/.test(value)) {
        result.isValid = false;
        result.error = 'Solo letras minúsculas, números y guiones';
      }
      break;

    case 'contactEmail':
      if (value && value.trim() !== '') {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(value)) {
          result.isValid = false;
          result.error = 'Formato de email inválido';
        }
      }
      break;

    case 'contactPhone':
    case 'socialWhatsapp':
      if (value && value.trim() !== '') {
        const digitsOnly = value.replace(/\D/g, '');
        if (digitsOnly.length < 10) {
          result.isValid = false;
          result.error = 'Mínimo 10 dígitos';
        }
      }
      break;

    case 'socialFacebook':
      if (value && value.trim() !== '') {
        if (value.startsWith('http://') || value.startsWith('https://')) {
          result.isValid = false;
          result.error = 'Solo ingresa el nombre, no la URL completa';
        } else if (value.includes(' ')) {
          result.isValid = false;
          result.error = 'No puede contener espacios';
        }
      }
      break;

    case 'socialInstagram':
      if (value && value.trim() !== '') {
        if (value.startsWith('http://') || value.startsWith('https://')) {
          result.isValid = false;
          result.error = 'Solo ingresa el nombre de usuario, no la URL completa';
        } else if (value.includes(' ')) {
          result.isValid = false;
          result.error = 'No puede contener espacios';
        }
      }
      break;

    case 'primaryColor':
    case 'secondaryColor':
      if (value) {
        const hexColorRegex = /^#[0-9A-Fa-f]{6}$/;
        if (!hexColorRegex.test(value)) {
          result.isValid = false;
          result.error = 'Formato hexadecimal inválido (#RRGGBB)';
        }
      }
      break;

    case 'pageTitle':
      if (value && value.length > 60) {
        result.warning = 'Muy largo para SEO (óptimo: 50-60 caracteres)';
      }
      break;
  }

  return result;
};

// Helper para obtener mensajes de error amigables
export const getErrorSummary = (errors: Record<string, string>): string[] => {
  const messages: string[] = [];

  if (errors.subdomain) {
    messages.push(`Subdominio: ${errors.subdomain}`);
  }
  if (errors.logoUrl) {
    messages.push(`Logo: ${errors.logoUrl}`);
  }
  if (errors.welcomeTitle) {
    messages.push(`Nombre de empresa: ${errors.welcomeTitle}`);
  }
  if (errors.featuredProductIds) {
    messages.push(`Productos destacados: ${errors.featuredProductIds}`);
  }
  if (errors.contact) {
    messages.push(`Contacto: ${errors.contact}`);
  }
  if (errors.contactEmail) {
    messages.push(`Email: ${errors.contactEmail}`);
  }
  if (errors.contactPhone) {
    messages.push(`Teléfono: ${errors.contactPhone}`);
  }
  if (errors.socialWhatsapp) {
    messages.push(`WhatsApp: ${errors.socialWhatsapp}`);
  }
  if (errors.socialFacebook) {
    messages.push(`Facebook: ${errors.socialFacebook}`);
  }
  if (errors.socialInstagram) {
    messages.push(`Instagram: ${errors.socialInstagram}`);
  }
  if (errors.featuredCategoryIds) {
    messages.push(`Categorías destacadas: ${errors.featuredCategoryIds}`);
  }
  if (errors.primaryColor) {
    messages.push(`Color principal: ${errors.primaryColor}`);
  }
  if (errors.secondaryColor) {
    messages.push(`Color secundario: ${errors.secondaryColor}`);
  }

  return messages;
};
