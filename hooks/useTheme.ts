'use client';

import { useState, useEffect } from 'react';
import { getThemeCookieClient, setThemeCookieClient } from '@/lib/auth/cookies-client';

export interface UseThemeReturn {
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  setLightTheme: () => void;
  setDarkTheme: () => void;
  isDark: boolean;
  isLight: boolean;
}

export const useTheme = (): UseThemeReturn => {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    // Obtener el tema guardado en cookie primero (más rápido), luego localStorage como fallback
    if (typeof window !== 'undefined') {
      const cookieTheme = getThemeCookieClient() as 'light' | 'dark' | null;
      if (cookieTheme === 'light' || cookieTheme === 'dark') {
        return cookieTheme;
      }
      // Fallback a localStorage por compatibilidad
      const savedTheme = localStorage.getItem('theme') as 'light' | 'dark' | null;
      if (savedTheme === 'light' || savedTheme === 'dark') {
        // Migrar a cookie
        setThemeCookieClient(savedTheme);
        return savedTheme;
      }
    }
    return 'light';
  });

  useEffect(() => {
    // Aplicar el tema al documento inmediatamente
    document.documentElement.setAttribute('data-theme', theme);
    // Guardar en cookie (más rápido, sin flash)
    setThemeCookieClient(theme);
    // También guardar en localStorage por compatibilidad (puede eliminarse después)
    if (typeof window !== 'undefined') {
      localStorage.setItem('theme', theme);
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prevTheme => prevTheme === 'light' ? 'dark' : 'light');
  };

  const setLightTheme = () => {
    setTheme('light');
  };

  const setDarkTheme = () => {
    setTheme('dark');
  };

  return {
    theme,
    toggleTheme,
    setLightTheme,
    setDarkTheme,
    isDark: theme === 'dark',
    isLight: theme === 'light'
  };
};
