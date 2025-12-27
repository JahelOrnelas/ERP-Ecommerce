'use client';

import { useState, useEffect, useCallback } from 'react';
import { getBrandingCookieClient, setBrandingCookieClient } from '@/lib/auth/cookies-client';
import { generateBrandingCSS } from '@/lib/branding/generate-css';

export interface BrandingData {
  id?: string;
  tenantId?: string;
  pageTitle?: string | null;
  faviconUrl?: string | null;
  logoUrl?: string | null;
  primaryColor?: string | null;
  secondaryColor?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface UseBrandingReturn {
  branding: BrandingData | null;
  loading: boolean;
  error: string | null;
  css: string;
  refresh: () => Promise<void>;
}

/**
 * Hook para obtener y manejar el branding del tenant
 * Prioriza la lectura desde cookies para evitar flash de colores
 */
export function useBranding(): UseBrandingReturn {
  const [branding, setBranding] = useState<BrandingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [css, setCss] = useState('');

  const loadBranding = useCallback(async () => {
    try {
      setError(null);

      // Primero intentar leer desde cookie (rápido) - ya aplicado por script inline
      const cookieData = getBrandingCookieClient();
      if (cookieData) {
        try {
          const parsed = JSON.parse(cookieData);
          setBranding(parsed);
          setCss(generateBrandingCSS(parsed));
          setLoading(false);
          
          // Validar/actualizar desde API en background (no bloquea)
          // Esto asegura que la cookie esté sincronizada con la BD
          fetch('/api/settings/branding')
            .then(async (response) => {
              if (!response.ok) {
                if (response.status === 404) {
                  // No hay branding configurado, limpiar cookie
                  setBranding(null);
                  setCss('');
                  return;
                }
                throw new Error('Error al validar branding');
              }

              const data = await response.json();
              const brandingData = data.branding || null;

              // Solo actualizar si hay cambios
              const currentCookie = getBrandingCookieClient();
              const currentData = currentCookie ? JSON.parse(currentCookie) : null;
              
              if (JSON.stringify(brandingData) !== JSON.stringify(currentData)) {
                setBranding(brandingData);
                
                if (brandingData) {
                  const generatedCSS = generateBrandingCSS(brandingData);
                  setCss(generatedCSS);
                  setBrandingCookieClient(JSON.stringify(brandingData));
                } else {
                  setCss('');
                }
              }
            })
            .catch((err) => {
              // Silenciar errores de validación en background
              console.warn('Error validando branding en background:', err);
            });
          
          return; // Salir temprano, la validación es en background
        } catch (e) {
          // Si hay error parseando la cookie, continuar con API
          console.warn('Error parseando cookie de branding:', e);
        }
      }

      // Si no hay cookie, cargar desde API (primera carga)
      setLoading(true);
      const response = await fetch('/api/settings/branding');
      
      if (!response.ok) {
        if (response.status === 404) {
          // No hay branding configurado, usar valores por defecto
          setBranding(null);
          setCss('');
          setLoading(false);
          return;
        }
        throw new Error('Error al cargar branding');
      }

      const data = await response.json();
      const brandingData = data.branding || null;

      setBranding(brandingData);
      
      // Generar CSS con las variaciones de colores
      if (brandingData) {
        const generatedCSS = generateBrandingCSS(brandingData);
        setCss(generatedCSS);
        
        // Actualizar cookie con los datos más recientes
        setBrandingCookieClient(JSON.stringify(brandingData));
      } else {
        setCss('');
      }

      setLoading(false);
    } catch (err: any) {
      console.error('Error cargando branding:', err);
      setError(err.message || 'Error al cargar el branding');
      setLoading(false);
      
      // Si hay error pero tenemos datos en cookie, mantenerlos
      const cookieData = getBrandingCookieClient();
      if (cookieData) {
        try {
          const parsed = JSON.parse(cookieData);
          setBranding(parsed);
          setCss(generateBrandingCSS(parsed));
        } catch (e) {
          // Ignorar error de parsing
        }
      }
    }
  }, []);

  useEffect(() => {
    loadBranding();
  }, [loadBranding]);

  return {
    branding,
    loading,
    error,
    css,
    refresh: loadBranding
  };
}

