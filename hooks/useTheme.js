import { useState, useEffect } from 'react';
import { getThemeCookieClient, setThemeCookieClient } from '@/lib/auth/cookies-client';

export const useTheme = () => {
    const [theme, setTheme] = useState(() => {
        // Verificar si estamos en el cliente antes de acceder a cookies
        if (typeof window !== 'undefined') {
            const cookieTheme = getThemeCookieClient();
            if (cookieTheme === 'light' || cookieTheme === 'dark') {
                return cookieTheme;
            }
            // Fallback a localStorage por compatibilidad
            const savedTheme = localStorage.getItem('theme');
            if (savedTheme === 'light' || savedTheme === 'dark') {
                // Migrar a cookie
                setThemeCookieClient(savedTheme);
                return savedTheme;
            }
        }
        return 'light';
    });

    useEffect(() => {
        // Verificar si estamos en el cliente antes de acceder al DOM
        if (typeof window !== 'undefined') {
            // Aplicar el tema al documento inmediatamente
            document.documentElement.setAttribute('data-theme', theme);
            // Guardar en cookie (más rápido, sin flash)
            setThemeCookieClient(theme);
            // También guardar en localStorage por compatibilidad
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