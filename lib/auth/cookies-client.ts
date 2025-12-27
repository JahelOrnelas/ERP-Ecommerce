/**
 * Funciones de cookies para uso en el cliente (browser)
 * Estas funciones deben ser llamadas solo desde componentes 'use client'
 */

export const COOKIE_BRANDING = 'ek_branding';

const FIFTEEN_DAYS = 60 * 60 * 24 * 15;

// Funciones para uso en cliente (browser)
export function setBrandingCookieClient(brandingData: string) {
  if (typeof document === 'undefined') return;
  
  const expires = new Date();
  expires.setTime(expires.getTime() + FIFTEEN_DAYS * 1000);
  
  document.cookie = `${COOKIE_BRANDING}=${encodeURIComponent(brandingData)}; expires=${expires.toUTCString()}; path=/; SameSite=Lax${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`;
}

export function getBrandingCookieClient(): string | null {
  if (typeof document === 'undefined') return null;
  
  const name = COOKIE_BRANDING + '=';
  const decodedCookie = decodeURIComponent(document.cookie);
  const ca = decodedCookie.split(';');
  
  for (let i = 0; i < ca.length; i++) {
    let c = ca[i];
    while (c.charAt(0) === ' ') {
      c = c.substring(1);
    }
    if (c.indexOf(name) === 0) {
      return c.substring(name.length, c.length);
    }
  }
  
  return null;
}

export function clearBrandingCookieClient() {
  if (typeof document === 'undefined') return;
  document.cookie = `${COOKIE_BRANDING}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`;
}

// Cookie para el tema
export const COOKIE_THEME = 'ek_theme';

export function setThemeCookieClient(theme: string) {
  if (typeof document === 'undefined') return;
  
  const expires = new Date();
  expires.setTime(expires.getTime() + FIFTEEN_DAYS * 1000);
  
  document.cookie = `${COOKIE_THEME}=${theme}; expires=${expires.toUTCString()}; path=/; SameSite=Lax${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`;
}

export function getThemeCookieClient(): string | null {
  if (typeof document === 'undefined') return null;
  
  const name = COOKIE_THEME + '=';
  const decodedCookie = decodeURIComponent(document.cookie);
  const ca = decodedCookie.split(';');
  
  for (let i = 0; i < ca.length; i++) {
    let c = ca[i];
    while (c.charAt(0) === ' ') {
      c = c.substring(1);
    }
    if (c.indexOf(name) === 0) {
      return c.substring(name.length, c.length);
    }
  }
  
  return null;
}

