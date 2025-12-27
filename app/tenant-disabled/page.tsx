'use client';

import React, { useEffect, useState } from 'react';
import { AlertCircle, Mail } from 'lucide-react';
import { useUser } from '../../contexts/UserContext';

export default function TenantDisabledPage() {
  const { tenant, scope, isLoading } = useUser();
  const [isChecking, setIsChecking] = useState(true);

  // Verificar si el tenant está activo y redirigir si es necesario
  useEffect(() => {
    if (!isLoading) {
      // Si no es una sesión de tenant, redirigir a login
      if (scope !== 'TENANT') {
        window.location.href = '/login';
        return;
      }

      // Si el tenant está activo, redirigir a /pos
      if (tenant && tenant.status === 'ACTIVE') {
        console.log('Tenant activo detectado, redirigiendo a /pos');
        window.location.href = '/pos';
        return;
      }

      // Si el tenant no está activo, mostrar la página
      setIsChecking(false);
    }
  }, [tenant, scope, isLoading]);

  // Mostrar loading mientras se verifica
  if (isLoading || isChecking) {
    return (
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '100vh',
        background: 'var(--md-background-secondary, #f5f5f5)'
      }}>
        <p style={{ color: 'var(--md-text-secondary, #757575)' }}>Verificando estado...</p>
      </div>
    );
  }

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: '100vh',
      padding: '40px',
      textAlign: 'center',
      background: 'var(--md-background-secondary, #f5f5f5)'
    }}>
      <div style={{
        maxWidth: '500px',
        width: '100%',
        padding: '40px',
        background: 'var(--md-background-primary, #ffffff)',
        borderRadius: '12px',
        boxShadow: '0 2px 8px rgba(0, 0, 0, 0.1)'
      }}>
        <AlertCircle 
          size={64} 
          style={{ 
            marginBottom: '24px', 
            color: 'var(--md-error-500, #d32f2f)',
            margin: '0 auto 24px'
          }} 
        />
        
        <h1 style={{ 
          marginBottom: '16px', 
          color: 'var(--md-text-primary, #212121)',
          fontSize: '24px',
          fontWeight: '600'
        }}>
          Cuenta Deshabilitada
        </h1>
        
        <p style={{ 
          color: 'var(--md-text-secondary, #757575)', 
          marginBottom: '24px',
          fontSize: '16px',
          lineHeight: '1.5'
        }}>
          Tu cuenta ha sido deshabilitada por un administrador del sistema.
        </p>
        
        <p style={{ 
          color: 'var(--md-text-secondary, #757575)', 
          marginBottom: '32px',
          fontSize: '14px',
          lineHeight: '1.5'
        }}>
          Para reactivar tu cuenta, por favor contacta con nuestro equipo de soporte.
        </p>
        
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '8px',
          padding: '16px',
          background: 'var(--md-background-secondary, #f5f5f5)',
          borderRadius: '8px',
          marginBottom: '24px'
        }}>
          <Mail size={20} style={{ color: 'var(--md-text-secondary, #757575)' }} />
          <a 
            href="mailto:soporte@eurekasigma.com"
            style={{
              color: 'var(--md-primary-500, #1976d2)',
              textDecoration: 'none',
              fontSize: '16px',
              fontWeight: '500'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.textDecoration = 'underline';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.textDecoration = 'none';
            }}
          >
            soporte@eurekasigma.com
          </a>
        </div>
        
        <button
          onClick={() => {
            window.location.href = '/login';
          }}
          style={{
            padding: '12px 24px',
            background: 'var(--md-primary-500, #1976d2)',
            color: 'white',
            border: 'none',
            borderRadius: '8px',
            fontSize: '16px',
            fontWeight: '500',
            cursor: 'pointer',
            transition: 'background 0.2s'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'var(--md-primary-600, #1565c0)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'var(--md-primary-500, #1976d2)';
          }}
        >
          Volver al Login
        </button>
      </div>
    </div>
  );
}

