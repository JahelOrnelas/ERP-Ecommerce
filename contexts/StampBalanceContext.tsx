'use client'

import React, { createContext, useContext, useCallback, useState } from 'react'

interface StampBalanceContextType {
  refreshBalance: () => void
  subscribe: (callback: () => void) => () => void
}

const StampBalanceContext = createContext<StampBalanceContextType | null>(null)

export function StampBalanceProvider({ children }: { children: React.ReactNode }) {
  const [subscribers, setSubscribers] = useState<Set<() => void>>(new Set())

  const refreshBalance = useCallback(() => {
    // Notificar a todos los suscriptores
    subscribers.forEach(callback => {
      try {
        callback()
      } catch (error) {
        console.error('Error calling stamp balance subscriber:', error)
      }
    })
  }, [subscribers])

  const subscribe = useCallback((callback: () => void) => {
    setSubscribers(prev => new Set([...prev, callback]))

    // Retornar función de desuscripción
    return () => {
      setSubscribers(prev => {
        const next = new Set(prev)
        next.delete(callback)
        return next
      })
    }
  }, [])

  return (
    <StampBalanceContext.Provider value={{ refreshBalance, subscribe }}>
      {children}
    </StampBalanceContext.Provider>
  )
}

export function useStampBalanceContext() {
  const context = useContext(StampBalanceContext)
  if (!context) {
    throw new Error('useStampBalanceContext must be used within StampBalanceProvider')
  }
  return context
}
