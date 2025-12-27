import nodemailer from 'nodemailer'

interface EmailSendResult {
  success: boolean
  messageId?: string
  response?: string
  rejected?: string[]
  error?: Error
  details?: any
}

export async function sendLoginCodeEmail(to: string, code: string): Promise<EmailSendResult> {
  const host = process.env.SMTP_HOST
  const port = Number(process.env.SMTP_PORT || 587)
  const user = process.env.SMTP_USER
  const pass = process.env.SMTP_PASS
  // Si usamos Gmail, el FROM_EMAIL debe ser el mismo que SMTP_USER para evitar bloqueos
  // Si se especifica FROM_EMAIL explícitamente, usarlo; si no, usar SMTP_USER como fallback
  const from = process.env.FROM_EMAIL || user || 'no-reply@eureka.com'
  const baseUrl = process.env.NEXTAUTH_URL || 'http://localhost:3000'

  if (!host || !user || !pass) {
    console.log(`[DEV] Código de acceso para ${to}: ${code}`)
    return { success: true, messageId: 'dev-mode' }
  }

  // Validar formato de email antes de intentar enviar
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  if (!emailRegex.test(to)) {
    const error = new Error(`Dirección de email inválida: ${to}`)
    return {
      success: false,
      error,
      details: { invalidEmail: to }
    }
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
    // Timeout de 30 segundos
    connectionTimeout: 30000,
    greetingTimeout: 30000,
    socketTimeout: 30000,
    // Verificar conexión antes de enviar
    logger: false,
    debug: false,
  })

  // Verificar conexión SMTP antes de enviar
  try {
    await transporter.verify()
  } catch (verifyError) {
    const error = verifyError instanceof Error
      ? verifyError
      : new Error(`Error de conexión SMTP: ${String(verifyError)}`)

    console.error('[Email] Error verificando conexión SMTP:', {
      email: to,
      host,
      port,
      error: error.message,
      stack: error.stack
    })

    return {
      success: false,
      error,
      details: {
        type: 'SMTP_CONNECTION_ERROR',
        host,
        port,
        smtpUser: user
      }
    }
  }

  // URL pública del logo (mejor que base64 para compatibilidad con clientes de correo)
  const logoUrl = `${baseUrl}/eklogo.jpg`

  const htmlTemplate = `
    <!DOCTYPE html>
    <html lang="es">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Código de Acceso - Eureka POS</title>
    </head>
    <body style="margin: 0; padding: 0; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f5f5f5;">
      <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
        
        <!-- Header -->
        <div style="background: linear-gradient(135deg, #38bdf8 0%, #0284c7 100%); padding: 30px; text-align: center;">
          <img src="${logoUrl}" alt="Eureka POS" style="max-height: 60px; max-width: 200px; display: block; margin: 0 auto;">
          <p style="color: #ffffff; margin: 10px 0 0 0; font-size: 16px; opacity: 0.9;">Sistema de Gestión Empresarial</p>
        </div>

        <!-- Content -->
        <div style="padding: 40px 30px;">
          <h2 style="color: #333333; margin: 0 0 20px 0; font-size: 24px; font-weight: 600;">Código de Verificación</h2>
          
          <p style="color: #666666; font-size: 16px; line-height: 1.6; margin: 0 0 30px 0;">
            Hola, hemos recibido una solicitud para acceder a tu cuenta. Utiliza el siguiente código para completar la verificación:
          </p>

          <!-- Code Box -->
          <div style="background-color: #f8f9fa; border: 2px dashed #0ea5e9; border-radius: 8px; padding: 25px; text-align: center; margin: 30px 0;">
            <p style="color: #666666; margin: 0 0 10px 0; font-size: 14px; text-transform: uppercase; letter-spacing: 1px;">Tu código de acceso</p>
            <div style="font-size: 32px; font-weight: 700; color: #0ea5e9; letter-spacing: 8px; font-family: 'Courier New', monospace;">${code}</div>
          </div>

          <p style="color: #999999; font-size: 14px; line-height: 1.5; margin: 30px 0 0 0;">
            <strong>Importante:</strong> Este código expira en 10 minutos por seguridad. Si no solicitaste este código, puedes ignorar este mensaje.
          </p>
        </div>

        <!-- Footer -->
        <div style="background-color: #f8f9fa; padding: 20px 30px; border-top: 1px solid #e9ecef;">
          <p style="color: #999999; font-size: 12px; margin: 0; text-align: center;">
            © 2024 Eureka POS. Todos los derechos reservados.<br>
            Este es un mensaje automático, por favor no respondas a este correo.
          </p>
        </div>
      </div>
    </body>
    </html>
  `

  try {
    const info = await transporter.sendMail({
      from: {
        name: 'Eureka POS',
        address: from
      },
      to,
      subject: '🔐 Tu código de acceso - Eureka POS',
      text: `Tu código de acceso es: ${code}\n\nEste código expira en 10 minutos.`,
      html: htmlTemplate,
      headers: {
        'Reply-To': from,
        'X-Mailer': 'Eureka POS System'
      }
    })

    // Validar respuesta del servidor SMTP
    const messageId = info.messageId
    const response = info.response
    const rejected = info.rejected || []

    // Si hay destinatarios rechazados, considerar como error
    if (rejected.length > 0) {
      const error = new Error(`El servidor SMTP rechazó el correo para: ${rejected.join(', ')}`)
      console.error('[Email] Correo rechazado por SMTP:', {
        email: to,
        rejected,
        messageId,
        response
      })

      return {
        success: false,
        error,
        messageId,
        response,
        rejected,
        details: {
          type: 'SMTP_REJECTED',
          rejectedAddresses: rejected
        }
      }
    }

    // Validar que tenemos messageId (indica que el correo fue aceptado)
    if (!messageId) {
      const error = new Error('El servidor SMTP no devolvió un messageId válido')
      console.error('[Email] Respuesta SMTP sin messageId:', {
        email: to,
        response,
        info
      })

      return {
        success: false,
        error,
        response,
        details: {
          type: 'INVALID_RESPONSE',
          smtpResponse: response
        }
      }
    }

    // Éxito - loguear información
    console.log('[Email] Correo enviado exitosamente:', {
      email: to,
      messageId,
      response: response?.substring(0, 100) // Primeros 100 caracteres
    })

    return {
      success: true,
      messageId,
      response,
      rejected,
      details: {
        type: 'SUCCESS',
        accepted: info.accepted || [to]
      }
    }

  } catch (sendError) {
    const error = sendError instanceof Error
      ? sendError
      : new Error(`Error desconocido al enviar correo: ${String(sendError)}`)

    console.error('[Email] Error al enviar correo:', {
      email: to,
      error: error.message,
      stack: error.stack,
      code: error.name
    })

    return {
      success: false,
      error,
      details: {
        type: 'SEND_ERROR',
        errorCode: error.name,
        errorMessage: error.message
      }
    }
  } finally {
    // Cerrar conexión
    transporter.close()
  }
}

export async function sendLoginLinkEmail(to: string, token: string): Promise<EmailSendResult> {
  const host = process.env.SMTP_HOST
  const port = Number(process.env.SMTP_PORT || 587)
  const user = process.env.SMTP_USER
  const pass = process.env.SMTP_PASS
  // Si usamos Gmail, el FROM_EMAIL debe ser el mismo que SMTP_USER para evitar bloqueos
  const from = process.env.FROM_EMAIL || user || 'no-reply@eureka.com'
  const baseUrl = process.env.NEXTAUTH_URL || 'http://localhost:3000'

  // Construir el link de verificación - apuntar directamente al endpoint de API
  // para que el redirect funcione correctamente con las cookies
  const verificationLink = `${baseUrl}/api/auth/verify-link?token=${token}&email=${encodeURIComponent(to)}`

  if (!host || !user || !pass) {
    console.log(`[DEV] Link de acceso para ${to}:`)
    console.log(verificationLink)
    return { success: true, messageId: 'dev-mode' }
  }

  // Validar formato de email antes de intentar enviar
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  if (!emailRegex.test(to)) {
    const error = new Error(`Dirección de email inválida: ${to}`)
    return {
      success: false,
      error,
      details: { invalidEmail: to }
    }
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
    // Timeout de 30 segundos
    connectionTimeout: 30000,
    greetingTimeout: 30000,
    socketTimeout: 30000,
    // Verificar conexión antes de enviar
    logger: false,
    debug: false,
  })

  // Verificar conexión SMTP antes de enviar
  try {
    await transporter.verify()
  } catch (verifyError) {
    const error = verifyError instanceof Error
      ? verifyError
      : new Error(`Error de conexión SMTP: ${String(verifyError)}`)

    console.error('[Email] Error verificando conexión SMTP:', {
      email: to,
      host,
      port,
      error: error.message,
      stack: error.stack
    })

    return {
      success: false,
      error,
      details: {
        type: 'SMTP_CONNECTION_ERROR',
        host,
        port,
        smtpUser: user
      }
    }
  }

  // URL pública del logo (mejor que base64 para compatibilidad con clientes de correo)
  const logoUrl = `${baseUrl}/eklogo.jpg`

  const htmlTemplate = `
    <!DOCTYPE html>
    <html lang="es">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Link de Acceso - Eureka POS</title>
    </head>
    <body style="margin: 0; padding: 0; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f5f5f5;">
      <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
        
        <!-- Header -->
        <div style="background: linear-gradient(135deg, #38bdf8 0%, #0284c7 100%); padding: 30px; text-align: center;">
          <img src="${logoUrl}" alt="Eureka POS" style="max-height: 60px; max-width: 200px; display: block; margin: 0 auto;">
          <p style="color: #ffffff; margin: 10px 0 0 0; font-size: 16px; opacity: 0.9;">Sistema de Gestión Empresarial</p>
        </div>

        <!-- Content -->
        <div style="padding: 40px 30px;">
          <h2 style="color: #333333; margin: 0 0 20px 0; font-size: 24px; font-weight: 600;">Acceso Directo a tu Cuenta</h2>
          
          <p style="color: #666666; font-size: 16px; line-height: 1.6; margin: 0 0 30px 0;">
            Hola, hemos recibido una solicitud para acceder a tu cuenta. Haz clic en el botón de abajo para iniciar sesión automáticamente:
          </p>

          <!-- Button -->
          <div style="text-align: center; margin: 30px 0;">
            <a href="${verificationLink}" style="display: inline-block; background: linear-gradient(135deg, #38bdf8 0%, #0284c7 100%); color: #ffffff; text-decoration: none; padding: 16px 40px; border-radius: 8px; font-size: 16px; font-weight: 600; box-shadow: 0 4px 12px rgba(14, 165, 233, 0.4);">
              Iniciar Sesión
            </a>
          </div>

          <p style="color: #999999; font-size: 14px; line-height: 1.5; margin: 30px 0 0 0;">
            <strong>Importante:</strong> Este link expira en 15 minutos por seguridad. Si no solicitaste este acceso, puedes ignorar este mensaje.
          </p>

          <p style="color: #999999; font-size: 12px; line-height: 1.5; margin: 20px 0 0 0; padding: 15px; background-color: #f8f9fa; border-radius: 6px;">
            Si el botón no funciona, copia y pega este link en tu navegador:<br>
            <a href="${verificationLink}" style="color: #0ea5e9; word-break: break-all;">${verificationLink}</a>
          </p>
        </div>

        <!-- Footer -->
        <div style="background-color: #f8f9fa; padding: 20px 30px; border-top: 1px solid #e9ecef;">
          <p style="color: #999999; font-size: 12px; margin: 0; text-align: center;">
            © 2024 Eureka POS. Todos los derechos reservados.<br>
            Este es un mensaje automático, por favor no respondas a este correo.
          </p>
        </div>
      </div>
    </body>
    </html>
  `

  try {
    const info = await transporter.sendMail({
      from: {
        name: 'Eureka POS',
        address: from
      },
      to,
      subject: '🔗 Tu link de acceso - Eureka POS',
      text: `Haz clic en el siguiente link para acceder a tu cuenta:\n\n${verificationLink}\n\nEste link expira en 15 minutos.`,
      html: htmlTemplate,
      headers: {
        'Reply-To': from,
        'X-Mailer': 'Eureka POS System'
      }
    })

    // Validar respuesta del servidor SMTP
    const messageId = info.messageId
    const response = info.response
    const rejected = info.rejected || []

    // Si hay destinatarios rechazados, considerar como error
    if (rejected.length > 0) {
      const error = new Error(`El servidor SMTP rechazó el correo para: ${rejected.join(', ')}`)
      console.error('[Email] Correo rechazado por SMTP:', {
        email: to,
        rejected,
        messageId,
        response
      })

      return {
        success: false,
        error,
        messageId,
        response,
        rejected,
        details: {
          type: 'SMTP_REJECTED',
          rejectedAddresses: rejected
        }
      }
    }

    // Validar que tenemos messageId (indica que el correo fue aceptado)
    if (!messageId) {
      const error = new Error('El servidor SMTP no devolvió un messageId válido')
      console.error('[Email] Respuesta SMTP sin messageId:', {
        email: to,
        response,
        info
      })

      return {
        success: false,
        error,
        response,
        details: {
          type: 'INVALID_RESPONSE',
          smtpResponse: response
        }
      }
    }

    // Éxito - loguear información
    console.log('[Email] Correo enviado exitosamente:', {
      email: to,
      messageId,
      response: response?.substring(0, 100) // Primeros 100 caracteres
    })

    return {
      success: true,
      messageId,
      response,
      rejected,
      details: {
        type: 'SUCCESS',
        accepted: info.accepted || [to]
      }
    }

  } catch (sendError) {
    const error = sendError instanceof Error
      ? sendError
      : new Error(`Error desconocido al enviar correo: ${String(sendError)}`)

    console.error('[Email] Error al enviar correo:', {
      email: to,
      error: error.message,
      stack: error.stack,
      code: error.name
    })

    return {
      success: false,
      error,
      details: {
        type: 'SEND_ERROR',
        errorCode: error.name,
        errorMessage: error.message
      }
    }
  } finally {
    // Cerrar conexión
    transporter.close()
  }
}


