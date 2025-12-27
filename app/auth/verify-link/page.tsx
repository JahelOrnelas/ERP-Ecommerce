'use client';

import { useEffect, useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';

function VerifyLinkContent() {
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<'verifying' | 'error'>('verifying');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!searchParams) {
      setStatus('error');
      setErrorMessage('Link inválido. Por favor solicita un nuevo link de acceso.');
      return;
    }

    const token = searchParams.get('token');
    const email = searchParams.get('email');

    // Si no hay token o email, mostrar error
    if (!token || !email) {
      setStatus('error');
      setErrorMessage('Link inválido. Por favor solicita un nuevo link de acceso.');
      return;
    }

    // Redirigir directamente al endpoint que manejará la verificación y redirección
    // Esto permite que el redirect del servidor funcione correctamente
    window.location.href = `/api/auth/verify-link?token=${token}&email=${encodeURIComponent(email)}`;
  }, [searchParams]);

  if (status === 'error') {
    return (
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        height: '100vh',
        flexDirection: 'column',
        gap: '24px',
        backgroundColor: '#f8f9fa',
        padding: '20px'
      }}>
        <div style={{
          backgroundColor: '#ffffff',
          padding: '40px',
          borderRadius: '12px',
          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.1)',
          maxWidth: '500px',
          textAlign: 'center'
        }}>
          <div style={{
            width: '64px',
            height: '64px',
            margin: '0 auto 20px',
            backgroundColor: '#fee',
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '32px'
          }}>
            ❌
          </div>
          <h2 style={{ color: '#d32f2f', marginBottom: '16px', fontSize: '24px' }}>
            Error de Verificación
          </h2>
          <p style={{ color: '#666', fontSize: '16px', lineHeight: '1.5' }}>
            {errorMessage}
          </p>
          <a
            href="/login"
            style={{
              display: 'inline-block',
              marginTop: '24px',
              padding: '12px 32px',
              backgroundColor: '#667eea',
              color: '#ffffff',
              textDecoration: 'none',
              borderRadius: '8px',
              fontSize: '16px',
              fontWeight: '600'
            }}
          >
            Volver al Login
          </a>
        </div>
      </div>
    );
  }

  return (
    <div style={{
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      height: '100vh',
      flexDirection: 'column',
      gap: '24px',
      backgroundColor: '#f8f9fa'
    }}>
      <div style={{
        backgroundColor: '#ffffff',
        padding: '40px',
        borderRadius: '12px',
        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.1)',
        textAlign: 'center'
      }}>
        <div style={{
          width: '60px',
          height: '60px',
          margin: '0 auto 20px',
          border: '4px solid #f3f3f3',
          borderTop: '4px solid #667eea',
          borderRadius: '50%',
          animation: 'spin 1s linear infinite'
        }} />
        <h2 style={{ color: '#333', marginBottom: '12px', fontSize: '24px' }}>
          Verificando acceso...
        </h2>
        <p style={{ color: '#666', fontSize: '16px' }}>
          Estamos verificando tu identidad. Serás redirigido en un momento.
        </p>
      </div>

      <style jsx>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}

function LoadingFallback() {
  return (
    <div style={{
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      height: '100vh',
      flexDirection: 'column',
      gap: '24px',
      backgroundColor: '#f8f9fa'
    }}>
      <div style={{
        backgroundColor: '#ffffff',
        padding: '40px',
        borderRadius: '12px',
        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.1)',
        textAlign: 'center'
      }}>
        <div style={{
          width: '60px',
          height: '60px',
          margin: '0 auto 20px',
          border: '4px solid #f3f3f3',
          borderTop: '4px solid #667eea',
          borderRadius: '50%',
          animation: 'spin 1s linear infinite'
        }} />
        <h2 style={{ color: '#333', marginBottom: '12px', fontSize: '24px' }}>
          Cargando...
        </h2>
        <p style={{ color: '#666', fontSize: '16px' }}>
          Preparando la verificación...
        </p>
      </div>

      <style jsx>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}

export default function VerifyLinkPage() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <VerifyLinkContent />
    </Suspense>
  );
}

