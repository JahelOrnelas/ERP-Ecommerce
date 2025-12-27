'use client';

import React, { createContext, useContext, useState, useCallback, useEffect, useRef, ReactNode } from 'react';
import Toast from '../components/UI/Toast/Toast';
import styles from './ToastContext.module.css';

// Types
interface ToastItem {
  id: number;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message: string;
  autoClose: boolean;
  autoCloseMs: number;
}

interface ToastContextType {
  showSuccess: (title: string, message: string) => void;
  showError: (title: string, message: string) => void;
  showWarning: (title: string, message: string) => void;
  showInfo: (title: string, message: string) => void;
  showToast: (type: ToastItem['type'], title: string, message: string, autoCloseMs?: number) => void;
}

// Create context
const ToastContext = createContext<ToastContextType | null>(null);

// Provider component
interface ToastProviderProps {
  children: ReactNode;
}

export const ToastProvider: React.FC<ToastProviderProps> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const removeToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  const showToast = useCallback((
    type: ToastItem['type'],
    title: string,
    message: string,
    autoCloseMs?: number
  ) => {
    const id = Date.now() + Math.random();
    
    // Default auto-close times: errors 5s, others 3s
    const defaultAutoCloseMs = type === 'error' ? 5000 : 3000;
    const finalAutoCloseMs = autoCloseMs ?? defaultAutoCloseMs;

    const newToast: ToastItem = {
      id,
      type,
      title,
      message,
      autoClose: true,
      autoCloseMs: finalAutoCloseMs,
    };

    setToasts((prev) => [...prev, newToast]);
  }, []);

  const showSuccess = useCallback((title: string, message: string) => {
    showToast('success', title, message);
  }, [showToast]);

  const showError = useCallback((title: string, message: string) => {
    showToast('error', title, message);
  }, [showToast]);

  const showWarning = useCallback((title: string, message: string) => {
    showToast('warning', title, message);
  }, [showToast]);

  const showInfo = useCallback((title: string, message: string) => {
    showToast('info', title, message);
  }, [showToast]);

  const contextValue: ToastContextType = {
    showSuccess,
    showError,
    showWarning,
    showInfo,
    showToast,
  };

  return (
    <ToastContext.Provider value={contextValue}>
      {children}
      
      {/* Toast Container - renders all active toasts */}
      {toasts.length > 0 && (
        <div className={styles.toastContainer}>
          {toasts.map((toast) => (
            <Toast
              key={toast.id}
              id={toast.id}
              type={toast.type}
              title={toast.title}
              message={toast.message}
              autoClose={toast.autoClose}
              autoCloseMs={toast.autoCloseMs}
              onClose={removeToast}
            />
          ))}
        </div>
      )}
    </ToastContext.Provider>
  );
};

// Hook to use the toast context
export const useGlobalToast = (): ToastContextType => {
  const context = useContext(ToastContext);
  
  // Si el contexto no está disponible
  if (!context) {
    // Durante SSR, retornamos funciones no-op
    if (typeof window === 'undefined') {
      return {
        showSuccess: () => {},
        showError: () => {},
        showWarning: () => {},
        showInfo: () => {},
        showToast: () => {}
      };
    }
    
    // En el cliente, el contexto debería estar disponible
    // Si no lo está, hay un problema de configuración
    console.error('ToastProvider context not available. Make sure ToastProvider wraps your component tree.');
    throw new Error('useGlobalToast must be used within a ToastProvider. Make sure ToastProvider wraps your component tree in app/providers.tsx');
  }
  
  return context;
};

export default ToastContext;

