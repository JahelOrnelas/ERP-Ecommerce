/**
 * Genera el script inline que se ejecutará antes de React para aplicar el branding
 * desde la cookie, evitando flash de colores
 */

export function generateBrandingInlineScript(): string {
  return `
    (function() {
      try {
        // Función para leer cookies
        function getCookie(name) {
          const value = "; " + document.cookie;
          const parts = value.split("; " + name + "=");
          if (parts.length === 2) return decodeURIComponent(parts.pop().split(";").shift());
          return null;
        }

        // Función para convertir HEX a HSL
        function hexToHsl(hex) {
          hex = hex.replace('#', '');
          const r = parseInt(hex.substring(0, 2), 16) / 255;
          const g = parseInt(hex.substring(2, 4), 16) / 255;
          const b = parseInt(hex.substring(4, 6), 16) / 255;
          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          let h = 0;
          let s = 0;
          const l = (max + min) / 2;
          if (max !== min) {
            const d = max - min;
            s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
            switch (max) {
              case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
              case g: h = ((b - r) / d + 2) / 6; break;
              case b: h = ((r - g) / d + 4) / 6; break;
            }
          }
          return {
            h: Math.round(h * 360),
            s: Math.round(s * 100),
            l: Math.round(l * 100)
          };
        }

        // Función para convertir HSL a HEX
        function hslToHex(h, s, l) {
          h = h / 360;
          s = s / 100;
          l = l / 100;
          let r, g, b;
          if (s === 0) {
            r = g = b = l;
          } else {
            const hue2rgb = (p, q, t) => {
              if (t < 0) t += 1;
              if (t > 1) t -= 1;
              if (t < 1 / 6) return p + (q - p) * 6 * t;
              if (t < 1 / 2) return q;
              if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
              return p;
            };
            const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
            const p = 2 * l - q;
            r = hue2rgb(p, q, h + 1 / 3);
            g = hue2rgb(p, q, h);
            b = hue2rgb(p, q, h - 1 / 3);
          }
          const toHex = (c) => {
            const hex = Math.round(c * 255).toString(16);
            return hex.length === 1 ? '0' + hex : hex;
          };
          return '#' + toHex(r) + toHex(g) + toHex(b);
        }

        // Función para normalizar color HEX
        function normalizeHexColor(color) {
          if (!color.startsWith('#')) color = '#' + color;
          if (color.length === 4) {
            color = '#' + color[1] + color[1] + color[2] + color[2] + color[3] + color[3];
          }
          return color.toUpperCase();
        }

        // Función para generar variaciones de color
        function generateColorVariations(baseColor) {
          const normalized = normalizeHexColor(baseColor);
          const hsl = hexToHsl(normalized);
          return {
            50: hslToHex(hsl.h, Math.max(0, hsl.s - 20), Math.min(100, hsl.l + 45)),
            100: hslToHex(hsl.h, Math.max(0, hsl.s - 15), Math.min(100, hsl.l + 40)),
            200: hslToHex(hsl.h, Math.max(0, hsl.s - 10), Math.min(100, hsl.l + 30)),
            300: hslToHex(hsl.h, Math.max(0, hsl.s - 5), Math.min(100, hsl.l + 15)),
            400: hslToHex(hsl.h, hsl.s, Math.min(100, hsl.l + 5)),
            500: normalized,
            600: hslToHex(hsl.h, hsl.s, Math.max(0, hsl.l - 10)),
            700: hslToHex(hsl.h, Math.min(100, hsl.s + 5), Math.max(0, hsl.l - 20)),
            800: hslToHex(hsl.h, Math.min(100, hsl.s + 10), Math.max(0, hsl.l - 30)),
            900: hslToHex(hsl.h, Math.min(100, hsl.s + 15), Math.max(0, hsl.l - 40))
          };
        }

        // Leer cookie de branding
        const brandingCookie = getCookie('ek_branding');
        if (!brandingCookie) return;

        let brandingData;
        try {
          brandingData = JSON.parse(brandingCookie);
        } catch (e) {
          return;
        }

        // Valores por defecto
        const defaultPrimary = '#0ea5e9';
        const defaultSecondary = '#64748b';

        const primaryColor = brandingData.primaryColor 
          ? normalizeHexColor(brandingData.primaryColor) 
          : defaultPrimary;
        const secondaryColor = brandingData.secondaryColor 
          ? normalizeHexColor(brandingData.secondaryColor) 
          : defaultSecondary;

        // Generar variaciones
        const primaryVariations = generateColorVariations(primaryColor);
        const secondaryVariations = generateColorVariations(secondaryColor);

        // Generar CSS (usar concatenación para evitar problemas con template literals anidados)
        const css = ':root {' +
          '/* Primary Colors - Branding Personalizado */' +
          '--md-primary-50: ' + primaryVariations[50] + ';' +
          '--md-primary-100: ' + primaryVariations[100] + ';' +
          '--md-primary-200: ' + primaryVariations[200] + ';' +
          '--md-primary-300: ' + primaryVariations[300] + ';' +
          '--md-primary-400: ' + primaryVariations[400] + ';' +
          '--md-primary-500: ' + primaryVariations[500] + ';' +
          '--md-primary-600: ' + primaryVariations[600] + ';' +
          '--md-primary-700: ' + primaryVariations[700] + ';' +
          '--md-primary-800: ' + primaryVariations[800] + ';' +
          '--md-primary-900: ' + primaryVariations[900] + ';' +
          '/* Secondary Colors - Branding Personalizado */' +
          '--md-secondary-50: ' + secondaryVariations[50] + ';' +
          '--md-secondary-100: ' + secondaryVariations[100] + ';' +
          '--md-secondary-200: ' + secondaryVariations[200] + ';' +
          '--md-secondary-300: ' + secondaryVariations[300] + ';' +
          '--md-secondary-400: ' + secondaryVariations[400] + ';' +
          '--md-secondary-500: ' + secondaryVariations[500] + ';' +
          '--md-secondary-600: ' + secondaryVariations[600] + ';' +
          '--md-secondary-700: ' + secondaryVariations[700] + ';' +
          '--md-secondary-800: ' + secondaryVariations[800] + ';' +
          '--md-secondary-900: ' + secondaryVariations[900] + ';' +
          '}' +
          '[data-theme="dark"] {' +
          '/* Primary Colors - Branding Personalizado (Tema Oscuro) */' +
          '--md-primary-50: ' + primaryVariations[900] + ';' +
          '--md-primary-100: ' + primaryVariations[800] + ';' +
          '--md-primary-200: ' + primaryVariations[700] + ';' +
          '--md-primary-300: ' + primaryVariations[600] + ';' +
          '--md-primary-400: ' + primaryVariations[500] + ';' +
          '--md-primary-500: ' + primaryVariations[400] + ';' +
          '--md-primary-600: ' + primaryVariations[300] + ';' +
          '--md-primary-700: ' + primaryVariations[200] + ';' +
          '--md-primary-800: ' + primaryVariations[100] + ';' +
          '--md-primary-900: ' + primaryVariations[50] + ';' +
          '/* Secondary Colors - Branding Personalizado (Tema Oscuro) */' +
          '--md-secondary-50: ' + secondaryVariations[900] + ';' +
          '--md-secondary-100: ' + secondaryVariations[800] + ';' +
          '--md-secondary-200: ' + secondaryVariations[700] + ';' +
          '--md-secondary-300: ' + secondaryVariations[600] + ';' +
          '--md-secondary-400: ' + secondaryVariations[500] + ';' +
          '--md-secondary-500: ' + secondaryVariations[400] + ';' +
          '--md-secondary-600: ' + secondaryVariations[300] + ';' +
          '--md-secondary-700: ' + secondaryVariations[200] + ';' +
          '--md-secondary-800: ' + secondaryVariations[100] + ';' +
          '--md-secondary-900: ' + secondaryVariations[50] + ';' +
          '}';

        // Aplicar CSS inmediatamente
        const style = document.createElement('style');
        style.id = 'branding-css-inline';
        style.textContent = css;
        document.head.appendChild(style);

        // Aplicar título si existe
        if (brandingData.pageTitle) {
          document.title = brandingData.pageTitle;
        }

        // Aplicar favicon si existe
        if (brandingData.faviconUrl) {
          const existingFavicons = document.querySelectorAll('link[rel="icon"], link[rel="shortcut icon"]');
          existingFavicons.forEach(link => link.remove());
          const link = document.createElement('link');
          link.rel = 'icon';
          link.href = brandingData.faviconUrl;
          document.head.appendChild(link);
        }
      } catch(e) {
        // Silenciar errores en el script inline
      }
    })();
  `.trim();
}

