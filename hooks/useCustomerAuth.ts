import { useState, useEffect, useCallback } from 'react';

export interface Customer {
  id: string;
  tenantId: string;
  name: string;
  email?: string;
  phone?: string;
  taxId?: string;
  street?: string;
  numberExterior?: string;
  numberInterior?: string;
  colony?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  regimenFiscal?: string;
  usoCFDI?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface UseCustomerAuthResult {
  customer: Customer | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  refetch: () => Promise<void>;
  logout: () => Promise<void>;
}

export function useCustomerAuth(): UseCustomerAuthResult {
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchCustomer = useCallback(async () => {
    try {
      setIsLoading(true);
      const response = await fetch('/api/customers/me');
      
      if (response.ok) {
        const data = await response.json();
        setCustomer(data.customer || null);
      } else {
        setCustomer(null);
      }
    } catch (error) {
      console.error('Error fetching customer:', error);
      setCustomer(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      const response = await fetch('/api/auth/logout', {
        method: 'POST',
      });
      
      if (response.ok) {
        setCustomer(null);
      }
    } catch (error) {
      console.error('Error logging out:', error);
    }
  }, []);

  useEffect(() => {
    fetchCustomer();
  }, [fetchCustomer]);

  return {
    customer,
    isLoading,
    isAuthenticated: !!customer,
    refetch: fetchCustomer,
    logout,
  };
}

