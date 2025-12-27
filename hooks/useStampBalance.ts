import { useState, useEffect, useCallback } from 'react'

export function useStampBalance() {
  const [balance, setBalance] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)

  const fetchBalance = useCallback(async () => {
    try {
      setIsLoading(true)
      setError(null)

      const response = await fetch('/api/billing/stamps/balance')

      if (!response.ok) {
        throw new Error('Error al obtener el balance de timbres')
      }

      const data = await response.json()
      setBalance(data)
    } catch (err) {
      console.error('Error fetching stamp balance:', err)
      setError(err.message || 'Error desconocido')
      setBalance(null)
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchBalance()
  }, [fetchBalance])

  // Escuchar eventos de actualización del balance
  useEffect(() => {
    const handleRefresh = () => {
      fetchBalance()
    }

    window.addEventListener('stampBalanceRefresh', handleRefresh)
    return () => {
      window.removeEventListener('stampBalanceRefresh', handleRefresh)
    }
  }, [fetchBalance])

  // Intentar suscribirse al contexto si está disponible
  useEffect(() => {
    let unsubscribe: (() => void) | null = null

    const setupContext = async () => {
      try {
        const contextModule = await import('@/contexts/StampBalanceContext')
        if (contextModule.useStampBalanceContext) {
          // Solo funcionará si estamos dentro del provider
          try {
            const context = contextModule.useStampBalanceContext()
            unsubscribe = context.subscribe(fetchBalance)
          } catch {
            // No estamos dentro del provider, usar solo eventos
          }
        }
      } catch {
        // Contexto no disponible, usar solo eventos
      }
    }

    setupContext()

    return () => {
      if (unsubscribe) {
        unsubscribe()
      }
    }
  }, [fetchBalance])

  return {
    balance,
    isLoading,
    error,
    refresh: fetchBalance
  }
}
