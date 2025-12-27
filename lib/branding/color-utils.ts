/**
 * Utilidades para generar variaciones de colores a partir de un color base
 * Genera variaciones del 50 al 900 similar a Tailwind CSS y globals.css
 */

/**
 * Convierte un color HEX a HSL
 */
function hexToHsl(hex: string): { h: number; s: number; l: number } {
  // Remover el # si existe
  hex = hex.replace('#', '');
  
  // Convertir a RGB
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
      case r:
        h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
        break;
      case g:
        h = ((b - r) / d + 2) / 6;
        break;
      case b:
        h = ((r - g) / d + 4) / 6;
        break;
    }
  }

  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100)
  };
}

/**
 * Convierte HSL a HEX
 */
function hslToHex(h: number, s: number, l: number): string {
  h = h / 360;
  s = s / 100;
  l = l / 100;

  let r: number, g: number, b: number;

  if (s === 0) {
    r = g = b = l; // achromatic
  } else {
    const hue2rgb = (p: number, q: number, t: number) => {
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

  const toHex = (c: number) => {
    const hex = Math.round(c * 255).toString(16);
    return hex.length === 1 ? '0' + hex : hex;
  };

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Genera variaciones de un color base (50-900)
 * Similar a la estructura de Tailwind CSS y globals.css
 */
export function generateColorVariations(baseColor: string): {
  50: string;
  100: string;
  200: string;
  300: string;
  400: string;
  500: string;
  600: string;
  700: string;
  800: string;
  900: string;
} {
  const hsl = hexToHsl(baseColor);
  
  // El color base será el 500
  // Generamos variaciones ajustando la luminosidad y saturación
  
  // Para colores más claros (50-400): aumentar luminosidad, mantener saturación
  // Para colores más oscuros (600-900): disminuir luminosidad, mantener saturación
  
  const variations = {
    50: hslToHex(hsl.h, Math.max(0, hsl.s - 20), Math.min(100, hsl.l + 45)),
    100: hslToHex(hsl.h, Math.max(0, hsl.s - 15), Math.min(100, hsl.l + 40)),
    200: hslToHex(hsl.h, Math.max(0, hsl.s - 10), Math.min(100, hsl.l + 30)),
    300: hslToHex(hsl.h, Math.max(0, hsl.s - 5), Math.min(100, hsl.l + 15)),
    400: hslToHex(hsl.h, hsl.s, Math.min(100, hsl.l + 5)),
    500: baseColor, // Color base
    600: hslToHex(hsl.h, hsl.s, Math.max(0, hsl.l - 10)),
    700: hslToHex(hsl.h, Math.min(100, hsl.s + 5), Math.max(0, hsl.l - 20)),
    800: hslToHex(hsl.h, Math.min(100, hsl.s + 10), Math.max(0, hsl.l - 30)),
    900: hslToHex(hsl.h, Math.min(100, hsl.s + 15), Math.max(0, hsl.l - 40))
  };

  return variations;
}

/**
 * Valida si un string es un color HEX válido
 */
export function isValidHexColor(color: string): boolean {
  return /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(color);
}

/**
 * Normaliza un color HEX (asegura que tenga el formato #RRGGBB)
 */
export function normalizeHexColor(color: string): string {
  if (!color.startsWith('#')) {
    color = '#' + color;
  }
  
  // Si es formato corto (#RGB), convertir a largo (#RRGGBB)
  if (color.length === 4) {
    color = '#' + color[1] + color[1] + color[2] + color[2] + color[3] + color[3];
  }
  
  return color.toUpperCase();
}

