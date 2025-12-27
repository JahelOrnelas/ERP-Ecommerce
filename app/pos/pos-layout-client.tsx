'use client';

import { useEffect } from 'react';
import { useBranding } from '@/hooks/useBranding';

export function POSLayoutClient({
  children,
}: {
  children: React.ReactNode;
}) {
  const { branding, css } = useBranding();

  // Aplicar título dinámico (actualizar si cambia después de la carga inicial)
  useEffect(() => {
    if (branding?.pageTitle) {
      document.title = branding.pageTitle;
    }
  }, [branding?.pageTitle]);

  // Aplicar favicon dinámico
  useEffect(() => {
    if (branding?.faviconUrl) {
      // Remover favicons existentes
      const existingFavicons = document.querySelectorAll('link[rel="icon"], link[rel="shortcut icon"]');
      existingFavicons.forEach(link => link.remove());

      // Agregar nuevo favicon
      const link = document.createElement('link');
      link.rel = 'icon';
      link.href = branding.faviconUrl;
      document.head.appendChild(link);
    }
  }, [branding?.faviconUrl]);

  // Inyectar CSS dinámico con variaciones de colores
  // Nota: El script inline ya aplicó el CSS inicialmente, esto solo actualiza si hay cambios
  useEffect(() => {
    if (css) {
      // Remover CSS de branding anterior si existe (tanto inline como cliente)
      const existingInline = document.getElementById('branding-css-inline');
      const existingStyle = document.getElementById('branding-css');
      
      if (existingInline) {
        existingInline.remove();
      }
      if (existingStyle) {
        existingStyle.remove();
      }

      // Crear y agregar nuevo estilo
      const style = document.createElement('style');
      style.id = 'branding-css';
      style.textContent = css;
      document.head.appendChild(style);

      return () => {
        const styleToRemove = document.getElementById('branding-css');
        if (styleToRemove) {
          styleToRemove.remove();
        }
      };
    } else {
      // Si no hay CSS, remover el inline también
      const existingInline = document.getElementById('branding-css-inline');
      if (existingInline) {
        existingInline.remove();
      }
    }
  }, [css]);

  return <>{children}</>;
}
