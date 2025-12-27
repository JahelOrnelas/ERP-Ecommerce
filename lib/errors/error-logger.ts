import { NextRequest } from 'next/server'
import { prisma } from '@/lib/prisma'
import { ErrorSeverity } from '@prisma/client'
import { getClientIP, extractBrowserInfo } from '@/lib/auth/request-helpers'

export interface ErrorLogParams {
  errorType: string
  severity: ErrorSeverity
  message: string
  stack?: string
  userEmail?: string
  tenantId?: string | null
  request?: NextRequest
  metadata?: Record<string, any>
}

export interface EmailErrorParams {
  email: string
  error: Error | unknown
  tenantId?: string | null
  request?: NextRequest
  context?: Record<string, any>
}

/**
 * Registra un error genérico en la base de datos
 */
export async function logError(params: ErrorLogParams): Promise<string> {
  try {
    const browserInfo = params.request
      ? extractBrowserInfo(params.request.headers.get('user-agent'))
      : null

    const ip = params.request ? getClientIP(params.request) : null
    const url = params.request ? params.request.url : null
    const method = params.request ? params.request.method : null
    const userAgent = params.request
      ? params.request.headers.get('user-agent')
      : null

    const metadata = {
      ...params.metadata,
      ...(browserInfo && {
        browserInfo: {
          browser: browserInfo.browser,
          browserVersion: browserInfo.browserVersion,
          os: browserInfo.os,
          osVersion: browserInfo.osVersion,
          device: browserInfo.device
        }
      })
    }

    const errorLog = await prisma.errorLog.create({
      data: {
        tenantId: params.tenantId || null,
        errorType: params.errorType,
        severity: params.severity,
        message: params.message,
        stack: params.stack || null,
        userEmail: params.userEmail || null,
        userAgent: userAgent || null,
        ip: ip || null,
        url: url || null,
        method: method || null,
        metadata: Object.keys(metadata).length > 0 ? metadata : null
      }
    })

    return errorLog.id
  } catch (error) {
    // Si falla el registro, al menos loguear en consola
    console.error('[ErrorLogger] Failed to log error:', error)
    console.error('[ErrorLogger] Original error:', params)
    return 'failed-to-log'
  }
}

/**
 * Registra específicamente errores relacionados con envío de emails
 */
export async function logEmailError(
  params: EmailErrorParams
): Promise<string> {
  const error = params.error instanceof Error ? params.error : new Error(String(params.error))
  
  const errorMessage = error.message || 'Error desconocido al enviar email'
  const stack = error.stack || undefined

  // Determinar la razón principal del error
  let mainReason = errorMessage
  const errorLower = errorMessage.toLowerCase()

  if (errorLower.includes('econnrefused') || errorLower.includes('connection')) {
    mainReason = 'Error de conexión con el servidor SMTP'
  } else if (errorLower.includes('auth') || errorLower.includes('authentication')) {
    mainReason = 'Error de autenticación con el servidor SMTP'
  } else if (errorLower.includes('timeout')) {
    mainReason = 'Timeout al intentar enviar el email'
  } else if (errorLower.includes('invalid') || errorLower.includes('invalid email')) {
    mainReason = 'Dirección de email inválida'
  } else if (errorLower.includes('rejected') || errorLower.includes('bounce')) {
    mainReason = 'Email rechazado por el servidor de destino'
  } else if (errorLower.includes('quota') || errorLower.includes('limit')) {
    mainReason = 'Límite de envío de emails alcanzado'
  }

  return logError({
    errorType: 'EMAIL',
    severity: 'CRITICAL', // Errores de email son siempre críticos
    message: `Error al enviar email de verificación: ${mainReason}`,
    stack: stack,
    userEmail: params.email,
    tenantId: params.tenantId,
    request: params.request,
    metadata: {
      emailAttempted: params.email,
      mainReason,
      originalMessage: errorMessage,
      ...params.context
    }
  })
}

