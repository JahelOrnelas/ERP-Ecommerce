import { NextRequest, NextResponse } from 'next/server'
import { AuthScope } from '@prisma/client'
import { createLoginCode, createLoginLink } from '@/lib/auth/otp'
import { sendLoginCodeEmail, sendLoginLinkEmail } from '@/lib/email/sendLoginCode'
import { logEmailError } from '@/lib/errors/error-logger'
import { sendErrorNotificationEmail } from '@/lib/errors/error-notifier'
import { extractBrowserInfo, getClientIP } from '@/lib/auth/request-helpers'

export async function POST(req: NextRequest) {
  const { email, method = 'code' } = await req.json()

  // Normalizar email - CRÍTICO para seguridad y consistencia
  const normalizedEmail = email.trim().toLowerCase()

  // Determinar si se usa código o link
  if (method === 'link') {
    // Crear token de link mágico - usar email normalizado
    const { created, token } = await createLoginLink({
      email: normalizedEmail,
      scope: 'PLATFORM',
      tenantId: undefined,
    })

    // Enviar link por email - usar email original para el envío (el usuario lo escribió así)
    const emailResult = await sendLoginLinkEmail(email, token)

    if (!emailResult.success) {
      // Crear error para logging
      const error = emailResult.error || new Error('Error desconocido al enviar email')

      // Registrar error de envío de email
      const errorLogId = await logEmailError({
        email,
        error,
        tenantId: null, // No hay tenant en login
        request: req,
        context: {
          method: 'link',
          tokenCreated: created,
          emailResult: {
            messageId: emailResult.messageId,
            response: emailResult.response,
            rejected: emailResult.rejected,
            details: emailResult.details
          }
        }
      })

      // Enviar notificación por email al soporte (solo si el email afectado NO es el de soporte)
      // Esto evita loops y problemas cuando el email de destino es el mismo que el de notificación
      const supportEmail = 'soporte@eurekasigma.com'
      if (email.toLowerCase() !== supportEmail.toLowerCase()) {
        try {
          const browserInfo = extractBrowserInfo(req.headers.get('user-agent'))
          await sendErrorNotificationEmail({
            errorType: 'EMAIL',
            severity: 'CRITICAL',
            message: `Error al enviar link de verificación por email: ${error.message}`,
            stack: error.stack,
            userEmail: email,
            tenantId: null,
            browserInfo,
            ip: getClientIP(req),
            url: req.url,
            method: req.method,
            metadata: {
              errorLogId,
              method: 'link',
              tokenCreated: created,
              emailResult: emailResult.details
            },
            timestamp: new Date()
          })
        } catch (notificationError) {
          // Si falla el envío de notificación, loguear pero no fallar la respuesta
          console.error('[RequestCode] Error al enviar notificación al soporte:', notificationError)
        }
      } else {
        console.warn('[RequestCode] No se envía notificación porque el email afectado es el de soporte (evitar loop)')
      }

      // Devolver error al frontend
      return NextResponse.json(
        {
          ok: false,
          error: 'No se pudo enviar el correo de verificación. Por favor, inténtalo de nuevo o contacta al soporte.',
          errorDetails: emailResult.details?.type || 'UNKNOWN_ERROR'
        },
        { status: 500 }
      )
    }

    return NextResponse.json({ ok: true, method: 'link' })
  }

  // Método por defecto: código
  // Siempre crear código temporal (incluso si email no existe) - usar email normalizado
  const { created, code } = await createLoginCode({
    email: normalizedEmail,
    scope: 'PLATFORM', // Siempre PLATFORM para detección automática
    tenantId: undefined,
  })

  // Enviar siempre código por email - usar email original para el envío (el usuario lo escribió así)
  const emailResult = await sendLoginCodeEmail(email, code)

  if (!emailResult.success) {
    // Crear error para logging
    const error = emailResult.error || new Error('Error desconocido al enviar email')

    // Registrar error de envío de email
    const errorLogId = await logEmailError({
      email,
      error,
      tenantId: null, // No hay tenant en login
      request: req,
      context: {
        method: 'code',
        codeCreated: created,
        emailResult: {
          messageId: emailResult.messageId,
          response: emailResult.response,
          rejected: emailResult.rejected,
          details: emailResult.details
        }
      }
    })

    // Enviar notificación por email al soporte (solo si el email afectado NO es el de soporte)
    // Esto evita loops y problemas cuando el email de destino es el mismo que el de notificación
    const supportEmail = 'soporte@eurekasigma.com'
    if (email.toLowerCase() !== supportEmail.toLowerCase()) {
      try {
        const browserInfo = extractBrowserInfo(req.headers.get('user-agent'))
        await sendErrorNotificationEmail({
          errorType: 'EMAIL',
          severity: 'CRITICAL',
          message: `Error al enviar código de verificación por email: ${error.message}`,
          stack: error.stack,
          userEmail: email,
          tenantId: null,
          browserInfo,
          ip: getClientIP(req),
          url: req.url,
          method: req.method,
          metadata: {
            errorLogId,
            method: 'code',
            codeCreated: created,
            emailResult: emailResult.details
          },
          timestamp: new Date()
        })
      } catch (notificationError) {
        // Si falla el envío de notificación, loguear pero no fallar la respuesta
        console.error('[RequestCode] Error al enviar notificación al soporte:', notificationError)
      }
    } else {
      console.warn('[RequestCode] No se envía notificación porque el email afectado es el de soporte (evitar loop)')
    }

    // Devolver error al frontend
    return NextResponse.json(
      {
        ok: false,
        error: 'No se pudo enviar el correo de verificación. Por favor, inténtalo de nuevo o contacta al soporte.',
        errorDetails: emailResult.details?.type || 'UNKNOWN_ERROR'
      },
      { status: 500 }
    )
  }

  return NextResponse.json({ ok: true, method: 'code' })
}


