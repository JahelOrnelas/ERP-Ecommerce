'use client'

import { ReactNode } from 'react'
import { SSEProvider } from '../contexts/SSEContext'
import { BaseProviders } from './providers-base'

interface ProvidersWithSSEProps {
  children: ReactNode
}

/**
 * ProvidersWithSSE - Providers con SSE incluido
 * Usado para rutas que necesitan SSE (POS)
 */
export function ProvidersWithSSE({ children }: ProvidersWithSSEProps) {
  return (
    <BaseProviders>
      <SSEProvider>
        {children}
      </SSEProvider>
    </BaseProviders>
  )
}

// Mantener exportación legacy para compatibilidad durante la migración
export function Providers({ children }: ProvidersWithSSEProps) {
  return <ProvidersWithSSE>{children}</ProvidersWithSSE>
}
