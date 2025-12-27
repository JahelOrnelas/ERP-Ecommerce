'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';

interface Customer {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  tenantId: string;
  tenantName?: string;
}

interface CustomerAuthContextType {
  customer: Customer | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, code: string, subdomain: string, rememberMe?: boolean) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
  refreshCustomer: () => Promise<void>;
}

const CustomerAuthContext = createContext<CustomerAuthContextType | undefined>(undefined);

export function CustomerAuthProvider({ children }: { children: React.ReactNode }) {
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Cargar customer al montar
  useEffect(() => {
    loadCustomer();
  }, []);

  const loadCustomer = async () => {
    try {
      const response = await fetch('/api/catalog/auth/me', {
        credentials: 'include'
      });

      if (response.ok) {
        const data = await response.json();
        if (data.ok && data.customer) {
          setCustomer(data.customer);
          
          // Sincronizar actividades desde localStorage si hay customer autenticado
          // Solo sincronizar si hay actividades pendientes
          if (typeof window !== 'undefined') {
            setTimeout(async () => {
              try {
                const { getActivitiesFromLocalStorage, syncActivitiesToDatabase } = await import('@/lib/catalog/localStorage-activities');
                const activities = getActivitiesFromLocalStorage();
                if (activities.length > 0) {
                  await syncActivitiesToDatabase(data.customer.id);
                }
              } catch (error) {
                console.error('Error sincronizando actividades al cargar customer:', error);
              }
            }, 300); // Pequeño delay para asegurar que todo esté listo
          }
        }
      }
    } catch (error) {
      console.error('Error loading customer:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const login = async (email: string, code: string, subdomain: string, rememberMe: boolean = false) => {
    try {
      const response = await fetch('/api/catalog/auth/verify-code', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, code, subdomain, rememberMe }),
        credentials: 'include'
      });

      const data = await response.json();

      if (data.ok && data.customer) {
        setCustomer(data.customer);
        
        // Sincronizar actividades desde localStorage después del login exitoso
        // Esperar un momento para asegurar que la cookie esté establecida
        if (typeof window !== 'undefined') {
          setTimeout(async () => {
            try {
              const { syncActivitiesToDatabase } = await import('@/lib/catalog/localStorage-activities');
              await syncActivitiesToDatabase(data.customer.id);
            } catch (error) {
              console.error('Error sincronizando actividades después del login:', error);
              // No bloquear el login si falla la sincronización
            }
          }, 500); // Esperar 500ms para que la cookie esté establecida
        }
        
        return { ok: true };
      }

      return { ok: false, error: data.error || 'Error al iniciar sesión' };
    } catch (error) {
      console.error('Error in login:', error);
      return { ok: false, error: 'Error de conexión' };
    }
  };

  const logout = async () => {
    try {
      await fetch('/api/catalog/auth/logout', {
        method: 'POST',
        credentials: 'include'
      });
    } catch (error) {
      console.error('Error in logout:', error);
    } finally {
      setCustomer(null);
    }
  };

  const refreshCustomer = async () => {
    await loadCustomer();
  };

  const value: CustomerAuthContextType = {
    customer,
    isLoading,
    isAuthenticated: !!customer,
    login,
    logout,
    refreshCustomer
  };

  return (
    <CustomerAuthContext.Provider value={value}>
      {children}
    </CustomerAuthContext.Provider>
  );
}

export function useCustomerAuth() {
  const context = useContext(CustomerAuthContext);
  if (context === undefined) {
    throw new Error('useCustomerAuth must be used within a CustomerAuthProvider');
  }
  return context;
}
