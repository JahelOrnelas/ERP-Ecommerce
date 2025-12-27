'use client'

import { ReactNode } from 'react'
import ThemeProvider from '../components/ThemeProvider/ThemeProvider'
import { UserProvider } from '../contexts/UserContext'
import { ToastProvider } from '../contexts/ToastContext'
import { StampBalanceProvider } from '../contexts/StampBalanceContext'

interface BaseProvidersProps {
  children: ReactNode
}

/**
 * BaseProviders - Providers base sin SSE
 * Usado para rutas que no necesitan SSE (login, administración, tenant-disabled)
 */
export function BaseProviders({ children }: BaseProvidersProps) {
  return (
    <ToastProvider>
      <UserProvider>
        <StampBalanceProvider>
          <ThemeProvider>
            {children}
          </ThemeProvider>
        </StampBalanceProvider>
      </UserProvider>
    </ToastProvider>
  )
}

