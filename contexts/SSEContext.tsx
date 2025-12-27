'use client';

import React, { createContext, useContext, useRef, useCallback, useEffect } from 'react';
import { useSSE, SSEMessage } from '../hooks/useSSE';
import { useUser } from './UserContext';

interface SSEContextValue {
  isConnected: boolean;
  error: Error | null;
  subscribe: (eventType: string, callback: (data: any) => void) => () => void;
}

const SSEContext = createContext<SSEContextValue | null>(null);

/**
 * Provider que mantiene una única conexión SSE compartida
 * Solo se conecta cuando hay un usuario autenticado
 */
export const SSEProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const subscribersRef = useRef<Map<string, Set<(data: any) => void>>>(new Map());
  const { user, isLoading: userLoading } = useUser();
  const connectRef = useRef<(() => void) | null>(null);
  const disconnectRef = useRef<(() => void) | null>(null);
  const lastUserRef = useRef<typeof user | null>(null);
  const connectionStateRef = useRef<'connected' | 'disconnected' | null>(null);
  
  const handleMessage = useCallback((message: SSEMessage) => {
    const callbacks = subscribersRef.current.get(message.type);
    if (callbacks) {
      callbacks.forEach(callback => callback(message.data));
    }
  }, []);

  const { isConnected, error, connect, disconnect } = useSSE({
    url: '/api/sse/pos-events',
    onMessage: handleMessage,
    onError: (err) => {
      // Solo mostrar errores reales si hay sesión
      // Los errores esperados (desconexiones temporales) ya están filtrados en useSSE
      // Si este callback se llama, significa que es un error real, no esperado
      if (user) {
        // Solo loguear si hay usuario (evitar ruido cuando no hay sesión)
        // Los errores esperados ya no llegan aquí gracias al filtro en useSSE
        console.error('[SSE Context] Error real en conexión:', err);
      }
    },
    autoConnect: false, // No conectar automáticamente
    autoReconnect: user !== null, // Solo reconectar si hay usuario autenticado
  });

  // Guardar referencias de connect y disconnect
  useEffect(() => {
    connectRef.current = connect;
    disconnectRef.current = disconnect;
  }, [connect, disconnect]);

  // Conectar/desconectar basado en la autenticación
  useEffect(() => {
    // Solo actuar cuando el estado de usuario realmente cambia
    if (userLoading) return;
    
    const userChanged = user !== lastUserRef.current;
    const shouldBeConnected = !!user;
    const isCurrentlyConnected = connectionStateRef.current === 'connected';
    
    // Solo conectar/desconectar si el estado cambió
    if (userChanged || (shouldBeConnected !== isCurrentlyConnected)) {
      if (shouldBeConnected && !isCurrentlyConnected && connectRef.current) {
        connectionStateRef.current = 'connected';
        connectRef.current();
      } else if (!shouldBeConnected && isCurrentlyConnected && disconnectRef.current) {
        connectionStateRef.current = 'disconnected';
        disconnectRef.current();
      }
      
      lastUserRef.current = user;
    }
  }, [user, userLoading]); // Solo dependemos de user y userLoading, no de las funciones

  const subscribe = useCallback((eventType: string, callback: (data: any) => void) => {
    if (!subscribersRef.current.has(eventType)) {
      subscribersRef.current.set(eventType, new Set());
    }
    subscribersRef.current.get(eventType)!.add(callback);

    // Retornar función de desuscripción
    return () => {
      const callbacks = subscribersRef.current.get(eventType);
      if (callbacks) {
        callbacks.delete(callback);
      }
    };
  }, []);

  // Actualizar el estado de conexión cuando cambia isConnected
  useEffect(() => {
    if (isConnected) {
      connectionStateRef.current = 'connected';
    } else {
      connectionStateRef.current = 'disconnected';
    }
  }, [isConnected]);

  return (
    <SSEContext.Provider value={{ isConnected, error, subscribe }}>
      {children}
    </SSEContext.Provider>
  );
};

export const useSSEContext = () => {
  const context = useContext(SSEContext);
  if (!context) {
    throw new Error('useSSEContext must be used within SSEProvider');
  }
  return context;
};

