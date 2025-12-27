'use client';

import React, { useState, useRef, useEffect } from 'react';
import { User, Building2, Phone } from 'lucide-react';
import TextInput from '../UI/TextInput/TextInput';
import PhoneInput from '../UI/PhoneInput/PhoneInput';
import './styles/Login.css';

const Login = ({
    // Configuración de la empresa
    companyName = "Eureka POS",
    companyLogo = "/eklogo.jpg",
    welcomeMessage = "Bienvenido de vuelta",

    // Callback cuando el login es exitoso
    onSuccess = () => { },
}) => {
    // Estados del flujo
    const [step, setStep] = useState('email'); // 'email', 'code', 'security-key', 'success', 'registration'
    const [email, setEmail] = useState('');
    const [emailError, setEmailError] = useState('');
    const [code, setCode] = useState(['', '', '', '', '', '']);
    const [codeError, setCodeError] = useState('');
    const [securityKey, setSecurityKey] = useState('');
    const [securityKeyError, setSecurityKeyError] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [verificationMethod, setVerificationMethod] = useState('code'); // 'code' o 'link'
    const [isNewUser, setIsNewUser] = useState(false); // Si es un usuario nuevo
    const [savedSessions, setSavedSessions] = useState([]);
    const [showSessions, setShowSessions] = useState(false);
    const [needsRegistration, setNeedsRegistration] = useState(false);
    const [tempToken, setTempToken] = useState('');
    const [registrationData, setRegistrationData] = useState({
        fullName: '',
        companyName: '',
        phone: ''
    });
    const [rememberMe, setRememberMe] = useState(false); // Checkbox "Recordarme"
    const [isLoadingSessions, setIsLoadingSessions] = useState(true);
    const [rememberMeForRegistration, setRememberMeForRegistration] = useState(false); // Para el flujo de registro
    const [successUserInfo, setSuccessUserInfo] = useState(null); // Info del usuario para mostrar en éxito

    // Referencias para los inputs del código
    const codeInputsRef = useRef([]);

    // Efecto para llamar onSuccess después de mostrar la pantalla de éxito
    useEffect(() => {
        if (step === 'success' && successUserInfo) {
            // Esperar 2.5 segundos para que el usuario vea el mensaje de éxito y la barra de progreso
            const timer = setTimeout(() => {
                onSuccess();
            }, 2500);
            return () => clearTimeout(timer);
        }
    }, [step, successUserInfo, onSuccess]);

    // Cargar sesiones guardadas al montar
    useEffect(() => {
        loadSavedSessions();

        // Leer parámetros de la URL si vienen del redirect del link mágico
        const urlParams = new URLSearchParams(window.location.search);
        const needsReg = urlParams.get('needsRegistration');
        const token = urlParams.get('tempToken');
        const emailParam = urlParams.get('email');

        if (needsReg === 'true' && token && emailParam) {
            setNeedsRegistration(true);
            setTempToken(token);
            setEmail(emailParam);
            setStep('registration');
            // Resetear rememberMe para el flujo de registro
            setRememberMeForRegistration(false);

            // Limpiar la URL para no mostrar los parámetros
            window.history.replaceState({}, '', '/login');
        }
    }, []);

    // Cargar sesiones guardadas
    const loadSavedSessions = async () => {
        setIsLoadingSessions(true);
        try {
            const response = await fetch('/api/auth/sessions');
            if (response.ok) {
                const sessions = await response.json();
                setSavedSessions(sessions);
            } else {
                // Si el endpoint falla, cargar desde localStorage
                loadSessionsFromLocalStorage();
            }
        } catch (error) {
            console.error('Error cargando sesiones desde API:', error);
            // Fallback a localStorage
            loadSessionsFromLocalStorage();
        } finally {
            setIsLoadingSessions(false);
        }
    };

    // Cargar sesiones desde localStorage
    const loadSessionsFromLocalStorage = () => {
        try {
            const sessions = JSON.parse(localStorage.getItem('eureka_saved_sessions') || '[]');
            setSavedSessions(sessions);
        } catch (error) {
            console.error('Error cargando sesiones desde localStorage:', error);
            setSavedSessions([]);
        }
    };

    // Guardar sesión en localStorage
    const saveSessionToLocalStorage = (sessionData) => {
        try {
            const sessions = JSON.parse(localStorage.getItem('eureka_saved_sessions') || '[]');

            // Evitar duplicados
            const existingIndex = sessions.findIndex(s => s.email === sessionData.email);
            const newSession = {
                id: sessionData.id || `session-${Date.now()}`,
                scope: 'PLATFORM',
                email: sessionData.email,
                name: sessionData.name || sessionData.email.split('@')[0],
                createdAt: new Date().toISOString(),
                lastUsedAt: new Date().toISOString(),
                current: false
            };

            if (existingIndex >= 0) {
                sessions[existingIndex] = newSession;
            } else {
                sessions.unshift(newSession);
            }

            // Mantener solo las últimas 5 sesiones
            const limitedSessions = sessions.slice(0, 5);
            localStorage.setItem('eureka_saved_sessions', JSON.stringify(limitedSessions));
            setSavedSessions(limitedSessions);
        } catch (error) {
            console.error('Error guardando sesión en localStorage:', error);
        }
    };

    // Cambiar a sesión guardada
    const handleSwitchToSession = async (session) => {
        // Si la sesión está expirada, solo pre-llenar el email
        if (session.isExpired) {
            setEmail(session.email);
            // NO hacer auto-login
            return;
        }

        // Si tiene sesión activa, hacer auto-login
        try {
            // Mostrar estado de carga mientras se procesa
            setIsLoading(true);

            const response = await fetch('/api/auth/switch-session', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ targetSessionId: session.id })
            });

            if (response.ok) {
                // Guardar info del usuario de la sesión para mostrar en pantalla de éxito
                setSuccessUserInfo({
                    email: session.email || '',
                    displayName: session.name || session.email?.split('@')[0] || 'Usuario'
                });
                setStep('success');
                // onSuccess se llamará automáticamente después de mostrar la pantalla de éxito
            } else {
                // Si falla, pre-llenar email
                setEmail(session.email);
                setIsLoading(false);
            }
        } catch (error) {
            console.error('Error cambiando sesión:', error);
            setEmail(session.email);
            setIsLoading(false);
        }
    };

    // Actualizar sesión como actual en localStorage
    const updateSessionAsCurrent = (sessionId) => {
        try {
            const sessions = JSON.parse(localStorage.getItem('eureka_saved_sessions') || '[]');
            const updatedSessions = sessions.map(session => ({
                ...session,
                current: session.id === sessionId
            }));
            localStorage.setItem('eureka_saved_sessions', JSON.stringify(updatedSessions));
            setSavedSessions(updatedSessions);
        } catch (error) {
            console.error('Error actualizando sesión como actual:', error);
        }
    };

    // Eliminar sesión guardada
    const handleRemoveSession = async (sessionId) => {
        try {
            // Intentar eliminar desde la API
            const response = await fetch('/api/auth/logout', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ sessionId })
            });

            if (response.ok) {
                loadSavedSessions();
            } else {
                // Si la API falla, eliminar desde localStorage
                removeSessionFromLocalStorage(sessionId);
            }
        } catch (error) {
            console.error('Error eliminando sesión desde API:', error);
            // Fallback a localStorage
            removeSessionFromLocalStorage(sessionId);
        }
    };

    // Eliminar sesión desde localStorage
    const removeSessionFromLocalStorage = (sessionId) => {
        try {
            const sessions = JSON.parse(localStorage.getItem('eureka_saved_sessions') || '[]');
            const filteredSessions = sessions.filter(s => s.id !== sessionId);
            localStorage.setItem('eureka_saved_sessions', JSON.stringify(filteredSessions));
            setSavedSessions(filteredSessions);
        } catch (error) {
            console.error('Error eliminando sesión desde localStorage:', error);
        }
    };

    // Validar email
    const validateEmail = (email) => {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    };

    // Manejar inicio de sesión - enviar código o link
    const handleSendVerification = async () => {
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
            const res = await fetch('/api/auth/request-code', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    email,
                    scope: 'PLATFORM',
                    method: verificationMethod // 'code' o 'link'
                })
            });

            const data = await res.json();

            // Verificar si hay error en la respuesta
            if (!res.ok || !data.ok) {
                // Usar el mensaje de error del servidor si está disponible
                const errorMessage = data.error || (
                    verificationMethod === 'link'
                        ? 'Error al enviar el link de verificación. Por favor, inténtalo de nuevo.'
                        : 'Error al enviar el código de verificación. Por favor, inténtalo de nuevo.'
                );

                console.error('Error al enviar verificación:', {
                    status: res.status,
                    error: data.error,
                    errorDetails: data.errorDetails,
                    data
                });

                setEmailError(errorMessage);
                return;
            }

            // Cambiar al paso correspondiente según el método
            if (verificationMethod === 'link') {
                setStep('link-sent');
            } else {
                setStep('code');
            }
            setIsNewUser(false);
        } catch (error) {
            console.error('Error al enviar verificación:', error);
            setEmailError(
                verificationMethod === 'link'
                    ? 'Error de conexión al enviar el link de verificación. Por favor, verifica tu conexión e inténtalo de nuevo.'
                    : 'Error de conexión al enviar el código de verificación. Por favor, verifica tu conexión e inténtalo de nuevo.'
            );
        } finally {
            setIsLoading(false);
        }
    };

    // Manejar verificación del código (live)
    const handleVerifyCode = async (codeToVerify = null) => {
        const fullCode = codeToVerify || code.filter(digit => digit && digit.trim() !== '').join('');

        if (fullCode.length !== 6) {
            setCodeError('Por favor ingrese el código completo');
            return;
        }

        setCodeError('');
        setIsLoading(true);

        try {
            const res = await fetch('/api/auth/verify-code', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    email,
                    code: fullCode,
                    rememberMe: rememberMe
                })
            });

            const data = await res.json();

            // Manejar bloqueo por demasiados intentos
            if (res.status === 429) {
                const blockedMessage = data.message || `Demasiados intentos fallidos. Debes esperar ${data.minutesRemaining || 10} minuto(s) antes de intentar nuevamente.`;
                setCodeError(blockedMessage);
                return;
            }

            if (!res.ok) {
                // Manejar intentos fallidos (pero no bloqueado aún)
                let errorMessage = data.error || 'Código inválido. Por favor, verifica e inténtalo nuevamente.';
                if (data.attemptsRemaining !== undefined && data.attemptsRemaining > 0) {
                    errorMessage += ` (${data.attemptsRemaining} intento(s) restante(s))`;
                }
                if (data.message) {
                    errorMessage = data.message;
                }
                setCodeError(errorMessage);
                return;
            }

            if (data.needsRegistration) {
                setNeedsRegistration(true);
                setTempToken(data.tempToken);
                setStep('registration');
            } else {
                // Solo guardar en localStorage si rememberMe está activado
                if (rememberMe) {
                    saveSessionToLocalStorage({
                        email: email,
                        name: data.user?.displayName || email.split('@')[0]
                    });
                }
                // Guardar info del usuario para mostrar en pantalla de éxito
                setSuccessUserInfo({
                    email: email,
                    displayName: data.user?.displayName || email.split('@')[0]
                });
                setStep('success');
                // onSuccess se llamará automáticamente después de mostrar la pantalla de éxito
            }
        } catch (error) {
            console.error('Error al verificar código:', error);
            setCodeError('Error al verificar el código. Por favor, inténtalo nuevamente.');
        } finally {
            setIsLoading(false);
        }
    };

    // Completar registro
    const handleCompleteRegistration = async () => {
        if (!registrationData.fullName || !registrationData.companyName) {
            setCodeError('Por favor complete todos los campos');
            return;
        }

        setIsLoading(true);
        setCodeError('');

        try {
            const res = await fetch('/api/auth/complete-registration', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    tempToken,
                    fullName: registrationData.fullName,
                    companyName: registrationData.companyName,
                    phone: registrationData.phone,
                    rememberMe: rememberMeForRegistration
                })
            });

            const data = await res.json();

            // Si la respuesta tiene un error explícito
            if (!res.ok && data.error) {
                // Si el mensaje indica que la cuenta fue creada pero hay un problema con la sesión
                if (data.error.includes('creada exitosamente') || data.warning) {
                    setCodeError(data.warning || data.error);
                    // Esperar un momento y luego intentar avanzar igualmente
                    // Guardar info del usuario para mostrar en pantalla de éxito
                    setSuccessUserInfo({
                        email: data.user?.email || email,
                        displayName: data.user?.displayName || registrationData.fullName
                    });
                    setTimeout(() => {
                        // Solo guardar sesión en localStorage si rememberMe está activado
                        if (rememberMeForRegistration && data.user) {
                            saveSessionToLocalStorage({
                                email: data.user.email || email,
                                name: data.user.displayName || registrationData.fullName
                            });
                        }
                        setStep('success');
                        // onSuccess se llamará automáticamente después de mostrar la pantalla de éxito
                    }, 2000);
                    return;
                }
                throw new Error(data.error);
            }

            // Si la respuesta es exitosa (status 201 o 200)
            if (res.ok && data.ok !== false) {
                // Solo guardar sesión en localStorage si rememberMe está activado
                if (rememberMeForRegistration) {
                    saveSessionToLocalStorage({
                        email: data.user?.email || email,
                        name: data.user?.displayName || registrationData.fullName
                    });
                }

                // Si hay una advertencia pero todo está bien
                // Guardar info del usuario para mostrar en pantalla de éxito
                setSuccessUserInfo({
                    email: data.user?.email || email,
                    displayName: data.user?.displayName || registrationData.fullName
                });
                if (data.warning) {
                    setCodeError(data.warning);
                    // Esperar un momento antes de avanzar
                    setTimeout(() => {
                        setStep('success');
                        // onSuccess se llamará automáticamente después de mostrar la pantalla de éxito
                    }, 2000);
                } else {
                    setStep('success');
                    // onSuccess se llamará automáticamente después de mostrar la pantalla de éxito
                }
            } else {
                // Si ok es false pero hay datos, la cuenta fue creada
                if (data.warning || (data.user && data.tenant)) {
                    setCodeError(data.warning || 'Tu cuenta fue creada exitosamente, pero hubo un problema al iniciar sesión. Serás redirigido para iniciar sesión manualmente.');
                    // Guardar info del usuario para mostrar en pantalla de éxito
                    setSuccessUserInfo({
                        email: data.user?.email || email,
                        displayName: data.user?.displayName || registrationData.fullName
                    });
                    setTimeout(() => {
                        // Solo guardar sesión en localStorage si rememberMe está activado
                        if (rememberMeForRegistration && data.user) {
                            saveSessionToLocalStorage({
                                email: data.user.email || email,
                                name: data.user.displayName || registrationData.fullName
                            });
                        }
                        setStep('success');
                        // onSuccess se llamará automáticamente después de mostrar la pantalla de éxito
                    }, 2000);
                } else {
                    throw new Error(data.error || 'Error al crear la cuenta');
                }
            }
        } catch (error) {
            console.error('Error completando registro:', error);
            // Mostrar mensaje de error más descriptivo
            const errorMessage = error.message || 'Error al crear la cuenta. Si tu cuenta fue creada, intenta iniciar sesión manualmente.';
            setCodeError(errorMessage);
        } finally {
            setIsLoading(false);
        }
    };

    // Manejar cambio en inputs del código
    const handleCodeChange = (index, value) => {
        // Solo permitir números y limpiar el valor
        const cleanValue = value.replace(/\D/g, ''); // Remover cualquier carácter no numérico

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

    // Manejar pegado de código completo
    const handleCodePaste = (e, index) => {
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

    // Manejar tecla en inputs del código
    const handleCodeKeyDown = (index, e) => {
        if (e.key === 'Backspace' && !code[index] && index > 0) {
            codeInputsRef.current[index - 1]?.focus();
        }

        if (e.key === 'Enter') {
            const currentCode = code.filter(digit => digit && digit.trim() !== '').join('');
            if (currentCode.length === 6) {
                handleVerifyCode();
            }
        }
    };

    // Manejar tecla Enter en email
    const handleKeyPress = (e) => {
        if (e.key === 'Enter') {
            handleSendVerification();
        }
    };

    // Reenviar código
    const handleResendCode = async () => {
        setCode(['', '', '', '', '', '']);
        setCodeError('');
        await handleSendVerification();
    };

    // Volver al paso de email
    const handleBackToEmail = () => {
        setStep('email');
        setCode(['', '', '', '', '', '']);
        setCodeError('');
    };

    // Formatear clave de seguridad automáticamente (8 grupos de 4 caracteres con guiones)
    const formatSecurityKey = (value) => {
        // Remover todos los caracteres no alfanuméricos y convertir a mayúsculas
        const cleaned = value.replace(/[^A-Z0-9]/gi, '').toUpperCase();

        // Limitar a 32 caracteres (8 grupos x 4 caracteres)
        const limited = cleaned.slice(0, 32);

        // Agrupar en bloques de 4 caracteres separados por guiones
        const groups = [];
        for (let i = 0; i < limited.length; i += 4) {
            groups.push(limited.slice(i, i + 4));
        }

        return groups.join('-');
    };

    // Manejar cambio en input de clave de seguridad
    const handleSecurityKeyChange = (e) => {
        const formatted = formatSecurityKey(e.target.value);
        setSecurityKey(formatted);
        setSecurityKeyError('');
    };

    // Manejar login con clave de seguridad
    const handleSecurityKeyLogin = async () => {
        if (!securityKey.trim()) {
            setSecurityKeyError('La clave de seguridad es requerida');
            return;
        }

        setSecurityKeyError('');
        setIsLoading(true);

        try {
            const res = await fetch('/api/auth/login-security-key', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    securityKey: securityKey.trim(),
                    rememberMe: rememberMe
                })
            });

            const data = await res.json();

            if (!res.ok || !data.ok) {
                // Manejar bloqueo por demasiados intentos
                if (res.status === 429) {
                    const blockedMessage = data.message || `Demasiados intentos fallidos. Debes esperar ${data.minutesRemaining || 10} minuto(s) antes de intentar nuevamente.`;
                    setSecurityKeyError(blockedMessage);
                    return;
                }

                // Manejar intentos fallidos (pero no bloqueado aún)
                let errorMessage = data.error || 'Clave de seguridad inválida. Por favor, verifica e inténtalo de nuevo.';
                if (data.attemptsRemaining !== undefined && data.attemptsRemaining > 0) {
                    errorMessage += ` (${data.attemptsRemaining} intento(s) restante(s))`;
                }
                if (data.message) {
                    errorMessage = data.message;
                }
                setSecurityKeyError(errorMessage);
                return;
            }

            // Login exitoso
            if (rememberMe && data.user) {
                saveSessionToLocalStorage({
                    email: data.user.email,
                    name: data.user.displayName || data.user.email.split('@')[0]
                });
            }

            // Guardar info del usuario para mostrar en pantalla de éxito
            setSuccessUserInfo({
                email: data.user?.email || '',
                displayName: data.user?.displayName || data.user?.email?.split('@')[0] || 'Usuario'
            });
            setStep('success');
            // onSuccess se llamará automáticamente después de mostrar la pantalla de éxito
        } catch (error) {
            console.error('Error al iniciar sesión con clave de seguridad:', error);
            setSecurityKeyError('Error de conexión. Por favor, verifica tu conexión e inténtalo de nuevo.');
        } finally {
            setIsLoading(false);
        }
    };

    // Cambiar a modo clave de seguridad
    const handleSwitchToSecurityKey = () => {
        setStep('security-key');
        setSecurityKey('');
        setSecurityKeyError('');
        setEmail('');
        setEmailError('');
    };

    // Volver de clave de seguridad a email
    const handleBackFromSecurityKey = () => {
        setStep('email');
        setSecurityKey('');
        setSecurityKeyError('');
    };

    return (
        <div className="login-container">
            <div className="login-card">
                {/* Header */}
                <div className="login-header">
                    {companyLogo && (
                        <img src={companyLogo} alt={`${companyName} logo`} className="company-logo" />
                    )}
                    <h1 className="company-name">{companyName}</h1>
                    <p className="welcome-message">
                        {step === 'email' && welcomeMessage}
                        {step === 'code' && 'Ingresa el código de verificación'}
                        {step === 'link-sent' && 'Revisa tu correo electrónico'}
                        {step === 'security-key' && 'Ingresar con clave de seguridad'}
                    </p>
                </div>

                {/* Formulario principal */}
                <div className="login-form">
                    {/* Paso 1: Ingresar email */}
                    {step === 'email' && (
                        <>
                            {/* Sesiones guardadas */}
                            {isLoadingSessions ? (
                                <div className="saved-sessions-compact">
                                    <h3 className="saved-sessions-title">Cuentas guardadas</h3>
                                    <div className="sessions-list-compact">
                                        {[1, 2].map(i => (
                                            <div key={i} className="session-chip skeleton">
                                                <div className="chip-avatar skeleton-circle"></div>
                                                <div className="chip-info">
                                                    <div className="skeleton-line"></div>
                                                    <div className="skeleton-line short"></div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ) : savedSessions.length > 0 && (
                                <div className="saved-sessions-compact">
                                    <h3 className="saved-sessions-title">Cuentas guardadas</h3>
                                    <div className="sessions-list-compact">
                                        {savedSessions.map((session) => (
                                            <div
                                                key={session.id}
                                                className={`session-chip ${session.isExpired ? 'expired' : ''} ${session.current ? 'current' : ''}`}
                                                onClick={() => handleSwitchToSession(session)}
                                            >
                                                <div
                                                    className="chip-avatar"
                                                    style={{
                                                        backgroundColor: `hsl(${session.id.charCodeAt(0) * 137.5 % 360}, 70%, 50%)`
                                                    }}
                                                >
                                                    {session.name?.charAt(0).toUpperCase() || 'U'}
                                                </div>
                                                <div className="chip-info">
                                                    <div className="chip-name-row">
                                                        <span className="chip-name">{session.name || 'Usuario'}</span>
                                                        {session.current && !session.isExpired && (
                                                            <span className="chip-status-badge current">Actual</span>
                                                        )}
                                                    </div>
                                                    <span className="chip-email">{session.email}</span>
                                                    {session.isExpired && (
                                                        <span className="chip-status-badge">Sesión expirada</span>
                                                    )}
                                                </div>
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        handleRemoveSession(session.id);
                                                    }}
                                                    className="chip-remove"
                                                    aria-label="Eliminar cuenta"
                                                >
                                                    ×
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            <div className="input-group">
                                <label htmlFor="email" className="input-label">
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
                                    onKeyPress={handleKeyPress}
                                    className={`input-field ${emailError ? 'input-error' : ''}`}
                                    placeholder="ejemplo@correo.com"
                                    disabled={isLoading}
                                    autoFocus
                                />
                                {emailError && <span className="error-message">{emailError}</span>}
                            </div>

                            {/* Checkbox Recordarme */}
                            <div className="checkbox-group">
                                <label className="checkbox-label">
                                    <input
                                        type="checkbox"
                                        checked={rememberMe}
                                        onChange={(e) => setRememberMe(e.target.checked)}
                                        disabled={isLoading}
                                    />
                                    <span>Recordarme en este dispositivo</span>
                                </label>
                                <p className="checkbox-hint">
                                    Si no marcas esta opción, tu sesión se cerrará al cerrar el navegador.
                                </p>
                            </div>

                            {/* Selector de método de verificación */}
                            <div className="input-group">
                                <label className="input-label">
                                    Método de verificación
                                </label>
                                <div style={{ display: 'flex', gap: 'var(--md-spacing-sm)' }}>
                                    <button
                                        type="button"
                                        onClick={() => setVerificationMethod('code')}
                                        className={verificationMethod === 'code' ? 'primary-button' : 'text-button'}
                                        style={{ flex: 1 }}
                                        disabled={isLoading}
                                    >
                                        Código
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setVerificationMethod('link')}
                                        className={verificationMethod === 'link' ? 'primary-button' : 'text-button'}
                                        style={{ flex: 1 }}
                                        disabled={isLoading}
                                    >
                                        Link
                                    </button>
                                </div>
                            </div>

                            {/* Botón iniciar sesión */}
                            <button
                                onClick={handleSendVerification}
                                disabled={isLoading}
                                className="primary-button"
                            >
                                {isLoading ? (
                                    <div className="button-content">
                                        <div className="spinner"></div>
                                        Enviando...
                                    </div>
                                ) : (
                                    verificationMethod === 'code' ? 'Enviar código' : 'Enviar link'
                                )}
                            </button>

                            {/* Opción de clave de seguridad */}
                            <div style={{ marginTop: 'var(--md-spacing-md)', paddingTop: 'var(--md-spacing-md)', borderTop: '1px solid var(--md-color-outline-variant)' }}>
                                <button
                                    type="button"
                                    onClick={handleSwitchToSecurityKey}
                                    className="text-button"
                                    style={{
                                        width: '100%',
                                        fontSize: '0.875rem',
                                        color: 'var(--md-color-primary)',
                                        textDecoration: 'underline'
                                    }}
                                    disabled={isLoading}
                                >
                                    Ingresar con clave de seguridad
                                </button>
                            </div>
                        </>
                    )}

                    {/* Paso: Ingresar clave de seguridad */}
                    {step === 'security-key' && (
                        <>
                            <div className="input-group">
                                <label className="input-label">
                                    Clave de Seguridad
                                </label>
                                <input
                                    type="text"
                                    value={securityKey}
                                    onChange={handleSecurityKeyChange}
                                    onKeyPress={(e) => {
                                        if (e.key === 'Enter') {
                                            handleSecurityKeyLogin();
                                        }
                                    }}
                                    placeholder="ABCD-EFGH-IJKL-MNOP-QRST-UVWX-YZ12-3456"
                                    className={`input-field security-key-input ${securityKeyError ? 'input-error' : ''}`}
                                    disabled={isLoading}
                                    autoFocus
                                />
                                {securityKeyError && (
                                    <span className="error-message">{securityKeyError}</span>
                                )}
                                <div className="security-key-hint">
                                    <div className="security-key-hint-icon">
                                        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                                            <path d="M8 1C4.13401 1 1 4.13401 1 8C1 11.866 4.13401 15 8 15C11.866 15 15 11.866 15 8C15 4.13401 11.866 1 8 1Z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                                            <path d="M8 11V8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                                            <circle cx="8" cy="5.5" r="0.75" fill="currentColor" />
                                        </svg>
                                    </div>
                                    <div className="security-key-hint-content">
                                        <p className="security-key-hint-title">Clave de seguridad</p>
                                        <p className="security-key-hint-text">
                                            Proporcionada por el administrador del tenant. Solo el propietario puede utilizar esta opción de acceso.
                                        </p>
                                    </div>
                                </div>
                            </div>

                            {/* Checkbox Recordarme */}
                            <div className="checkbox-group">
                                <label className="checkbox-label">
                                    <input
                                        type="checkbox"
                                        checked={rememberMe}
                                        onChange={(e) => setRememberMe(e.target.checked)}
                                        disabled={isLoading}
                                    />
                                    <span>Recordarme en este dispositivo</span>
                                </label>
                            </div>

                            {/* Botones */}
                            <div style={{ display: 'flex', gap: 'var(--md-spacing-sm)', marginTop: 'var(--md-spacing-md)' }}>
                                <button
                                    type="button"
                                    onClick={handleBackFromSecurityKey}
                                    className="text-button"
                                    disabled={isLoading}
                                    style={{ flex: 1 }}
                                >
                                    Volver
                                </button>
                                <button
                                    onClick={handleSecurityKeyLogin}
                                    disabled={isLoading || !securityKey.trim()}
                                    className="primary-button"
                                    style={{ flex: 1 }}
                                >
                                    {isLoading ? (
                                        <div className="button-content">
                                            <div className="spinner"></div>
                                            Verificando...
                                        </div>
                                    ) : (
                                        'Ingresar'
                                    )}
                                </button>
                            </div>
                        </>
                    )}

                    {/* Paso 2: Ingresar código de verificación */}
                    {step === 'code' && (
                        <>
                            <div className="input-group">
                                <p className="code-description">
                                    {isNewUser
                                        ? `Hemos enviado un código de verificación a ${email} para crear tu cuenta`
                                        : `Hemos enviado un código de 6 dígitos a ${email}`
                                    }
                                </p>
                                <div className="code-inputs">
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
                                            className={`code-input ${codeError ? 'input-error' : ''}`}
                                            disabled={isLoading}
                                            autoFocus={index === 0}
                                        />
                                    ))}
                                </div>
                                {codeError && <span className="error-message">{codeError}</span>}
                            </div>

                            {/* Botón verificar */}
                            <button
                                onClick={handleVerifyCode}
                                disabled={isLoading || code.some(digit => !digit)}
                                className="primary-button"
                            >
                                {isLoading ? (
                                    <div className="button-content">
                                        <div className="spinner"></div>
                                        {isNewUser ? 'Creando cuenta...' : 'Verificando...'}
                                    </div>
                                ) : (
                                    isNewUser ? 'Crear cuenta' : 'Verificar código'
                                )}
                            </button>

                            {/* Opciones adicionales */}
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <button
                                    onClick={handleBackToEmail}
                                    disabled={isLoading}
                                    className="text-button"
                                >
                                    Cambiar email
                                </button>
                                <button
                                    onClick={handleResendCode}
                                    disabled={isLoading}
                                    className="text-button"
                                >
                                    Reenviar código
                                </button>
                            </div>
                        </>
                    )}

                    {/* Paso 3: Link enviado */}
                    {step === 'link-sent' && (
                        <>
                            <div className="input-group">
                                <p className="code-description">
                                    Hemos enviado un link de verificación a <strong>{email}</strong>
                                </p>
                                <p className="code-description" style={{ marginTop: 'var(--md-spacing-md)' }}>
                                    Haz clic en el link del correo para iniciar sesión automáticamente.
                                </p>
                            </div>

                            <button
                                onClick={handleBackToEmail}
                                disabled={isLoading}
                                className="text-button"
                            >
                                Volver al inicio
                            </button>
                        </>
                    )}

                    {/* Paso 4: Registro de nuevo usuario */}
                    {step === 'registration' && (
                        <>
                            <div className="input-group">
                                <p className="code-description">
                                    ¡Bienvenido! Tu código ha sido verificado. Completa tu información para crear tu cuenta y empresa.
                                </p>
                            </div>

                            <div style={{ marginBottom: 'var(--md-spacing-md)' }}>
                                <TextInput
                                    label="Nombre completo"
                                    value={registrationData.fullName}
                                    onChange={(value) => setRegistrationData({ ...registrationData, fullName: value })}
                                    placeholder="Tu nombre completo"
                                    required
                                    disabled={isLoading}
                                    icon={User}
                                />
                            </div>

                            <div style={{ marginBottom: 'var(--md-spacing-md)' }}>
                                <TextInput
                                    label="Nombre de la empresa"
                                    value={registrationData.companyName}
                                    onChange={(value) => setRegistrationData({ ...registrationData, companyName: value })}
                                    placeholder="Nombre de tu empresa"
                                    required
                                    disabled={isLoading}
                                    icon={Building2}
                                />
                            </div>

                            <div style={{ marginBottom: 'var(--md-spacing-md)' }}>
                                <PhoneInput
                                    label="Teléfono"
                                    value={registrationData.phone}
                                    onChange={(value) => setRegistrationData({ ...registrationData, phone: value })}
                                    placeholder="123 456 7890"
                                    helperText="Opcional"
                                    disabled={isLoading}
                                    defaultCountryCode="+52"
                                    icon={Phone}
                                />
                            </div>

                            {/* Checkbox Recordarme para registro */}
                            <div className="checkbox-group">
                                <label className="checkbox-label">
                                    <input
                                        type="checkbox"
                                        checked={rememberMeForRegistration}
                                        onChange={(e) => setRememberMeForRegistration(e.target.checked)}
                                        disabled={isLoading}
                                    />
                                    <span>Recordarme en este dispositivo</span>
                                </label>
                                <p className="checkbox-hint">
                                    Si no marcas esta opción, tu sesión se cerrará al cerrar el navegador.
                                </p>
                            </div>

                            {codeError && <span className="error-message">{codeError}</span>}

                            <button
                                onClick={handleCompleteRegistration}
                                disabled={isLoading || !registrationData.fullName || !registrationData.companyName}
                                className="primary-button"
                            >
                                {isLoading ? (
                                    <div className="button-content">
                                        <div className="spinner"></div>
                                        Creando cuenta...
                                    </div>
                                ) : (
                                    'Crear mi cuenta'
                                )}
                            </button>

                            <button
                                onClick={handleBackToEmail}
                                disabled={isLoading}
                                className="text-button"
                            >
                                Volver al inicio
                            </button>
                        </>
                    )}

                    {/* Paso: Éxito de autenticación */}
                    {step === 'success' && (
                        <>
                            <div className="success-content">
                                <div className="success-icon">
                                    <svg width="64" height="64" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
                                        <circle cx="32" cy="32" r="32" fill="var(--md-success-100)" />
                                        <path d="M20 32L28 40L44 24" stroke="var(--md-success-600)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
                                    </svg>
                                </div>
                                <h2 className="success-title">¡Autenticación exitosa!</h2>
                                {successUserInfo && (
                                    <p className="success-message">
                                        Bienvenido, <strong>{successUserInfo.displayName}</strong>
                                    </p>
                                )}
                                <p className="success-description">
                                    Estamos iniciando tu sesión, por favor espera un momento...
                                </p>
                            </div>

                            <div className="success-progress-container">
                                <div className="success-progress-bar">
                                    <div className="success-progress-fill"></div>
                                </div>
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default Login;

