'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { Lock, UserPlus, LogIn } from 'lucide-react';
import styles from './AuthRequired.module.css';

interface AuthRequiredProps {
  subdomain: string;
  primaryColor?: string;
  onLoginSuccess?: () => void;
}

export function AuthRequired({ subdomain, primaryColor, onLoginSuccess }: AuthRequiredProps) {
  const router = useRouter();

  const handleLogin = () => {
    router.push(`/shop/${subdomain}/login?redirect=checkout`);
  };

  const handleRegister = () => {
    router.push(`/shop/${subdomain}/register?redirect=checkout`);
  };

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <div className={styles.iconWrapper}>
          <Lock size={64} className={styles.icon} style={{ color: primaryColor || '#007bff' }} />
        </div>
        
        <h2 className={styles.title}>Inicia Sesión para Continuar</h2>
        
        <p className={styles.description}>
          Para realizar tu pedido necesitas tener una cuenta. Esto nos permite gestionar tu pedido 
          y mantener un historial de tus compras.
        </p>

        <div className={styles.actions}>
          <button
            onClick={handleLogin}
            className={styles.primaryButton}
            style={{ backgroundColor: primaryColor || '#007bff' }}
          >
            <LogIn size={20} />
            Iniciar Sesión
          </button>

          <div className={styles.divider}>
            <span>o</span>
          </div>

          <button
            onClick={handleRegister}
            className={styles.secondaryButton}
            style={{ borderColor: primaryColor || '#007bff', color: primaryColor || '#007bff' }}
          >
            <UserPlus size={20} />
            Crear Cuenta Nueva
          </button>
        </div>

        <div className={styles.benefits}>
          <h3>Beneficios de tener una cuenta:</h3>
          <ul>
            <li>Guarda tus direcciones de envío</li>
            <li>Historial de pedidos</li>
            <li>Seguimiento de entregas</li>
            <li>Proceso de compra más rápido</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

