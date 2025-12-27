'use client';

import { useState, useEffect } from 'react';

// Hook mock para autenticación temporal
export const useMockAuth = () => {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Simular carga de usuario
    const timer = setTimeout(() => {
      setUser({
        id: 1,
        nombre: 'Admin Principal',
        correo: 'admin@empresa.com',
        role: 'Administrador Completo'
      });
      setIsLoading(false);
    }, 1000);

    return () => clearTimeout(timer);
  }, []);

  const signIn = async (email, password) => {
    setIsLoading(true);

    // Simular autenticación
    await new Promise(resolve => setTimeout(resolve, 1000));

    const mockUser = {
      id: 1,
      nombre: 'Admin Principal',
      correo: email,
      role: 'Administrador Completo'
    };

    setUser(mockUser);
    setIsLoading(false);

    return { success: true, user: mockUser };
  };

  const signOut = () => {
    setUser(null);
    setIsLoading(false);
  };

  return {
    user,
    isLoading,
    signIn,
    signOut,
    isAuthenticated: !!user
  };
};

// Hook mock para permisos
export const useMockPermissions = () => {
  const [isFirstUser] = useState(true); // Simular que es el primer usuario

  return {
    isFirstUser,
    hasPermission: (permission) => true, // Todos los permisos para demo
    hasAnyPermission: (permissions) => true,
    hasAllPermissions: (permissions) => true
  };
};

// Hook mock para usuario (compatible con el original)
export const useMockUser = () => {
  const { user, isLoading } = useMockAuth();

  return {
    eurekaUser: user,
    isLoading,
    user
  };
};
