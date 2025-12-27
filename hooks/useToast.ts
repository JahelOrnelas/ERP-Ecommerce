import { useState, useCallback } from 'react'

export interface Toast {
  id: number
  message: string
  title?: string
  type: 'success' | 'error' | 'warning' | 'info'
}

export function useToast() {
  const [toasts, setToasts] = useState<Toast[]>([])

  const showToast = useCallback((
    message: string,
    type: 'success' | 'error' | 'warning' | 'info' = 'success',
    title?: string
  ) => {
    const id = Date.now() + Math.random()
    setToasts((prev) => [...prev, { id, message, type, title }])
    
    // Auto-dismiss after 4 seconds
    setTimeout(() => {
      setToasts((prev) => prev.filter((toast) => toast.id !== id))
    }, 4000)
  }, [])

  const dismissToast = useCallback((toastId: number) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== toastId))
  }, [])

  const showSuccess = useCallback((message: string, title?: string) => {
    showToast(message, 'success', title)
  }, [showToast])

  const showError = useCallback((message: string, title?: string) => {
    showToast(message, 'error', title)
  }, [showToast])

  const showWarning = useCallback((message: string, title?: string) => {
    showToast(message, 'warning', title)
  }, [showToast])

  const showInfo = useCallback((message: string, title?: string) => {
    showToast(message, 'info', title)
  }, [showToast])

  return {
    toasts,
    showToast,
    dismissToast,
    showSuccess,
    showError,
    showWarning,
    showInfo,
  }
}

