'use client'

import React, { useEffect } from 'react'
import { useUser } from '../../contexts/UserContext'

interface ProtectedRouteProps {
  children: React.ReactNode
  fallback?: React.ReactNode
}

export default function ProtectedRoute({ children, fallback }: ProtectedRouteProps) {
  const { user, isLoading, error } = useUser()

  useEffect(() => {
    // Si no hay usuario y no está cargando, redirigir a login
    if (!isLoading && !user && !error) {
      console.log('ProtectedRoute: No hay usuario autenticado, redirigiendo a login')
      window.location.href = '/login'
    }
  }, [user, isLoading, error])

  // Mostrar loading mientras se verifica la autenticación
  if (isLoading) {
    return fallback || (
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        height: '100vh',
        flexDirection: 'column',
        gap: '16px'
      }}>
        <div style={{
          width: '40px',
          height: '40px',
          border: '4px solid var(--md-surface-200)',
          borderTop: '4px solid var(--md-primary-500)',
          borderRadius: '50%',
          animation: 'spin 1s linear infinite'
        }} />
        <p style={{ color: 'var(--md-text-primary)' }}>Cargando...</p>
        <style jsx>{`
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    )
  }

  // Si hay error, mostrar mensaje de error
  if (error) {
    return (
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        height: '100vh',
        flexDirection: 'column',
        gap: '16px'
      }}>
        <p style={{ color: 'red' }}>Error: {error}</p>
        <button
          onClick={() => window.location.href = '/login'}
          style={{
            padding: '8px 16px',
            backgroundColor: 'var(--md-primary-500)',
            color: 'var(--md-text-on-primary)',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer'
          }}
        >
          Ir al Login
        </button>
      </div>
    )
  }

  // Si no hay usuario, no mostrar nada (se redirigirá)
  if (!user) {
    return null
  }

  // Si hay usuario, mostrar el contenido protegido
  return <>{children}</>
}

