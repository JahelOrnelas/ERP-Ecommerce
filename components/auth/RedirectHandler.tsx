'use client';

import { useEffect } from 'react';
import { useUser } from '../../contexts/UserContext';

export default function RedirectHandler() {
  const { user, isLoading, error } = useUser();

  useEffect(() => {
    // Si no está cargando y no hay error
    if (!isLoading && !error) {
      if (user) {
        // Si hay usuario autenticado, redirigir al POS
        console.log('RedirectHandler: Usuario autenticado, redirigiendo al POS');
        window.location.href = '/pos';
      } else {
        // Si no hay usuario, redirigir al login
        console.log('RedirectHandler: No hay usuario autenticado, redirigiendo al login');
        window.location.href = '/login';
      }
    }
  }, [user, isLoading, error]);

  // Mostrar loading mientras se verifica la autenticación
  return (
    <div style={{
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      height: '100vh',
      flexDirection: 'column',
      gap: '16px',
      backgroundColor: '#f8f9fa'
    }}>
      <div style={{
        width: '40px',
        height: '40px',
        border: '4px solid #f3f3f3',
        borderTop: '4px solid #3498db',
        borderRadius: '50%',
        animation: 'spin 1s linear infinite'
      }} />
      <p style={{ color: '#666', fontSize: '16px' }}>Verificando sesión...</p>
      <style jsx>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
