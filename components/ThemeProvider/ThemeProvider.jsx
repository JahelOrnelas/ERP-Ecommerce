'use client';

import React from 'react';
import { useTheme } from '../../hooks/useTheme';

const ThemeProvider = ({ children }) => {
    // El hook useTheme ya aplica el tema, solo necesitamos usarlo
    useTheme();

    return <>{children}</>;
};

export default ThemeProvider; 