'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useCustomerAuth } from '@/contexts/CustomerAuthContext';
import styles from './CatalogLogin.module.css';

interface CatalogLoginProps {
  subdomain: string;
  catalogConfig: {
    logoUrl?: string | null;
    welcomeTitle?: string | null;
    primaryColor?: string;
    secondaryColor?: string;
  };
}

export function CatalogLogin({ subdomain, catalogConfig }: CatalogLoginProps) {
  const router = useRouter();
  const { refreshCustomer } = useCustomerAuth();

  const [step, setStep] = useState<'email' | 'code' | 'success' | 'deleted'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState(['', '', '', '', '', '']);
  const [emailError, setEmailError] = useState('');
  const [codeError, setCodeError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [successUserInfo, setSuccessUserInfo] = useState<{ name: string; email: string } | null>(null);
  const [accountDeletedInfo, setAccountDeletedInfo] = useState<{ contactEmail?: string; contactPhone?: string } | null>(null);

  const codeInputsRef = useRef<(HTMLInputElement | null)[]>([]);

  // Efecto para redirigir después de mostrar la pantalla de éxito
  useEffect(() => {
    if (step === 'success' && successUserInfo) {
      // Esperar 2.5 segundos para que el usuario vea el mensaje de éxito y la barra de progreso
      const timer = setTimeout(async () => {
        await refreshCustomer();
        router.push(`/shop/${subdomain}`);
      }, 2500);
      return () => clearTimeout(timer);
    }
  }, [step, successUserInfo, refreshCustomer, router, subdomain]);

  const primaryColor = catalogConfig.primaryColor || '#007bff';
  const secondaryColor = catalogConfig.secondaryColor || '#6c757d';

  const validateEmail = (email: string) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  const handleSendCode = async () => {
    if (!email.trim()) {
      setEmailError('El correo electrónico es requerido');
      return;
    }

    if (!validateEmail(email)) {
      setEmailError('Por favor ingrese un correo electrónico válido');
      return;
    }

    setEmailError('');
    setIsLoading(true);

    try {
      const res = await fetch('/api/catalog/auth/request-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, subdomain })
      });

      const data = await res.json();

      if (!res.ok || !data.ok) {
        setEmailError(data.error || 'Error al enviar el código');
        return;
      }

      setStep('code');
    } catch (error) {
      console.error('Error al enviar código:', error);
      setEmailError('Error de conexión. Por favor, inténtalo de nuevo.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyCode = async (codeToVerify?: string) => {
    const fullCode = codeToVerify || code.join('');

    if (fullCode.length !== 6) {
      setCodeError('Por favor ingrese el código completo');
      return;
    }

    setCodeError('');
    setIsLoading(true);

    try {
      const response = await fetch('/api/catalog/auth/verify-code', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, code: fullCode, subdomain, rememberMe }),
        credentials: 'include'
      });

      const result = await response.json();

      // Manejar bloqueo por demasiados intentos
      if (response.status === 429) {
        const blockedMessage = result.message || `Demasiados intentos fallidos. Debes esperar ${result.minutesRemaining || 10} minuto(s) antes de intentar nuevamente.`;
        setCodeError(blockedMessage);
        setAccountDeletedInfo(null);
        return;
      }

      // Manejar cuenta eliminada
      if (response.status === 403 && result.error === 'Cuenta eliminada') {
        setAccountDeletedInfo({
          contactEmail: result.contactEmail || null,
          contactPhone: result.contactPhone || null,
        });
        setStep('deleted');
        return;
      }

      if (response.ok && result.ok) {
        // Guardar info del usuario para mostrar en pantalla de éxito
        setSuccessUserInfo({
          name: result.customer?.name || email.split('@')[0],
          email: result.customer?.email || email
        });
        setAccountDeletedInfo(null);
        setStep('success');
        // La redirección se hará automáticamente después de mostrar la pantalla de éxito
      } else {
        // Manejar intentos fallidos (pero no bloqueado aún)
        setAccountDeletedInfo(null);
        let errorMessage = result.error || 'Código inválido. Por favor, verifica e inténtalo nuevamente.';
        if (result.attemptsRemaining !== undefined && result.attemptsRemaining > 0) {
          errorMessage += ` (${result.attemptsRemaining} intento(s) restante(s))`;
        }
        if (result.message) {
          errorMessage = result.message;
        }
        setCodeError(errorMessage);
      }
    } catch (error) {
      console.error('Error al verificar código:', error);
      setCodeError('Error al verificar el código');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCodeChange = (index: number, value: string) => {
    // Solo permitir números y limpiar el valor
    const cleanValue = value.replace(/\D/g, '');

    if (cleanValue && !/^\d$/.test(cleanValue)) return;

    // Verificar si se está escribiendo un código completo de 6 dígitos
    if (cleanValue.length === 6 && /^\d{6}$/.test(cleanValue)) {
      const digits = cleanValue.split('');
      const newCode = ['', '', '', '', '', '']; // Inicializar array limpio

      // Distribuir los dígitos en todos los campos
      for (let i = 0; i < 6; i++) {
        newCode[i] = digits[i] || '';
      }

      setCode(newCode);
      setCodeError('');

      // Focus en el último campo
      codeInputsRef.current[5]?.focus();

      // Auto-verificar pasando el código directamente
      setTimeout(() => {
        handleVerifyCode(cleanValue);
      }, 100);
      return;
    }

    const newCode = [...code];
    newCode[index] = cleanValue;
    setCode(newCode);
    setCodeError('');

    // Auto-focus al siguiente input si se ingresó un dígito
    if (cleanValue && index < 5) {
      codeInputsRef.current[index + 1]?.focus();
    }

    // Auto-verificar cuando se complete el código manualmente
    const currentCode = newCode.filter(digit => digit && digit.trim() !== '').join('');
    if (currentCode.length === 6) {
      setTimeout(() => {
        handleVerifyCode(currentCode);
      }, 100);
    }
  };

  const handleCodePaste = (e: React.ClipboardEvent, index: number) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData('text').trim();

    // Verificar si es un código de 6 dígitos
    if (/^\d{6}$/.test(pastedData)) {
      const digits = pastedData.split('');
      const newCode = [...code];

      // Distribuir los dígitos en los campos
      for (let i = 0; i < 6; i++) {
        newCode[i] = digits[i] || '';
      }

      setCode(newCode);
      setCodeError('');

      // Focus en el último campo
      codeInputsRef.current[5]?.focus();

      // Auto-verificar pasando el código directamente
      setTimeout(() => {
        handleVerifyCode(pastedData);
      }, 100);
    } else if (/^\d+$/.test(pastedData)) {
      // Si son solo números pero no 6 dígitos, tomar solo el primer dígito
      const value = pastedData.charAt(0);
      if (value) {
        handleCodeChange(index, value);
      }
    } else {
      // Si contiene caracteres no numéricos, ignorar
      console.log('Pegado ignorado: no es un código válido');
    }
  };

  const handleCodeKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace' && !code[index] && index > 0) {
      codeInputsRef.current[index - 1]?.focus();
    }

    if (e.key === 'Enter') {
      const currentCode = code.join('');
      if (currentCode.length === 6) {
        handleVerifyCode();
      }
    }
  };

  const handleBackToEmail = () => {
    setStep('email');
    setCode(['', '', '', '', '', '']);
    setCodeError('');
    setAccountDeletedInfo(null);
  };

  return (
    <div
      className={styles.container}
      style={{
        '--primary-color': primaryColor,
        '--secondary-color': secondaryColor,
      } as React.CSSProperties}
    >
      <div className={styles.card}>
        <div className={styles.header}>
          {catalogConfig.logoUrl && (
            <img
              src={catalogConfig.logoUrl}
              alt="Logo"
              className={styles.logo}
            />
          )}
          <h1 className={styles.title}>
            {catalogConfig.welcomeTitle || 'Catálogo en Línea'}
          </h1>
          <p className={styles.subtitle}>
            {step === 'email' ? 'Inicia sesión con tu correo' : step === 'code' ? 'Ingresa el código de verificación' : step === 'deleted' ? 'Cuenta eliminada' : ''}
          </p>
        </div>

        <div className={styles.form}>
          {step === 'email' && (
            <>
              <div className={styles.inputGroup}>
                <label htmlFor="email" className={styles.label}>
                  Correo electrónico
                </label>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setEmailError('');
                  }}
                  onKeyPress={(e) => {
                    if (e.key === 'Enter') handleSendCode();
                  }}
                  className={`${styles.input} ${emailError ? styles.inputError : ''}`}
                  placeholder="tu@email.com"
                  disabled={isLoading}
                  autoFocus
                />
                {emailError && <span className={styles.error}>{emailError}</span>}
              </div>

              <div className={styles.checkboxGroup}>
                <label className={styles.checkboxLabel}>
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    disabled={isLoading}
                  />
                  <span>Recordarme en este dispositivo</span>
                </label>
              </div>

              <button
                onClick={handleSendCode}
                disabled={isLoading}
                className={styles.button}
              >
                {isLoading ? 'Enviando...' : 'Enviar código'}
              </button>
            </>
          )}

          {step === 'code' && (
            <>
              <div className={styles.inputGroup}>
                <p className={styles.codeDescription}>
                  Hemos enviado un código de 6 dígitos a <strong>{email}</strong>
                </p>
                <div className={styles.codeInputs}>
                  {code.map((digit, index) => (
                    <input
                      key={index}
                      ref={(el) => (codeInputsRef.current[index] = el)}
                      type="text"
                      inputMode="numeric"
                      maxLength={1}
                      value={digit}
                      onChange={(e) => handleCodeChange(index, e.target.value)}
                      onKeyDown={(e) => handleCodeKeyDown(index, e)}
                      onPaste={(e) => handleCodePaste(e, index)}
                      className={`${styles.codeInput} ${codeError ? styles.inputError : ''}`}
                      disabled={isLoading}
                      autoFocus={index === 0}
                    />
                  ))}
                </div>
                {codeError && <span className={styles.error}>{codeError}</span>}
              </div>

              <button
                onClick={() => handleVerifyCode()}
                disabled={isLoading || code.some(digit => !digit)}
                className={styles.button}
              >
                {isLoading ? 'Verificando...' : 'Verificar código'}
              </button>

              <div className={styles.actions}>
                <button
                  onClick={handleBackToEmail}
                  disabled={isLoading}
                  className={styles.textButton}
                >
                  Cambiar email
                </button>
                <button
                  onClick={handleSendCode}
                  disabled={isLoading}
                  className={styles.textButton}
                >
                  Reenviar código
                </button>
              </div>
            </>
          )}

          {step === 'deleted' && accountDeletedInfo && (
            <>
              <div className={styles.deletedContent}>
                <div className={styles.deletedIcon}>
                  <svg width="64" height="64" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <circle cx="32" cy="32" r="32" fill="rgba(245, 101, 101, 0.1)" />
                    <path d="M32 20V36M32 44H32.04" stroke="#f56565" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
                    <circle cx="32" cy="32" r="28" stroke="#f56565" strokeWidth="2" strokeDasharray="4 4" />
                  </svg>
                </div>
                <h2 className={styles.deletedTitle}>Cuenta Eliminada</h2>
                <p className={styles.deletedMessage}>
                  Lo sentimos, pero esta cuenta ha sido eliminada.
                </p>
                <p className={styles.deletedDescription}>
                  Para recuperarla, es necesario contactar con un administrador.
                </p>
                
                {(accountDeletedInfo.contactEmail || accountDeletedInfo.contactPhone) && (
                  <div className={styles.contactInfoBox}>
                    <p className={styles.contactInfoTitle}>Información de contacto:</p>
                    {accountDeletedInfo.contactEmail && (
                      <div className={styles.contactInfoItem}>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                          <path d="M4 4H20C21.1 4 22 4.9 22 6V18C22 19.1 21.1 20 20 20H4C2.9 20 2 19.1 2 18V6C2 4.9 2.9 4 4 4Z" stroke="#742a2a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                          <path d="M22 6L12 13L2 6" stroke="#742a2a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                        <span>{accountDeletedInfo.contactEmail}</span>
                      </div>
                    )}
                    {accountDeletedInfo.contactPhone && (
                      <div className={styles.contactInfoItem}>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                          <path d="M22 16.92V19.92C22.0011 20.1985 21.9441 20.4742 21.8325 20.7292C21.7209 20.9842 21.5573 21.2126 21.3522 21.3979C21.1472 21.5832 20.9053 21.7212 20.6424 21.8021C20.3795 21.883 20.1017 21.9049 19.83 21.866C16.7428 21.3831 13.787 20.2854 11.19 18.65C8.77382 17.2388 6.72533 15.3264 5.19 13.05C3.58984 10.6415 2.46928 7.92423 1.9 5.05C1.86114 4.78201 1.88283 4.50867 1.96298 4.24961C2.04314 3.99056 2.17931 3.75245 2.36183 3.55187C2.54435 3.3513 2.76869 3.19319 3.01906 3.08867C3.26943 2.98415 3.5397 2.93567 3.81 2.94605H6.81C7.56732 2.92705 8.30627 3.18676 8.88153 3.67306C9.45679 4.15935 9.82784 4.83835 9.92 5.59C10.0269 6.41055 10.2178 7.21689 10.49 8C10.8051 8.92254 11.2444 9.79859 11.8 10.6C11.9589 10.8296 12.0599 11.0947 12.0939 11.3726C12.1279 11.6504 12.0939 11.9321 11.995 12.1925C11.896 12.4529 11.7353 12.6842 11.5275 12.8649C11.3197 13.0457 11.0712 13.1702 10.8 13.23C10.3353 13.3345 9.862 13.4018 9.39 13.43C8.83038 13.4725 8.30814 13.7257 7.92581 14.1348C7.54349 14.544 7.32984 15.0789 7.33 15.63V18.63C7.91574 18.5704 8.497 18.4732 9.07 18.34L9.31 18.28C9.58442 18.2089 9.87318 18.2089 10.1476 18.28C10.422 18.3511 10.6743 18.4921 10.88 18.69L11.11 18.92C11.3503 19.1483 11.5582 19.4074 11.7276 19.6903C11.897 19.9732 12.0258 20.2768 12.11 20.59C12.3204 21.3691 12.7858 22.0618 13.4315 22.5466C14.0772 23.0315 14.8695 23.2815 15.68 23.26H18.68C19.3478 23.2731 19.9989 23.0547 20.5309 22.6398C21.0629 22.2249 21.4444 21.6368 21.61 20.97C21.6967 20.6301 21.6967 20.2759 21.61 19.936C21.5233 19.5961 21.3528 19.2821 21.1141 19.0232C20.8754 18.7643 20.5763 18.5686 20.2434 18.454C19.9105 18.3394 19.554 18.3093 19.207 18.366L18.967 18.426C18.6135 18.5054 18.2484 18.5444 17.88 18.54C17.3968 18.5456 16.9168 18.4753 16.46 18.33" stroke="#742a2a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                        <span>{accountDeletedInfo.contactPhone}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <button
                onClick={handleBackToEmail}
                className={styles.button}
              >
                Volver al inicio
              </button>
            </>
          )}

          {step === 'success' && (
            <>
              <div className={styles.successContent}>
                <div className={styles.successIcon}>
                  <svg width="64" height="64" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <circle cx="32" cy="32" r="32" fill="rgba(34, 197, 94, 0.1)" />
                    <path d="M20 32L28 40L44 24" stroke="#22c55e" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
                <h2 className={styles.successTitle}>¡Autenticación exitosa!</h2>
                {successUserInfo && (
                  <p className={styles.successMessage}>
                    Bienvenido, <strong>{successUserInfo.name}</strong>
                  </p>
                )}
                <p className={styles.successDescription}>
                  Estamos iniciando tu sesión, por favor espera un momento...
                </p>
              </div>

              <div className={styles.successProgressContainer}>
                <div className={styles.successProgressBar}>
                  <div className={styles.successProgressFill}></div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
