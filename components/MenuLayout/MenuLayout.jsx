'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
    Menu,
    X,
    ChevronRight,
    History,
    User,
    Building2,
    Settings,
    Bell,
    Search,
    ChevronLeft,
    ChevronDown,
    LogOut,
    UserCircle,
    Sun,
    Moon,
    Monitor,
    Ticket,
    Package
} from 'lucide-react';
import { NavigationProvider, useNavigationContext, ScreenProvider } from './context/NavigationContext';
import BranchSelector from './BranchSelector';
import { useTheme } from '../../hooks/useTheme';
import { useStampBalance } from '../../hooks/useStampBalance';
import { usePermissions } from '../../hooks/usePermissions';
import { useUser } from '../../contexts/UserContext';
import StampBalanceModal from '../Billing/StampBalanceModal';
import styles from './styles/MenuLayout.module.css';

// Componente para tooltip con posición fija
const TooltipButton = ({ children, tooltipText, className, onClick, active = false }) => {
    const buttonRef = useRef(null);
    const [tooltipPosition, setTooltipPosition] = useState({ top: 0, left: 0 });
    const [showTooltip, setShowTooltip] = useState(false);

    const updateTooltipPosition = () => {
        if (buttonRef.current) {
            const rect = buttonRef.current.getBoundingClientRect();
            setTooltipPosition({
                top: rect.top + rect.height / 2,
                left: rect.right + 0.5 * 16 // 0.5rem en px
            });
        }
    };

    const handleMouseEnter = () => {
        updateTooltipPosition();
        setShowTooltip(true);
    };

    const handleMouseLeave = () => {
        setShowTooltip(false);
    };

    useEffect(() => {
        const handleScroll = () => {
            if (showTooltip) {
                updateTooltipPosition();
            }
        };

        const handleResize = () => {
            if (showTooltip) {
                updateTooltipPosition();
            }
        };

        window.addEventListener('scroll', handleScroll, true);
        window.addEventListener('resize', handleResize);

        return () => {
            window.removeEventListener('scroll', handleScroll, true);
            window.removeEventListener('resize', handleResize);
        };
    }, [showTooltip]);

    return (
        <div className={styles.tooltip}>
            <button
                ref={buttonRef}
                onClick={onClick}
                onMouseEnter={handleMouseEnter}
                onMouseLeave={handleMouseLeave}
                className={className}
            >
                {children}
            </button>
            {showTooltip && tooltipText && (
                <div
                    className={styles.tooltipContent}
                    style={{
                        top: `${tooltipPosition.top}px`,
                        left: `${tooltipPosition.left}px`,
                        transform: 'translateY(-50%)'
                    }}
                >
                    {tooltipText}
                </div>
            )}
        </div>
    );
};

const MenuLayoutContent = ({
    // Company configuration
    company = {
        name: "Mi Empresa",
        branch: "Sucursal Principal",
        logo: null
    },

    // User configuration
    user = {
        name: "Usuario",
        avatar: null,
        role: "Admin",
        email: "usuario@empresa.com"
    },

    // Navigation options
    options = [],

    // Profile option (separate from main menu)
    profileOption = null,

    // Initial configuration
    initialConfig = {
        defaultOption: null,
        defaultScreen: null
    },

    // Callbacks
    onUserProfileClick = null,
    onActionHistoryClick = null,
    onUserMenuOptionClick = null,

    // Additional props
    showActionHistory = false,
    showSearch = false,
    enableMobileMode = true,
    initialSidebarCollapsed = false,

    // New props for user menu and footer
    userMenuOptions = [],
    footerOptions = [],
    systemVersion = null,

    // Settings screens for search
    settingsScreens = [],

    // Settings main component
    settingsMainComponent = null
}) => {
    const navigation = useNavigationContext();
    const [sidebarOpen, setSidebarOpen] = useState(true);
    const [actionHistoryOpen, setActionHistoryOpen] = useState(false);
    const [isMobile, setIsMobile] = useState(false);
    const [version, setVersion] = useState(systemVersion || '0.1.0');

    // Load version from package.json if not provided
    useEffect(() => {
        if (!systemVersion) {
            // Try to load from package.json
            fetch('/package.json')
                .then(response => response.json())
                .then(pkg => setVersion(pkg.version))
                .catch(() => {
                    // Fallback to default version if fetch fails
                    setVersion('0.1.0');
                });
        }
    }, [systemVersion]);

    // Listen for custom navigation events from footer
    useEffect(() => {
        const handleNavigateToConfig = (event) => {
            const configOption = event.detail;

            // Establecer la opción activa
            navigation.setOpcionActiva(configOption);

            // Crear la pila inicial para configuración si no existe
            const currentPilas = navigation.pilasPantallas;
            if (!currentPilas[configOption.id]) {
                const firstScreen = configOption.screens?.[0];
                if (firstScreen) {
                    const nuevaPila = [{
                        instanceId: `${configOption.id}-inicial`,
                        id: firstScreen.id,
                        component: firstScreen.component,
                        props: firstScreen.props || {},
                        label: firstScreen.title || firstScreen.id,
                        icon: firstScreen.icon,
                        noPadding: firstScreen.noPadding || false,
                    }];

                    navigation.setPilasPantallas(prev => ({
                        ...prev,
                        [configOption.id]: nuevaPila
                    }));
                }
            }
        };

        const handleNavigateToOption = (event) => {
            const { optionId, screenId, props: customProps = {} } = event.detail;

            // Buscar la opción en el menú
            const option = options.find(opt => opt.id === optionId);
            if (option) {
                // Si hay un screenId específico, navegar a esa pantalla
                if (screenId) {
                    // Buscar la pantalla en la opción
                    const screen = option.screens?.find(s => s.id === screenId);
                    if (screen) {
                        // Verificar si ya estamos en esta opción ANTES de cambiar
                        const estaEnEstaOpcion = navigation.opcionActiva?.id === optionId;
                        const pilaActual = navigation.pilasPantallas[optionId] || [];
                        
                        // Establecer la opción padre como activa
                        navigation.setOpcionActiva(option);
                        
                        // Expandir la opción padre
                        navigation.setOptionExpanded(optionId, true);
                        
                        // Si la pantalla es oculta, mantener el resaltado de la última pantalla visible
                        // Si no es oculta, marcar esta pantalla como activa
                        if (screen.hidden) {
                            // Buscar la última pantalla visible en la pila actual
                            let ultimaPantallaVisible = null;
                            if (pilaActual.length > 0) {
                                // Buscar desde el final hacia atrás
                                for (let i = pilaActual.length - 1; i >= 0; i--) {
                                    const pantallaEnPila = option.screens?.find(s => s.id === pilaActual[i].id);
                                    if (pantallaEnPila && !pantallaEnPila.hidden) {
                                        ultimaPantallaVisible = pilaActual[i].id;
                                        break;
                                    }
                                }
                            }
                            
                            // Si no hay pantalla visible en la pila, buscar la primera pantalla visible de la opción
                            if (!ultimaPantallaVisible) {
                                ultimaPantallaVisible = option.screens?.find(s => !s.hidden)?.id;
                            }
                            
                            // Mantener el resaltado de la última pantalla visible (o la primera si no hay ninguna)
                            if (ultimaPantallaVisible) {
                                navigation.setActiveScreenByOption(prev => ({
                                    ...prev,
                                    [optionId]: ultimaPantallaVisible
                                }));
                            }
                        } else {
                            // Si no es oculta, marcar esta pantalla como activa normalmente
                            navigation.setActiveScreenByOption(prev => ({
                                ...prev,
                                [optionId]: screenId
                            }));
                        }
                        
                        // Si hay props personalizadas, siempre agregar a la pila (mantener historial)
                        // Si no hay props y ya estamos en esta opción, también agregar a la pila
                        // Si no hay props y no estamos en esta opción, usar navegarASubopcion (que resetea)
                        if (Object.keys(customProps).length > 0 || estaEnEstaOpcion) {
                            // Crear un ID único para esta instancia
                            const instanceId = `${optionId}-${screenId}-${Date.now()}`;
                            
                            // Crear una nueva instancia de la pantalla con props personalizadas
                            const nuevaPantalla = {
                                instanceId,
                                id: screenId,
                                component: screen.component,
                                label: screen.title,
                                icon: screen.icon,
                                props: { ...(screen.props || {}), ...customProps },
                                noPadding: screen.noPadding || false,
                            };
                            
                            // Si ya estamos en esta opción y hay pila, agregar a la pila existente
                            // Si no estamos en esta opción o no hay pila, crear nueva pila
                            if (estaEnEstaOpcion && pilaActual.length > 0) {
                                // Agregar a la pila existente (mantener historial)
                                navigation.setPilasPantallas(prev => ({
                                    ...prev,
                                    [optionId]: [...pilaActual, nuevaPantalla]
                                }));
                            } else {
                                // Si no estamos en esta opción, crear pila con pantalla inicial y esta nueva
                                const firstScreen = option.screens?.filter(s => !s.hidden)?.[0] || option.screens?.[0];
                                const nuevaPila = firstScreen && firstScreen.id !== screenId ? [
                                    {
                                        instanceId: `${optionId}-inicial`,
                                        id: firstScreen.id,
                                        component: firstScreen.component,
                                        props: firstScreen.props || {},
                                        label: firstScreen.title || firstScreen.id,
                                        icon: firstScreen.icon,
                                        noPadding: firstScreen.noPadding || false,
                                    },
                                    nuevaPantalla
                                ] : [nuevaPantalla];
                                
                                navigation.setPilasPantallas(prev => ({
                                    ...prev,
                                    [optionId]: nuevaPila
                                }));
                            }
                        } else {
                            // Si no hay props personalizadas y no estamos en esta opción, usar navegarASubopcion
                            navigation.navegarASubopcion(optionId, screenId);
                        }
                    }
                } else {
                    // De lo contrario, solo cambiar a la opción
                    navigation.cambiarOpcion(option);
                }
            }
        };

        window.addEventListener('navigateToConfig', handleNavigateToConfig);
        window.addEventListener('navigateToOption', handleNavigateToOption);

        return () => {
            window.removeEventListener('navigateToConfig', handleNavigateToConfig);
            window.removeEventListener('navigateToOption', handleNavigateToOption);
        };
    }, [navigation, options]);

    // Responsive behavior
    useEffect(() => {
        if (!enableMobileMode) return;

        const checkMobile = () => {
            const mobile = window.innerWidth < 768;
            setIsMobile(mobile);
            if (mobile) {
                setSidebarOpen(false);
                navigation.toggleMenuColapsado(false);
            }
        };

        checkMobile();
        window.addEventListener('resize', checkMobile);
        return () => window.removeEventListener('resize', checkMobile);
    }, [enableMobileMode, navigation]);

    // Handle parent option click (toggle expansion)
    const handleParentOptionClick = (option) => {
        navigation.toggleOptionExpanded(option.id);

        if (isMobile) {
            setSidebarOpen(false);
        }
    };

    // Handle sub-option click (navigate to sub-option)
    const handleSubOptionClick = (optionId, screen) => {
        navigation.navegarASubopcion(optionId, screen.id);

        navigation.addActionToHistory({
            type: 'screen_change',
            description: `Cambió a pantalla: ${screen.title}`,
            screen: screen.title
        });

        if (isMobile) {
            setSidebarOpen(false);
        }
    };

    // Handle option click (legacy - for single screen options)
    const handleOptionClick = (option) => {
        navigation.cambiarOpcion(option);

        if (isMobile) {
            setSidebarOpen(false);
        }
    };

    // Handle default user menu option click
    const handleDefaultUserMenuClick = async (option, user) => {
        if (option.id === 'logout') {
            try {
                const response = await fetch('/api/auth/logout', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({})
                });
                if (response.ok) {
                    window.location.href = '/login';
                }
            } catch (error) {
                console.error('Error cerrando sesión:', error);
                // Fallback: redirect anyway
                window.location.href = '/login';
            }
        }
    };

    // Handle screen navigation
    const handleScreenNavigation = (screenId, screenTitle) => {
        navigation.navegarAPantallaPorId(screenId);

        navigation.addActionToHistory({
            type: 'screen_change',
            description: `Cambió a pantalla: ${screenTitle}`,
            screen: screenTitle
        });
    };


    // Handle profile click
    const handleProfileClick = () => {
        if (profileOption) {
            navigation.activarPerfil(profileOption);

            if (isMobile) {
                setSidebarOpen(false);
            }
        } else if (onUserProfileClick) {
            onUserProfileClick(user);
        }
    };

    // Handle search navigation
    const handleSearchNavigation = (moduleId, screenId) => {
        navigation.navegarASubopcion(moduleId, screenId);

        navigation.addActionToHistory({
            type: 'screen_change',
            description: `Navegó a pantalla desde búsqueda: ${screenId}`,
            screen: screenId
        });
    };

    // Obtener información de la pantalla activa para determinar el padding
    const obtenerInfoPantallaActiva = () => {
        if (!navigation.opcionActiva || !navigation.pilasPantallas[navigation.opcionActiva.id]) {
            return { pantallaSinPadding: false };
        }

        const pilaActual = navigation.pilasPantallas[navigation.opcionActiva.id];
        const pantallaActiva = pilaActual[pilaActual.length - 1];

        return {
            pantallaSinPadding: pantallaActiva?.noPadding || false
        };
    };

    const { pantallaSinPadding } = obtenerInfoPantallaActiva();

    // Obtener pantalla actual para el ribbon
    const obtenerPantallaActual = () => {
        if (!navigation.opcionActiva || !navigation.pilasPantallas[navigation.opcionActiva.id]) {
            return { label: 'Inicio', icon: null };
        }

        const pilaActual = navigation.pilasPantallas[navigation.opcionActiva.id];
        const pantallaActiva = pilaActual[pilaActual.length - 1];

        return {
            label: pantallaActiva?.label || navigation.opcionActiva.label || 'Inicio',
            icon: pantallaActiva?.icon || navigation.opcionActiva.icon || null
        };
    };

    // Renderizar todas las pantallas de todas las pilas, pero solo mostrar la activa
    const renderizarPantallas = () => {
        if (!navigation.opcionActiva || !navigation.pilasPantallas[navigation.opcionActiva.id]) {
            return (
                <div className={styles.welcomeScreen}>
                    <div className={styles.welcomeContent}>
                        <h2 className={styles.welcomeTitle}>
                            Bienvenido a {company.name}
                        </h2>
                        <p className={styles.welcomeDescription}>
                            Selecciona una opción del menú para comenzar
                        </p>
                    </div>
                </div>
            );
        }

        // Obtener la pila actual
        const pilaActual = navigation.pilasPantallas[navigation.opcionActiva.id];
        const pantallaActiva = pilaActual[pilaActual.length - 1];

        // Renderizar todas las pantallas de todas las pilas
        return Object.entries(navigation.pilasPantallas).map(([seccionId, pila]) => {
            return pila.map((pantalla) => {
                const ComponentePantalla = pantalla.component;
                const esVisible = navigation.opcionActiva.id === seccionId && pantalla.instanceId === pantallaActiva.instanceId;

                if (!ComponentePantalla) return null;

                // Renderizar el componente con sus props, pero solo mostrar si es el activo
                return (
                    <div
                        key={pantalla.instanceId}
                        style={{ display: esVisible ? "block" : "none" }}
                        className={styles.screenContainer}
                    >
                        <ScreenProvider screenId={pantalla.id} screenLabel={pantalla.label}>
                            <ComponentePantalla
                                {...pantalla.props}
                                savedState={navigation.getScreenState(navigation.opcionActiva.id, pantalla.id)}
                                onSaveState={(state) => navigation.saveScreenState(navigation.opcionActiva.id, pantalla.id, state)}
                            />
                        </ScreenProvider>
                    </div>
                );
            });
        });
    };


    // Get user initials for avatar
    const getUserInitials = (name) => {
        return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
    };

    // Format timestamp for action history
    const formatTimestamp = (timestamp) => {
        return new Date(timestamp).toLocaleString();
    };

    // ScreenSearchBar component
    const ScreenSearchBar = ({ options, settingsScreens = [], settingsMainComponent = null, onNavigate }) => {
        const [searchTerm, setSearchTerm] = useState('');
        const [isOpen, setIsOpen] = useState(false);
        const [foundProducts, setFoundProducts] = useState([]);
        const [loadingProducts, setLoadingProducts] = useState(false);
        const searchRef = useRef(null);
        const searchTimeoutRef = useRef(null);
        const { hasPermission, hasAnyPermission } = usePermissions();
        const { user, scope } = useUser();
        const navigation = useNavigationContext();

        // Close dropdown when clicking outside
        useEffect(() => {
            const handleClickOutside = (event) => {
                if (searchRef.current && !searchRef.current.contains(event.target)) {
                    setIsOpen(false);
                }
            };

            document.addEventListener('mousedown', handleClickOutside);
            return () => document.removeEventListener('mousedown', handleClickOutside);
        }, []);

        // Función para obtener todas las pantallas con permisos
        const getAllScreens = useMemo(() => {
            const screens = [];
            const isOwner = scope === 'TENANT' && user?.role === 'OWNER';

            // Agregar pantallas de opciones principales
            options.forEach(option => {
                // Verificar permiso del módulo padre
                const hasModuleAccess = !option.permission ||
                    (Array.isArray(option.permission)
                        ? hasAnyPermission(option.permission)
                        : hasPermission(option.permission));

                if (!hasModuleAccess) return;

                option.screens?.forEach(screen => {
                    // Excluir pantallas que tengan excludeFromSearch del buscador
                    if (screen.excludeFromSearch) {
                        return;
                    }

                    // Verificar permiso de la pantalla
                    const hasScreenAccess = !screen.permission ||
                        (Array.isArray(screen.permission)
                            ? hasAnyPermission(screen.permission)
                            : hasPermission(screen.permission));

                    if (hasScreenAccess) {
                        screens.push({
                            id: screen.id,
                            title: screen.title,
                            description: screen.description || '',
                            icon: screen.icon,
                            moduleId: option.id,
                            moduleName: option.label
                        });
                    }
                });
            });

            // Agregar pantallas de Settings
            // Verificar si tiene al menos un permiso de configuración
            const hasAnySettingsPermission = hasPermission('SETTINGS_VIEW') ||
                hasPermission('BRANCHES_VIEW') ||
                hasPermission('CASHBOXES_VIEW') ||
                hasPermission('USERS_VIEW') ||
                hasPermission('ROLES_VIEW') ||
                hasPermission('PRICE_LISTS_VIEW') ||
                hasPermission('SETTINGS_PRINTERS_VIEW') ||
                hasPermission('SETTINGS_FOLIO_SERIES_VIEW') ||
                hasPermission('SETTINGS_ONLINE_CATALOG_VIEW') ||
                hasPermission('SETTINGS_BRANDING_VIEW') ||
                hasPermission('BILLING_MANAGE_CONFIG');

            if (hasAnySettingsPermission) {
                settingsScreens.forEach(screen => {
                    // Verificar permiso de la pantalla de Settings
                    const hasScreenAccess = !screen.permission ||
                        (Array.isArray(screen.permission)
                            ? hasAnyPermission(screen.permission)
                            : hasPermission(screen.permission));

                    // Verificar si requiere ser OWNER
                    if (screen.ownerOnly && !isOwner) {
                        return;
                    }

                    if (hasScreenAccess) {
                        screens.push({
                            id: `settings-${screen.id}`,
                            title: screen.title,
                            description: screen.description || '',
                            icon: screen.icon,
                            moduleId: 'config',
                            moduleName: 'Configuración'
                        });
                    }
                });
            }

            return screens;
        }, [options, settingsScreens, hasPermission, hasAnyPermission, user, scope]);

        // Función para normalizar texto (quitar acentos y convertir a minúsculas)
        const normalizeText = (text) => {
            return text
                .toLowerCase()
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '') // Quitar diacríticos (acentos)
                .replace(/[ñ]/g, 'n'); // Normalizar ñ
        };

        // Función de búsqueda fuzzy
        const fuzzyMatch = (text, searchTerm) => {
            const normalizedText = normalizeText(text);
            const normalizedSearch = normalizeText(searchTerm);

            // Búsqueda exacta normalizada
            if (normalizedText.includes(normalizedSearch)) {
                return true;
            }

            // Búsqueda por caracteres en orden (fuzzy)
            let textIndex = 0;
            let searchIndex = 0;

            while (textIndex < normalizedText.length && searchIndex < normalizedSearch.length) {
                if (normalizedText[textIndex] === normalizedSearch[searchIndex]) {
                    searchIndex++;
                }
                textIndex++;
            }

            // Si encontramos todos los caracteres en orden, es un match
            return searchIndex === normalizedSearch.length;
        };

        // Filtrar pantallas según búsqueda
        const filteredScreens = useMemo(() => {
            if (!searchTerm.trim()) return getAllScreens;

            return getAllScreens.filter(screen =>
                fuzzyMatch(screen.title, searchTerm) ||
                fuzzyMatch(screen.moduleName, searchTerm) ||
                (screen.description && fuzzyMatch(screen.description, searchTerm))
            );
        }, [searchTerm, getAllScreens]);

        // Agrupar por módulo
        const groupedScreens = useMemo(() => {
            const groups = {};
            filteredScreens.forEach(screen => {
                if (!groups[screen.moduleId]) {
                    groups[screen.moduleId] = {
                        moduleName: screen.moduleName,
                        screens: []
                    };
                }
                groups[screen.moduleId].screens.push(screen);
            });
            return groups;
        }, [filteredScreens]);

        // Buscar productos cuando hay término de búsqueda
        useEffect(() => {
            // Limpiar timeout anterior si existe
            if (searchTimeoutRef.current) {
                clearTimeout(searchTimeoutRef.current);
            }

            // Si no hay término de búsqueda o es muy corto, limpiar resultados
            if (!searchTerm.trim() || searchTerm.trim().length < 2) {
                setFoundProducts([]);
                setLoadingProducts(false);
                return;
            }

            // Solo buscar productos si el usuario tiene permiso para ver productos
            if (!hasPermission('PRODUCTS_VIEW')) {
                setFoundProducts([]);
                setLoadingProducts(false);
                return;
            }

            // Debounce para evitar demasiadas peticiones
            searchTimeoutRef.current = setTimeout(async () => {
                setLoadingProducts(true);
                try {
                    // Obtener más productos para filtrar con fuzzy matching en el cliente
                    const response = await fetch(`/api/products?search=${encodeURIComponent(searchTerm.trim())}&limit=20&page=1`);
                    if (response.ok) {
                        const data = await response.json();
                        const products = data.products || [];
                        
                        // Aplicar filtrado fuzzy adicional en el cliente
                        const normalizedSearch = normalizeText(searchTerm.trim());
                        const fuzzyFiltered = products.filter(product => {
                            const productName = normalizeText(product.name || '');
                            const productSku = normalizeText(product.sku || '');
                            const productBarcode = normalizeText(product.barcode || '');
                            
                            // Búsqueda exacta normalizada
                            if (productName.includes(normalizedSearch) || 
                                productSku.includes(normalizedSearch) || 
                                productBarcode.includes(normalizedSearch)) {
                                return true;
                            }
                            
                            // Búsqueda fuzzy por caracteres en orden
                            const nameMatch = fuzzyMatch(product.name || '', searchTerm.trim());
                            const skuMatch = fuzzyMatch(product.sku || '', searchTerm.trim());
                            const barcodeMatch = fuzzyMatch(product.barcode || '', searchTerm.trim());
                            
                            return nameMatch || skuMatch || barcodeMatch;
                        });
                        
                        // Limitar a 5 resultados después del filtrado
                        setFoundProducts(fuzzyFiltered.slice(0, 5));
                    } else {
                        setFoundProducts([]);
                    }
                } catch (error) {
                    console.error('Error buscando productos:', error);
                    setFoundProducts([]);
                } finally {
                    setLoadingProducts(false);
                }
            }, 500); // Debounce de 500ms

            return () => {
                if (searchTimeoutRef.current) {
                    clearTimeout(searchTimeoutRef.current);
                }
            };
        }, [searchTerm]); // Solo searchTerm como dependencia

        const handleScreenClick = (screen) => {
            // Si es una pantalla de Settings, navegar de forma especial
            if (screen.moduleId === 'config') {
                const targetScreenId = screen.id.replace('settings-', '');
                const isAlreadyInSettings = navigation.opcionActiva?.id === 'config';

                if (isAlreadyInSettings) {
                    // Si ya estamos en Settings, solo cambiar a la pantalla específica
                    const event = new CustomEvent('navigateToSettingsScreen', {
                        detail: { screenId: targetScreenId }
                    });
                    window.dispatchEvent(event);
                } else {
                    // Si no estamos en Settings, navegar primero y luego cambiar a la pantalla específica
                    const configOption = {
                        id: 'config',
                        label: 'Configuración',
                        screens: [
                            {
                                id: 'config-main',
                                title: 'Configuración',
                                component: settingsMainComponent || (() => null),
                                noPadding: true
                            }
                        ]
                    };

                    // Navegar a Settings
                    const navigateEvent = new CustomEvent('navigateToConfig', { detail: configOption });
                    window.dispatchEvent(navigateEvent);

                    // Esperar a que Settings se monte y luego cambiar a la pantalla específica
                    setTimeout(() => {
                        const screenEvent = new CustomEvent('navigateToSettingsScreen', {
                            detail: { screenId: targetScreenId }
                        });
                        window.dispatchEvent(screenEvent);
                    }, 300); // Delay más largo para asegurar que SettingsMain esté montado
                }
            } else {
                // Navegación normal
                onNavigate(screen.moduleId, screen.id);
            }

            setIsOpen(false);
            setSearchTerm('');
        };

        const handleProductClick = (product) => {
            // Navegar a ProductDetails usando el evento navigateToOption para pantallas ocultas
            const event = new CustomEvent('navigateToOption', {
                detail: {
                    optionId: 'catalog',
                    screenId: 'product-details',
                    props: { productId: product.id }
                }
            });
            window.dispatchEvent(event);
            setIsOpen(false);
            setSearchTerm('');
        };

        return (
            <div className={styles.screenSearch} ref={searchRef}>
                <div className={styles.searchInputWrapper}>
                    <Search size={18} className={styles.searchIcon} />
                    <input
                        type="text"
                        placeholder="Buscar pantalla..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        onFocus={() => setIsOpen(true)}
                        className={styles.searchInput}
                    />
                    <button
                        onClick={() => setSearchTerm('')}
                        className={`${styles.searchClearButton} ${searchTerm ? styles.visible : ''}`}
                        aria-label="Limpiar búsqueda"
                    >
                        <X size={16} />
                    </button>
                </div>

                {isOpen && (
                    <div className={styles.searchDropdown}>
                        {Object.keys(groupedScreens).length === 0 && foundProducts.length === 0 && !loadingProducts ? (
                            <div className={styles.searchEmpty}>
                                No se encontraron pantallas
                            </div>
                        ) : (
                            <>
                                {Object.entries(groupedScreens).map(([moduleId, group]) => (
                                    <div key={moduleId} className={styles.searchGroup}>
                                        <div className={styles.searchGroupHeader}>
                                            {group.moduleName}
                                        </div>
                                        {group.screens.map(screen => (
                                            <button
                                                key={screen.id}
                                                onClick={() => handleScreenClick(screen)}
                                                className={styles.searchItem}
                                            >
                                                {screen.icon && (
                                                    <span className={styles.searchItemIcon}>
                                                        {screen.icon}
                                                    </span>
                                                )}
                                                <div className={styles.searchItemContent}>
                                                    <span className={styles.searchItemTitle}>{screen.title}</span>
                                                    {screen.description && (
                                                        <span className={styles.searchItemDescription}>
                                                            {screen.description}
                                                        </span>
                                                    )}
                                                </div>
                                            </button>
                                        ))}
                                    </div>
                                ))}
                                
                                {/* Mostrar productos encontrados como última opción */}
                                {foundProducts.length > 0 && (
                                    <div className={styles.searchGroup}>
                                        <div className={styles.searchGroupHeader}>
                                            Productos
                                        </div>
                                        {foundProducts.map(product => (
                                            <button
                                                key={product.id}
                                                onClick={() => handleProductClick(product)}
                                                className={styles.searchItem}
                                            >
                                                <span className={styles.searchItemIcon}>
                                                    <Package size={18} />
                                                </span>
                                                <div className={styles.searchItemContent}>
                                                    <span className={styles.searchItemTitle}>{product.name}</span>
                                                    {product.sku && (
                                                        <span className={styles.searchItemDescription}>
                                                            SKU: {product.sku}
                                                        </span>
                                                    )}
                                                </div>
                                            </button>
                                        ))}
                                    </div>
                                )}
                                
                                {loadingProducts && (
                                    <div className={styles.searchEmpty}>
                                        Buscando productos...
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                )}
            </div>
        );
    };

    // UserDropdown component
    const UserDropdown = ({ user, options = [], onOptionClick }) => {
        const [isOpen, setIsOpen] = useState(false);
        const [showStampModal, setShowStampModal] = useState(false);
        const dropdownRef = useRef(null);
        const { theme, toggleTheme, isDark } = useTheme();

        // Obtener balance de timbres (el hook manejará errores si no es tenant válido)
        const isOwner = user?.role === 'OWNER';
        const { balance, isLoading: balanceLoading } = useStampBalance();

        // Default options if none provided
        const defaultOptions = useMemo(() => [
            { id: 'logout', label: 'Cerrar sesión', icon: <LogOut size={16} /> }
        ], []);

        // Agregar opción de tema al inicio de las opciones (se recalcula cuando cambia el tema)
        const themeOption = useMemo(() => ({
            id: 'theme',
            label: isDark ? 'Tema claro' : 'Tema oscuro',
            icon: isDark ? <Sun size={16} /> : <Moon size={16} />,
            isThemeOption: true
        }), [isDark]);

        // Opción de timbres (solo para OWNER)
        const stampBalanceOption = useMemo(() => {
            if (!isOwner) return null;

            const total = balance?.total ?? 0;
            const planStamps = balance?.fromPlan ?? 0;
            const purchasedStamps = balance?.fromPurchased ?? 0;

            return {
                id: 'stamp-balance',
                label: balanceLoading
                    ? 'Cargando timbres...'
                    : `${total.toLocaleString()} timbres disponibles`,
                subtitle: balanceLoading
                    ? ''
                    : `${planStamps.toLocaleString()} del plan + ${purchasedStamps.toLocaleString()} comprados`,
                icon: <Ticket size={16} />,
                isInfo: true, // Mantiene el estilo informativo
                disabled: false // Ahora es clickeable
            };
        }, [isOwner, balance, balanceLoading]);

        // Combinar opciones: tema, luego las demás, y timbres al final (si es OWNER)
        const allOptions = useMemo(() => {
            const baseOptions = options.length > 0 ? options : defaultOptions;
            const optionsWithTheme = [themeOption, ...baseOptions];

            // Insertar opción de timbres al final si es OWNER
            if (stampBalanceOption) {
                return [...optionsWithTheme, stampBalanceOption];
            }

            return optionsWithTheme;
        }, [options, themeOption, defaultOptions, stampBalanceOption]);

        // Close dropdown when clicking outside
        useEffect(() => {
            const handleClickOutside = (event) => {
                if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                    setIsOpen(false);
                }
            };

            document.addEventListener('mousedown', handleClickOutside);
            return () => document.removeEventListener('mousedown', handleClickOutside);
        }, []);

        const handleOptionClick = (option) => {
            // Si es la opción de tema, cambiar el tema directamente
            if (option.isThemeOption) {
                toggleTheme();
                // Cerrar el dropdown después de un pequeño delay para que el usuario vea el cambio
                setTimeout(() => {
                    setIsOpen(false);
                }, 200);
                return;
            }

            // Si es la opción de timbres, abrir el modal
            if (option.id === 'stamp-balance') {
                setShowStampModal(true);
                setIsOpen(false);
                return;
            }

            if (onOptionClick) {
                onOptionClick(option, user);
            }
            setIsOpen(false);
        };

        return (
            <div className={styles.userDropdown} ref={dropdownRef}>
                <button
                    onClick={() => setIsOpen(!isOpen)}
                    className={styles.userDropdownButton}
                >
                    <div className={styles.userAvatar}>
                        {user.avatar ? (
                            <img src={user.avatar} alt={user.name} />
                        ) : (
                            <span>{getUserInitials(user.name)}</span>
                        )}
                    </div>
                    <span className={styles.userChipName}>{user.name}</span>
                    <ChevronDown size={14} className={`${styles.userChipChevron} ${isOpen ? styles.open : ''}`} />
                </button>

                {isOpen && (
                    <div className={styles.userDropdownMenu}>
                        {allOptions.map((option) => (
                            <button
                                key={option.id}
                                onClick={() => handleOptionClick(option)}
                                className={`${styles.userDropdownItem} ${option.isInfo ? styles.userDropdownItemInfo : ''} ${option.disabled ? styles.userDropdownItemDisabled : ''}`}
                                disabled={option.disabled}
                                title={option.isInfo ? 'Ver y comprar paquetes de timbres' : undefined}
                            >
                                {option.icon}
                                <div className={styles.userDropdownItemContent}>
                                    <span className={styles.userDropdownItemLabel}>{option.label}</span>
                                    {option.subtitle && (
                                        <span className={styles.userDropdownItemSubtitle}>{option.subtitle}</span>
                                    )}
                                </div>
                            </button>
                        ))}
                    </div>
                )}

                {/* Modal de Timbres */}
                {showStampModal && (
                    <StampBalanceModal onClose={() => setShowStampModal(false)} />
                )}
            </div>
        );
    };

    return (
        <div className={styles.container}>
            {/* Sidebar */}
            <div className={`
        ${styles.sidebar} 
        ${navigation.menuColapsado && !isMobile ? styles.collapsed : ''} 
        ${isMobile ? styles.mobile : ''} 
        ${sidebarOpen ? styles.open : ''}
      `}>
                <div className={styles.sidebarContent}>
                    {/* Header with company info */}
                    <div className={`${styles.sidebarHeader} ${navigation.menuColapsado ? styles.collapsed : ''}`}>
                        <div className={`${styles.headerContent} ${navigation.menuColapsado ? styles.collapsed : ''}`}>
                            <button
                                onClick={() => navigation.toggleMenuColapsado(false)}
                                className={styles.companyLogo}
                            >
                                {company.logo ? (
                                    <img src={company.logo} alt={company.name} />
                                ) : (
                                    <Building2 size={20} />
                                )}
                            </button>
                            <div className={`${styles.companyInfo} ${navigation.menuColapsado ? styles.collapsed : ''}`}>
                                <h1 className={styles.companyName}>
                                    {company.name}
                                </h1>
                            </div>
                        </div>
                    </div>

                    {/* Navigation Options */}
                    <nav className={`${styles.navigation} ${navigation.menuColapsado ? styles.collapsed : ''}`}>
                        <div className={styles.navList}>
                            {options.map((option) => {
                                const hasSubOptions = option.screens && option.screens.length > 1;
                                const isExpanded = navigation.isOptionExpanded(option.id) || (navigation.menuColapsado && hasSubOptions);
                                const isActive = navigation.opcionActiva && navigation.opcionActiva.id === option.id;
                                // Verificar si hay una sub-opción activa usando activeScreenByOption directamente
                                // Esto asegura que las pantallas ocultas no afecten el resaltado
                                const activeSubOptionId = navigation.activeScreenByOption?.[option.id];
                                const hasActiveSubOption = hasSubOptions && isActive && activeSubOptionId && option.screens?.some(s => s.id === activeSubOptionId && !s.hidden);

                                // Si está colapsado y tiene subopciones, solo mostrar las subopciones
                                if (navigation.menuColapsado && hasSubOptions) {
                                    return (
                                        <div key={option.id}>
                                            {option.screens
                                                .filter(screen => !screen.hidden)
                                                .map((screen) => (
                                                <TooltipButton
                                                    key={screen.id}
                                                    tooltipText={screen.title}
                                                    onClick={() => handleSubOptionClick(option.id, screen)}
                                                    className={`
                                                        ${styles.subOptionButton}
                                                        ${styles.collapsed}
                                                        ${navigation.isSubOptionActive(option.id, screen.id) ? styles.activeSubOption : ''}
                                                    `}
                                                >
                                                    {screen.icon && (
                                                        <span className={styles.subOptionIcon}>
                                                            {screen.icon}
                                                        </span>
                                                    )}
                                                </TooltipButton>
                                            ))}
                                        </div>
                                    );
                                }

                                // Si está colapsado y NO tiene subopciones, mostrar normalmente
                                if (navigation.menuColapsado && !hasSubOptions) {
                                    return (
                                        <TooltipButton
                                            key={option.id}
                                            tooltipText={option.label}
                                            onClick={() => handleOptionClick(option)}
                                            className={`
                                                ${styles.navItem} 
                                                ${styles.collapsed} 
                                                ${isActive ? styles.active : ''}
                                            `}
                                        >
                                            {option.icon && (
                                                <span className={styles.navIcon}>
                                                    {option.icon}
                                                </span>
                                            )}
                                            {option.badge && (
                                                <span className={styles.navBadgeCollapsed}>
                                                    {option.badge > 9 ? '9+' : option.badge}
                                                </span>
                                            )}
                                        </TooltipButton>
                                    );
                                }

                                // Modo expandido (normal)
                                return (
                                    <div key={option.id}>
                                        {/* Botón principal de la opción */}
                                        <button
                                            onClick={() => {
                                                hasSubOptions ? handleParentOptionClick(option) : handleOptionClick(option);
                                            }}
                                            className={`
                                                ${styles.navItem} 
                                                ${isActive && !hasActiveSubOption ? styles.active : ''}
                                                ${hasActiveSubOption ? styles.parentWithActiveChild : ''}
                                            `}
                                        >
                                            {option.icon && (
                                                <span className={styles.navIcon}>
                                                    {option.icon}
                                                </span>
                                            )}
                                            <span className={styles.navLabel}>{option.label}</span>
                                            {hasSubOptions && (
                                                <ChevronDown
                                                    size={16}
                                                    className={`${styles.chevronIcon} ${isExpanded ? styles.expanded : ''}`}
                                                />
                                            )}
                                            {option.badge && (
                                                <span className={styles.navBadge}>
                                                    {option.badge}
                                                </span>
                                            )}
                                        </button>

                                        {/* Sub-opciones expandibles */}
                                        {isExpanded && hasSubOptions && (
                                            <div className={styles.subOptions}>
                                                {option.screens
                                                    .filter(screen => !screen.hidden)
                                                    .map((screen) => (
                                                    <button
                                                        key={screen.id}
                                                        onClick={() => handleSubOptionClick(option.id, screen)}
                                                        className={`
                                                            ${styles.subOptionButton}
                                                            ${navigation.isSubOptionActive(option.id, screen.id) ? styles.activeSubOption : ''}
                                                        `}
                                                    >
                                                        {screen.icon && (
                                                            <span className={styles.subOptionIcon}>
                                                                {screen.icon}
                                                            </span>
                                                        )}
                                                        {screen.title}
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </nav>

                    {/* Footer with quick actions and version */}
                    <div className={`${styles.sidebarFooter} ${navigation.menuColapsado ? styles.collapsed : ''}`}>
                        {footerOptions.slice(0, 2).map((option) => {
                            const isActive = navigation.opcionActiva && navigation.opcionActiva.id === option.id;

                            if (navigation.menuColapsado) {
                                return (
                                    <TooltipButton
                                        key={option.id}
                                        tooltipText={option.label}
                                        onClick={option.onClick}
                                        className={`
                                            ${styles.footerButton} 
                                            ${styles.collapsed} 
                                            ${isActive ? styles.active : ''}
                                        `}
                                    >
                                        {option.icon && (
                                            <span className={styles.footerIcon}>
                                                {option.icon}
                                            </span>
                                        )}
                                    </TooltipButton>
                                );
                            }

                            return (
                                <button
                                    key={option.id}
                                    onClick={option.onClick}
                                    className={`
                                        ${styles.footerButton} 
                                        ${isActive ? styles.active : ''}
                                    `}
                                >
                                    {option.icon && (
                                        <span className={styles.footerIcon}>
                                            {option.icon}
                                        </span>
                                    )}
                                    <span className={styles.footerLabel}>{option.label}</span>
                                </button>
                            );
                        })}
                        <div className={`${styles.versionInfo} ${navigation.menuColapsado ? styles.collapsed : ''}`}>
                            {!navigation.menuColapsado && `v${version}`}
                        </div>
                    </div>

                    {/* Botón flotante para expandir/contraer */}
                    {!isMobile && (
                        <button
                            onClick={() => navigation.toggleMenuColapsado(!navigation.menuColapsado)}
                            className={styles.floatingCollapseButton}
                        >
                            {navigation.menuColapsado ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
                        </button>
                    )}
                </div>
            </div>

            {/* Main Content */}
            <div className={styles.mainContent}>
                {/* Top Bar */}
                <header className={styles.topBar}>
                    <div className={styles.topBarContent}>
                        <div className={styles.topBarLeft}>
                            {/* Mobile menu button */}
                            {isMobile && (
                                <button
                                    onClick={() => setSidebarOpen(!sidebarOpen)}
                                    className={styles.mobileMenuButton}
                                >
                                    <Menu size={20} />
                                </button>
                            )}

                            {/* Screen Ribbon - Pantalla Actual */}
                            {(() => {
                                const currentScreen = obtenerPantallaActual();
                                return (
                                    <div className={styles.screenRibbon}>
                                        {currentScreen.icon && (
                                            <span className={styles.screenRibbonIcon}>
                                                {currentScreen.icon}
                                            </span>
                                        )}
                                        <span className={styles.screenRibbonLabel}>
                                            {currentScreen.label}
                                        </span>
                                    </div>
                                );
                            })()}
                        </div>

                        <div className={styles.topBarCenter}>
                            {/* Screen Search Bar */}
                            <ScreenSearchBar
                                options={options}
                                settingsScreens={settingsScreens}
                                settingsMainComponent={settingsMainComponent}
                                onNavigate={handleSearchNavigation}
                            />
                        </div>

                        <div className={styles.topBarRight}>
                            {/* Branch Selector Chip */}
                            <BranchSelector isChip={true} />

                            {/* User Dropdown */}
                            <UserDropdown
                                user={user}
                                options={userMenuOptions}
                                onOptionClick={onUserMenuOptionClick || handleDefaultUserMenuClick}
                            />
                        </div>
                    </div>
                </header>

                {/* Content Area */}
                <main className={styles.contentArea}>
                    <div className={`${styles.contentWrapper} ${pantallaSinPadding ? styles.contentWrapperNoPadding : ''}`}>
                        {renderizarPantallas()}
                    </div>
                </main>
            </div>

            {/* Mobile Sidebar Overlay */}
            {isMobile && sidebarOpen && (
                <div
                    className={styles.mobileOverlay}
                    onClick={() => setSidebarOpen(false)}
                />
            )}

        </div>
    );
};

const MenuLayout = (props) => {
    // Preparar la configuración inicial para el NavigationProvider
    const initialConfig = {
        defaultOption: props.initialConfig?.defaultOption,
        initialSidebarCollapsed: props.initialSidebarCollapsed || false,
        options: props.options || [],
        profileOption: props.profileOption || null,
    };

    return (
        <NavigationProvider initialConfig={initialConfig}>
            <MenuLayoutContent {...props} />
        </NavigationProvider>
    );
};

export default MenuLayout;