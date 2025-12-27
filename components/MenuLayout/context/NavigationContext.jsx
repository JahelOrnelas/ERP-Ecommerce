'use client';

import React, { createContext, useContext, useState, useEffect, useMemo, useRef } from 'react';

// Contexto principal del MenuLayout (equivalente a MenuLateralContext)
const NavigationContext = createContext();

// Contexto para información de pantalla actual (equivalente a ScreenContext)
const ScreenContext = createContext();

// Límite de pantallas en la pila
const MAX_STACK_SIZE = 15;

export const NavigationProvider = ({ children, initialConfig }) => {
    // Función para obtener el estado del menú desde localStorage
    const getMenuStateFromStorage = () => {
        try {
            const stored = localStorage.getItem('menuLayout_collapsed');
            return stored !== null ? JSON.parse(stored) : (initialConfig?.initialSidebarCollapsed || false);
        } catch (error) {
            console.warn('Error al leer el estado del menú desde localStorage:', error);
            return initialConfig?.initialSidebarCollapsed || false;
        }
    };

    // Función para guardar el estado del menú en localStorage
    const saveMenuStateToStorage = (collapsed) => {
        try {
            localStorage.setItem('menuLayout_collapsed', JSON.stringify(collapsed));
        } catch (error) {
            console.warn('Error al guardar el estado del menú en localStorage:', error);
        }
    };

    // Estado para controlar si el menú está colapsado - inicializado desde localStorage
    const [menuColapsado, setMenuColapsado] = useState(getMenuStateFromStorage);

    // Función personalizada para cambiar el estado del menú y persistirlo
    const toggleMenuColapsado = (collapsed) => {
        setMenuColapsado(collapsed);
        saveMenuStateToStorage(collapsed);
    };

    // Estado para la opción activa del menú
    const [opcionActiva, setOpcionActiva] = useState(null);

    // Estado para almacenar las pilas de pantallas por cada opción
    const [pilasPantallas, setPilasPantallas] = useState({});

    // Estado para controlar qué opciones están expandidas
    const [expandedOptions, setExpandedOptions] = useState({});

    // Estado para rastrear qué sub-opción está activa en cada opción principal
    const [activeScreenByOption, setActiveScreenByOption] = useState({});

    // Estado para el historial de acciones
    const [actionHistory, setActionHistory] = useState([]);
    const [actionHistoryViewed, setActionHistoryViewed] = useState(false);

    // Ref para almacenar los estados de pantalla
    const screenStatesRef = useRef({});

    // Inicializar la navegación al montar el componente
    useEffect(() => {
        const options = initialConfig?.options || [];
        const profileOption = initialConfig?.profileOption || null;
        const initialRoute = initialConfig?.defaultOption || "";

        if (options.length === 0) return;

        // Solo inicializar si no hay opción activa (evitar reinicialización)
        if (opcionActiva) return;

        // Buscar la opción inicial por ID o tomar la primera
        const opcionInicial = options.find((opt) => opt.id === initialRoute) || options[0];

        if (opcionInicial) {
            // Inicializar la pila para la opción inicial
            setOpcionActiva(opcionInicial);

            // Expandir la primera opción si tiene sub-opciones
            if (opcionInicial.screens && opcionInicial.screens.length > 1) {
                setOptionExpanded(opcionInicial.id, true);
                setActiveScreenByOption(prev => ({
                    ...prev,
                    [opcionInicial.id]: opcionInicial.screens[0].id
                }));
            }

            // Crear pilas iniciales para todas las opciones
            const pilasIniciales = {};
            options.forEach((opt) => {
                const firstScreen = opt.screens?.[0];
                if (firstScreen) {
                    pilasIniciales[opt.id] = [
                        {
                            instanceId: `${opt.id}-inicial`,
                            id: firstScreen.id,
                            component: firstScreen.component,
                            props: firstScreen.props || {},
                            label: firstScreen.title || firstScreen.id,
                            icon: firstScreen.icon,
                            noPadding: firstScreen.noPadding || false,
                        },
                    ];
                }
            });

            // Si hay un componente de perfil, inicializar su pila también
            if (profileOption && profileOption.screens?.[0]) {
                const perfilId = "profile";
                const firstScreen = profileOption.screens[0];
                pilasIniciales[perfilId] = [
                    {
                        instanceId: `${perfilId}-inicial`,
                        id: firstScreen.id,
                        component: firstScreen.component,
                        props: firstScreen.props || {},
                        label: firstScreen.title || firstScreen.id,
                        icon: firstScreen.icon,
                        noPadding: firstScreen.noPadding || false,
                    },
                ];
            }

            setPilasPantallas(pilasIniciales);
        }
    }, [initialConfig, opcionActiva]);

    // Función para cambiar la opción activa
    const cambiarOpcion = (opcion) => {
        setOpcionActiva(opcion);

        // Limpiar las sub-opciones activas de otras opciones
        setActiveScreenByOption(prev => {
            const newState = { ...prev };
            // Limpiar todas las sub-opciones activas excepto la nueva opción
            Object.keys(newState).forEach(optionId => {
                if (optionId !== opcion.id) {
                    delete newState[optionId];
                }
            });
            return newState;
        });

        // Solo expandir la nueva opción si tiene sub-opciones, sin colapsar las anteriores
        if (opcion.screens && opcion.screens.length > 1) {
            setOptionExpanded(opcion.id, true);
        }
    };

    // Función para activar el perfil
    const activarPerfil = (profileOption) => {
        if (!profileOption || !profileOption.screens?.[0]) return;

        // Crear una opción virtual para el perfil
        const opcionPerfil = {
            id: "profile",
            label: profileOption.label || "Perfil",
            screens: profileOption.screens,
        };

        setOpcionActiva(opcionPerfil);
    };

    // Función para navegar a una pantalla específica en la pila
    const navegarAPantalla = (indice) => {
        if (!opcionActiva) return;

        // Obtener la pila actual
        const pilaActual = [...pilasPantallas[opcionActiva.id]];

        // Si el índice es válido y hay pantallas posteriores para eliminar
        if (indice >= 0 && indice < pilaActual.length - 1) {
            // Eliminar todas las pantallas posteriores al índice seleccionado
            const nuevaPila = pilaActual.slice(0, indice + 1);

            // Actualizar la pila de pantallas
            setPilasPantallas({
                ...pilasPantallas,
                [opcionActiva.id]: nuevaPila,
            });

            // Actualizar el resaltado del sidebar con la última pantalla visible en la nueva pila
            const pantallaObjetivo = nuevaPila[indice];
            if (pantallaObjetivo) {
                const pantallaEnOpcion = opcionActiva.screens?.find(s => s.id === pantallaObjetivo.id);
                // Si la pantalla objetivo es oculta, buscar la última pantalla visible en la pila
                if (pantallaEnOpcion?.hidden) {
                    let ultimaPantallaVisible = null;
                    // Buscar desde el índice hacia atrás
                    for (let i = indice; i >= 0; i--) {
                        const pantallaEnPila = opcionActiva.screens?.find(s => s.id === nuevaPila[i].id);
                        if (pantallaEnPila && !pantallaEnPila.hidden) {
                            ultimaPantallaVisible = nuevaPila[i].id;
                            break;
                        }
                    }
                    // Si no hay pantalla visible en la pila, buscar la primera pantalla visible de la opción
                    if (!ultimaPantallaVisible) {
                        ultimaPantallaVisible = opcionActiva.screens?.find(s => !s.hidden)?.id;
                    }
                    if (ultimaPantallaVisible) {
                        setActiveScreenByOption(prev => ({
                            ...prev,
                            [opcionActiva.id]: ultimaPantallaVisible
                        }));
                    }
                } else {
                    // Si no es oculta, marcar normalmente
                    setActiveScreenByOption(prev => ({
                        ...prev,
                        [opcionActiva.id]: pantallaObjetivo.id
                    }));
                }
            }
        }
    };

    // Función para buscar una pantalla por su ID en las screens de la opción activa
    const buscarPantallaPorId = (pantallaId) => {
        if (!opcionActiva || !opcionActiva.screens) return null;

        return opcionActiva.screens.find((screen) => screen.id === pantallaId);
    };

    // Función para navegar a una pantalla por su ID (usado por las tabs)
    const navegarAPantallaPorId = (pantallaId, customProps = {}) => {
        if (!opcionActiva) return;

        // Verificar si el ID corresponde a la pantalla principal de la opción
        const firstScreen = opcionActiva.screens?.[0];
        if (pantallaId === firstScreen?.id) {
            // Si es la pantalla principal, resetear la pila a solo la pantalla inicial
            setPilasPantallas({
                ...pilasPantallas,
                [opcionActiva.id]: [
                    {
                        instanceId: `${opcionActiva.id}-inicial`,
                        id: firstScreen.id,
                        component: firstScreen.component,
                        props: firstScreen.props || {},
                        label: firstScreen.title || firstScreen.id,
                        icon: firstScreen.icon,
                        noPadding: firstScreen.noPadding || false,
                    },
                ],
            });
            return;
        }

        // Buscar la pantalla en las screens de la opción activa
        const subpantalla = buscarPantallaPorId(pantallaId);

        if (!subpantalla) {
            console.error(`No se encontró ninguna pantalla con ID "${pantallaId}" en la opción activa`);
            return;
        }

        // Crear un ID único para esta instancia
        const instanceId = `${opcionActiva.id}-${pantallaId}-${Date.now()}`;

        // Crear una nueva instancia de la pantalla
        const nuevaPantalla = {
            instanceId,
            id: pantallaId,
            component: subpantalla.component,
            props: { ...(subpantalla.props || {}), ...customProps },
            label: subpantalla.title || subpantalla.id,
            icon: subpantalla.icon,
            noPadding: subpantalla.noPadding || false,
        };

        // Obtener la pila actual
        const pilaActual = [...pilasPantallas[opcionActiva.id]];

        // Verificar si ya existe una pantalla con este ID en la pila
        const indiceExistente = pilaActual.findIndex((p) => p.id === pantallaId);

        if (indiceExistente >= 0) {
            // Si ya existe, navegar a esa posición en la pila
            navegarAPantalla(indiceExistente);
            return;
        }

        // Limitar la pila a MAX_STACK_SIZE
        if (pilaActual.length >= MAX_STACK_SIZE) {
            // Elimina la segunda pantalla (índice 1) para mantener la inicial
            pilaActual.splice(1, 1);
        }

        // Si no existe, añadir la nueva pantalla a la pila
        setPilasPantallas({
            ...pilasPantallas,
            [opcionActiva.id]: [...pilaActual, nuevaPantalla],
        });
    };

    // Obtener la pila actual para el breadcrumb
    const obtenerPilaActual = () => {
        if (!opcionActiva || !pilasPantallas[opcionActiva.id]) {
            return [];
        }
        return pilasPantallas[opcionActiva.id];
    };

    // Verificar si una tab está activa
    const esTabActiva = (tabId) => {
        if (!opcionActiva || !pilasPantallas[opcionActiva.id]) return false;

        const pilaActual = pilasPantallas[opcionActiva.id];
        const pantallaActiva = pilaActual[pilaActual.length - 1];

        return pantallaActiva.id === tabId;
    };

    // Función para obtener las props de la pantalla actual
    const getCurrentScreenProps = () => {
        if (!opcionActiva || !pilasPantallas[opcionActiva.id]) return {};

        const pilaActual = pilasPantallas[opcionActiva.id];
        const pantallaActiva = pilaActual[pilaActual.length - 1];

        return pantallaActiva?.props || {};
    };

    // Función para obtener la pantalla actual
    const getCurrentScreen = () => {
        if (!opcionActiva || !pilasPantallas[opcionActiva.id]) return null;

        const pilaActual = pilasPantallas[opcionActiva.id];
        const pantallaActiva = pilaActual[pilaActual.length - 1];

        return pantallaActiva?.id || null;
    };

    // Funciones para manejo de estado de pantalla
    const saveScreenState = (optionId, screenId, state) => {
        if (!screenStatesRef.current[optionId]) {
            screenStatesRef.current[optionId] = {};
        }
        screenStatesRef.current[optionId][screenId] = state;
    };

    const getScreenState = (optionId, screenId) => {
        return screenStatesRef.current[optionId]?.[screenId] || null;
    };

    // Funciones para manejo de expansión de opciones
    const toggleOptionExpanded = (optionId) => {
        setExpandedOptions(prev => ({
            ...prev,
            [optionId]: !prev[optionId]
        }));
    };

    const setOptionExpanded = (optionId, expanded) => {
        setExpandedOptions(prev => ({
            ...prev,
            [optionId]: expanded
        }));
    };

    // Función para navegar a sub-opciones
    const navegarASubopcion = (optionId, screenId) => {
        const option = (initialConfig?.options || []).find(opt => opt.id === optionId);
        if (!option) return;

        // Establecer la opción padre como activa
        setOpcionActiva(option);

        // Expandir la opción padre
        setOptionExpanded(optionId, true);

        // Marcar la sub-opción como activa
        setActiveScreenByOption(prev => ({
            ...prev,
            [optionId]: screenId
        }));

        // Buscar la pantalla en la opción encontrada
        const subpantalla = option.screens?.find(screen => screen.id === screenId);
        if (!subpantalla) {
            console.error(`No se encontró ninguna pantalla con ID "${screenId}" en la opción "${optionId}"`);
            return;
        }

        // Crear un ID único para esta instancia
        const instanceId = `${optionId}-${screenId}-${Date.now()}`;

        // Crear una nueva instancia de la pantalla
        const nuevaPantalla = {
            instanceId,
            id: screenId,
            component: subpantalla.component,
            label: subpantalla.title,
            icon: subpantalla.icon,
            props: subpantalla.props || {},
            noPadding: subpantalla.noPadding || false,
        };

        // Resetear la pila de la opción a solo esta pantalla (como si fuera la primera)
        setPilasPantallas(prev => ({
            ...prev,
            [optionId]: [nuevaPantalla]
        }));
    };

    // Función para verificar si una opción está expandida
    const isOptionExpanded = (optionId) => {
        return expandedOptions[optionId] || false;
    };

    // Función para verificar si una sub-opción está activa
    const isSubOptionActive = (optionId, screenId) => {
        // Solo considerar activa si la opción padre está activa Y la sub-opción coincide
        return opcionActiva && opcionActiva.id === optionId && activeScreenByOption[optionId] === screenId;
    };

    // Funciones para historial de acciones
    const addActionToHistory = (action) => {
        const actionWithTimestamp = {
            ...action,
            timestamp: Date.now(),
            id: `action_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
        };

        setActionHistory(prev => [actionWithTimestamp, ...prev].slice(0, 50));
        setActionHistoryViewed(false);
    };

    const clearActionBadge = () => {
        setActionHistoryViewed(true);
    };

    // Valor del contexto para el provider
    const contextValue = useMemo(
        () => ({
            // Estados principales
            opcionActiva,
            setOpcionActiva,
            pilasPantallas,
            setPilasPantallas,
            menuColapsado,
            setMenuColapsado,
            toggleMenuColapsado, // Agregar la nueva función al contexto

            // Funciones de navegación
            cambiarOpcion,
            activarPerfil,
            navegarAPantalla,
            navegarAPantallaPorId,
            navegarASubopcion,

            // Funciones de expansión
            expandedOptions,
            activeScreenByOption,
            setActiveScreenByOption,
            toggleOptionExpanded,
            setOptionExpanded,
            isOptionExpanded,
            isSubOptionActive,

            // Utilidades
            obtenerPilaActual,
            esTabActiva,
            getCurrentScreenProps,
            getCurrentScreen,

            // Manejo de estado
            saveScreenState,
            getScreenState,

            // Historial de acciones
            actionHistory,
            actionHistoryViewed,
            addActionToHistory,
            clearActionBadge,

            // Configuración
            options: initialConfig?.options || [],
            profileOption: initialConfig?.profileOption || null,
        }),
        [
            opcionActiva,
            pilasPantallas,
            menuColapsado,
            expandedOptions,
            activeScreenByOption,
            actionHistory,
            actionHistoryViewed,
            initialConfig
        ]
    );

    return (
        <NavigationContext.Provider value={contextValue}>
            {children}
        </NavigationContext.Provider>
    );
};

export const useNavigationContext = () => {
    const context = useContext(NavigationContext);
    if (!context) {
        throw new Error('useNavigationContext must be used within a NavigationProvider');
    }
    return context;
};

export const useScreenContext = () => {
    const context = useContext(ScreenContext);
    return context;
};

// Provider para el contexto de pantalla
export const ScreenProvider = ({ children, screenId, screenLabel }) => {
    const value = useMemo(() => ({
        screenId,
        screenLabel
    }), [screenId, screenLabel]);

    return (
        <ScreenContext.Provider value={value}>
            {children}
        </ScreenContext.Provider>
    );
};

export default NavigationContext;