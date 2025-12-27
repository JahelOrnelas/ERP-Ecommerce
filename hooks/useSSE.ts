/**
 * useSSE - Hook para manejar conexiones Server-Sent Events
 * Proporciona conexión en tiempo real con el servidor para recibir actualizaciones
 */

import { useEffect, useRef, useCallback, useState } from 'react';

export interface SSEMessage {
  type: string;
  data: any;
}

export interface UseSSEOptions {
  /**
   * URL del endpoint SSE
   */
  url: string;
  
  /**
   * Callback cuando se recibe un mensaje
   */
  onMessage?: (message: SSEMessage) => void;
  
  /**
   * Callback cuando se conecta exitosamente
   */
  onConnect?: () => void;
  
  /**
   * Callback cuando se desconecta
   */
  onDisconnect?: () => void;
  
  /**
   * Callback cuando hay un error
   */
  onError?: (error: Error) => void;
  
  /**
   * Si debe conectarse automáticamente al montar
   */
  autoConnect?: boolean;
  
  /**
   * Intentar reconectar automáticamente si se pierde la conexión
   */
  autoReconnect?: boolean;
  
  /**
   * Tiempo de espera antes de intentar reconectar (ms)
   */
  reconnectDelay?: number;
  
  /**
   * Máximo número de intentos de reconexión (0 = infinito)
   */
  maxReconnectAttempts?: number;
}

export interface UseSSEReturn {
  /**
   * Estado de la conexión
   */
  isConnected: boolean;
  
  /**
   * Si está intentando conectar
   */
  isConnecting: boolean;
  
  /**
   * Error de conexión si existe
   */
  error: Error | null;
  
  /**
   * Número de intentos de reconexión realizados
   */
  reconnectAttempts: number;
  
  /**
   * Conectar manualmente
   */
  connect: () => void;
  
  /**
   * Desconectar manualmente
   */
  disconnect: () => void;
  
  /**
   * Último mensaje recibido
   */
  lastMessage: SSEMessage | null;
}

export const useSSE = (options: UseSSEOptions): UseSSEReturn => {
  const {
    url,
    onMessage,
    onConnect,
    onDisconnect,
    onError,
    autoConnect = true,
    autoReconnect = true,
    reconnectDelay = 3000,
    maxReconnectAttempts = 10,
  } = options;

  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [reconnectAttempts, setReconnectAttempts] = useState(0);
  const [lastMessage, setLastMessage] = useState<SSEMessage | null>(null);

  const eventSourceRef = useRef<EventSource | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const mountedRef = useRef(true);
  const manualDisconnectRef = useRef(false);
  const connectRef = useRef<(() => void) | null>(null);

  /**
   * Limpiar timeout de reconexión
   */
  const clearReconnectTimeout = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }
  }, []);

  /**
   * Desconectar del SSE
   */
  const disconnect = useCallback(() => {
    manualDisconnectRef.current = true;
    clearReconnectTimeout();
    
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
    
    setIsConnected(false);
    setIsConnecting(false);
    setReconnectAttempts(0);
    
    if (mountedRef.current && onDisconnect) {
      onDisconnect();
    }
  }, [clearReconnectTimeout, onDisconnect]);

  /**
   * Intentar reconectar
   */
  const attemptReconnect = useCallback(() => {
    if (!autoReconnect || manualDisconnectRef.current) return;
    
    if (maxReconnectAttempts > 0 && reconnectAttempts >= maxReconnectAttempts) {
      const maxError = new Error(`Máximo de intentos de reconexión alcanzado (${maxReconnectAttempts})`);
      setError(maxError);
      if (onError) onError(maxError);
      return;
    }

    clearReconnectTimeout();
    
    const delay = reconnectDelay * Math.min(reconnectAttempts + 1, 5); // Exponential backoff limitado
    
    reconnectTimeoutRef.current = setTimeout(() => {
      if (mountedRef.current && !manualDisconnectRef.current && connectRef.current) {
        setReconnectAttempts(prev => prev + 1);
        connectRef.current();
      }
    }, delay);
  }, [autoReconnect, maxReconnectAttempts, reconnectAttempts, reconnectDelay, clearReconnectTimeout, onError]);

  /**
   * Conectar al SSE
   */
  const connect = useCallback(() => {
    // Si ya está conectado o conectando, no hacer nada
    if (eventSourceRef.current || isConnecting) {
      return;
    }

    manualDisconnectRef.current = false;
    setIsConnecting(true);
    setError(null);

    try {
      const eventSource = new EventSource(url);
      eventSourceRef.current = eventSource;

      // Evento: Conexión exitosa
      eventSource.addEventListener('connected', (event) => {
        if (mountedRef.current) {
          setIsConnected(true);
          setIsConnecting(false);
          setReconnectAttempts(0);
          setError(null);
          
          if (onConnect) onConnect();
        }
      });

      // Evento: Mensaje genérico (open handler)
      eventSource.onopen = () => {
        // Conexión abierta
      };

      // Evento: Mensaje recibido
      eventSource.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          const message: SSEMessage = {
            type: event.type || 'message',
            data,
          };
          
          if (mountedRef.current) {
            setLastMessage(message);
            if (onMessage) onMessage(message);
          }
        } catch (err) {
          console.error('[SSE] Error parseando mensaje:', err);
        }
      };

      // Evento: Error
      eventSource.onerror = (event) => {
        // Verificar el estado del EventSource primero
        const isClosed = eventSource.readyState === EventSource.CLOSED;
        const isConnecting = eventSource.readyState === EventSource.CONNECTING;
        const wasManualDisconnect = manualDisconnectRef.current;
        
        // No loguear errores esperados:
        // 1. Si fue desconexión manual
        // 2. Si el estado es CLOSED (desconexión normal por timeout, etc.)
        // 3. Si está en CONNECTING y se cierra (intento de conexión fallido que se va a reintentar)
        const isExpectedError = wasManualDisconnect || isClosed || (isConnecting && !isClosed);
        const shouldLog = !isExpectedError;
        
        if (shouldLog) {
          // Solo loguear errores reales (no esperados)
          console.error('[SSE] Error en conexión:', event);
        }
        
        const connectionError = new Error('Error en conexión SSE');
        
        if (mountedRef.current) {
          setIsConnected(false);
          setIsConnecting(false);
          
          // Solo establecer error si no es un error esperado
          if (!isExpectedError) {
            setError(connectionError);
          } else {
            setError(null);
          }
          
          // Solo llamar onError si es un error real y hay callback
          if (onError && shouldLog) {
            onError(connectionError);
          }
        }

        // Cerrar y limpiar la conexión actual
        if (eventSource.readyState !== EventSource.CLOSED) {
          eventSource.close();
        }
        eventSourceRef.current = null;

        // Intentar reconectar solo si:
        // 1. El componente sigue montado
        // 2. No fue desconexión manual
        // 3. Es un error real (no esperado) o es un cierre normal que puede reconectarse
        if (mountedRef.current && !manualDisconnectRef.current) {
          // Si es un error esperado (cerrado normal), intentar reconectar silenciosamente
          // Si es un error real, también intentar reconectar
          attemptReconnect();
        }
      };

      // Eventos personalizados: todos los tipos de eventos que enviamos
      const eventTypes = [
        'product:updated',
        'product:stock-changed',
        'product:price-changed',
        'product:created',
        'product:deleted',
        'cashbox:opened',
        'cashbox:closed',
        'cashbox:movement-added',
        'cashbox:session-updated',
        'sale:created',
      ];

      eventTypes.forEach(eventType => {
        eventSource.addEventListener(eventType, (event: any) => {
          try {
            const data = JSON.parse(event.data);
            const message: SSEMessage = {
              type: eventType,
              data,
            };
            
            if (mountedRef.current) {
              setLastMessage(message);
              if (onMessage) onMessage(message);
            }
          } catch (err) {
            console.error(`[SSE] Error parseando evento ${eventType}:`, err);
          }
        });
      });

    } catch (err) {
      console.error('[SSE] Error creando EventSource:', err);
      const createError = err instanceof Error ? err : new Error('Error creando conexión SSE');
      
      if (mountedRef.current) {
        setIsConnecting(false);
        setError(createError);
        
        if (onError) onError(createError);
        
        // Intentar reconectar
        if (!manualDisconnectRef.current) {
          attemptReconnect();
        }
      }
    }
  }, [url, onMessage, onConnect, onError, isConnecting, attemptReconnect]);

  // Guardar referencia de connect para usar en attemptReconnect
  useEffect(() => {
    connectRef.current = connect;
  }, [connect]);

  /**
   * Auto-conectar al montar si está habilitado
   */
  useEffect(() => {
    if (autoConnect) {
      connect();
    }

    return () => {
      mountedRef.current = false;
      disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Solo ejecutar al montar/desmontar - no incluir connect/disconnect para evitar ciclos

  return {
    isConnected,
    isConnecting,
    error,
    reconnectAttempts,
    connect,
    disconnect,
    lastMessage,
  };
};

