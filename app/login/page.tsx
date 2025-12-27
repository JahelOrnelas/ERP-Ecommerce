'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import Login from '../../components/Login/Login';

export default function LoginPage() {
  const router = useRouter();

  const handleLoginSuccess = async () => {
    // Verificar la sesión del usuario para determinar a dónde redirigir
    try {
      const response = await fetch('/api/auth/me');
      if (response.ok) {
        const data = await response.json();
        // Si es superAdmin, redirigir a /administracion, de lo contrario a /pos
        if (data.scope === 'PLATFORM' && data.user?.isSuperAdmin) {
          setTimeout(() => {
            window.location.href = '/administracion';
          }, 2000);
        } else {
          setTimeout(() => {
            window.location.href = '/pos';
          }, 2000);
        }
      } else {
        // Fallback: redirigir a /pos si no se puede verificar la sesión
        setTimeout(() => {
          window.location.href = '/pos';
        }, 2000);
      }
    } catch (error) {
      console.error('Error verificando sesión:', error);
      // Fallback: redirigir a /pos si hay error
      setTimeout(() => {
        window.location.href = '/pos';
      }, 2000);
    }
  };

  return (
    <>
      <Login
        companyName="Eureka Suite"
        welcomeMessage="Bienvenido al sistema de gestión"
        onSuccess={handleLoginSuccess}
      />
    </>
  );
}
