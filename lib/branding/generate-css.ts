import { generateColorVariations, normalizeHexColor } from './color-utils';

export interface BrandingColors {
  primaryColor?: string | null;
  secondaryColor?: string | null;
}

/**
 * Genera CSS dinámico con variaciones de colores basado en el branding del tenant
 * Similar a la estructura de globals.css pero con colores personalizados
 */
export function generateBrandingCSS(branding: BrandingColors): string {
  const defaultPrimary = '#0ea5e9';
  const defaultSecondary = '#64748b';

  const primaryColor = branding.primaryColor 
    ? normalizeHexColor(branding.primaryColor) 
    : defaultPrimary;
  const secondaryColor = branding.secondaryColor 
    ? normalizeHexColor(branding.secondaryColor) 
    : defaultSecondary;

  const primaryVariations = generateColorVariations(primaryColor);
  const secondaryVariations = generateColorVariations(secondaryColor);

  return `
    :root {
      /* Primary Colors - Branding Personalizado */
      --md-primary-50: ${primaryVariations[50]};
      --md-primary-100: ${primaryVariations[100]};
      --md-primary-200: ${primaryVariations[200]};
      --md-primary-300: ${primaryVariations[300]};
      --md-primary-400: ${primaryVariations[400]};
      --md-primary-500: ${primaryVariations[500]};
      --md-primary-600: ${primaryVariations[600]};
      --md-primary-700: ${primaryVariations[700]};
      --md-primary-800: ${primaryVariations[800]};
      --md-primary-900: ${primaryVariations[900]};

      /* Secondary Colors - Branding Personalizado */
      --md-secondary-50: ${secondaryVariations[50]};
      --md-secondary-100: ${secondaryVariations[100]};
      --md-secondary-200: ${secondaryVariations[200]};
      --md-secondary-300: ${secondaryVariations[300]};
      --md-secondary-400: ${secondaryVariations[400]};
      --md-secondary-500: ${secondaryVariations[500]};
      --md-secondary-600: ${secondaryVariations[600]};
      --md-secondary-700: ${secondaryVariations[700]};
      --md-secondary-800: ${secondaryVariations[800]};
      --md-secondary-900: ${secondaryVariations[900]};
    }

    [data-theme="dark"] {
      /* Primary Colors - Branding Personalizado (Tema Oscuro) */
      --md-primary-50: ${primaryVariations[900]};
      --md-primary-100: ${primaryVariations[800]};
      --md-primary-200: ${primaryVariations[700]};
      --md-primary-300: ${primaryVariations[600]};
      --md-primary-400: ${primaryVariations[500]};
      --md-primary-500: ${primaryVariations[400]};
      --md-primary-600: ${primaryVariations[300]};
      --md-primary-700: ${primaryVariations[200]};
      --md-primary-800: ${primaryVariations[100]};
      --md-primary-900: ${primaryVariations[50]};

      /* Secondary Colors - Branding Personalizado (Tema Oscuro) */
      --md-secondary-50: ${secondaryVariations[900]};
      --md-secondary-100: ${secondaryVariations[800]};
      --md-secondary-200: ${secondaryVariations[700]};
      --md-secondary-300: ${secondaryVariations[600]};
      --md-secondary-400: ${secondaryVariations[500]};
      --md-secondary-500: ${secondaryVariations[400]};
      --md-secondary-600: ${secondaryVariations[300]};
      --md-secondary-700: ${secondaryVariations[200]};
      --md-secondary-800: ${secondaryVariations[100]};
      --md-secondary-900: ${secondaryVariations[50]};
    }
  `.trim();
}

