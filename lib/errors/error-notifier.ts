import nodemailer from 'nodemailer'
import { ErrorSeverity } from '@prisma/client'

interface ErrorNotificationData {
  errorType: string
  severity: ErrorSeverity
  message: string
  stack?: string
  userEmail?: string
  tenantId?: string | null
  browserInfo?: {
    browser: string
    browserVersion?: string
    os: string
    osVersion?: string
    device?: string
  }
  ip?: string
  url?: string
  method?: string
  metadata?: Record<string, any>
  timestamp: Date
}

/**
 * Envía una notificación por email al equipo de soporte cuando ocurre un error crítico
 * Solo se envía para errores CRITICAL o cuando no hay tenantId (errores de login)
 */
export async function sendErrorNotificationEmail(
  data: ErrorNotificationData
): Promise<void> {
  // Solo enviar para errores críticos o errores sin tenant (login)
  if (data.severity !== 'CRITICAL' && data.tenantId) {
    return
  }

  const host = process.env.SMTP_HOST
  const port = Number(process.env.SMTP_PORT || 587)
  const user = process.env.SMTP_USER
  const pass = process.env.SMTP_PASS
  // Si usamos Gmail, el FROM_EMAIL debe ser el mismo que SMTP_USER para evitar bloqueos
  const from = process.env.FROM_EMAIL || user || 'no-reply@eureka.com'
  const supportEmail = 'soporte@eurekasigma.com'

  // Si no hay configuración SMTP, solo loguear
  if (!host || !user || !pass) {
    console.error('[ErrorNotifier] SMTP no configurado. Error que se habría notificado:', data)
    return
  }

  try {
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    })

    const timestamp = new Intl.DateTimeFormat('es-MX', {
      dateStyle: 'full',
      timeStyle: 'long',
      timeZone: 'America/Mexico_City'
    }).format(data.timestamp)

    const browserInfoText = data.browserInfo
      ? `
        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #e9ecef;"><strong>Navegador:</strong></td>
          <td style="padding: 8px; border-bottom: 1px solid #e9ecef;">${data.browserInfo.browser}${data.browserInfo.browserVersion ? ` ${data.browserInfo.browserVersion}` : ''}</td>
        </tr>
        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #e9ecef;"><strong>Sistema Operativo:</strong></td>
          <td style="padding: 8px; border-bottom: 1px solid #e9ecef;">${data.browserInfo.os}${data.browserInfo.osVersion ? ` ${data.browserInfo.osVersion}` : ''}</td>
        </tr>
        ${data.browserInfo.device ? `
        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #e9ecef;"><strong>Dispositivo:</strong></td>
          <td style="padding: 8px; border-bottom: 1px solid #e9ecef;">${data.browserInfo.device}</td>
        </tr>
        ` : ''}
      `
      : ''

    const metadataText = data.metadata
      ? Object.entries(data.metadata)
        .map(([key, value]) => {
          const valueStr = typeof value === 'object' ? JSON.stringify(value, null, 2) : String(value)
          return `
              <tr>
                <td style="padding: 8px; border-bottom: 1px solid #e9ecef;"><strong>${key}:</strong></td>
                <td style="padding: 8px; border-bottom: 1px solid #e9ecef; word-break: break-word;">${valueStr}</td>
              </tr>
            `
        })
        .join('')
      : ''

    const htmlTemplate = `
      <!DOCTYPE html>
      <html lang="es">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Error Crítico - Eureka POS</title>
      </head>
      <body style="margin: 0; padding: 0; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f5f5f5;">
        <div style="max-width: 800px; margin: 0 auto; background-color: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
          
          <!-- Header -->
          <div style="background: linear-gradient(135deg, #dc2626 0%, #991b1b 100%); padding: 30px; text-align: center;">
            <h1 style="color: #ffffff; margin: 0; font-size: 24px; font-weight: 600;">⚠️ Error Crítico Detectado</h1>
            <p style="color: #ffffff; margin: 10px 0 0 0; font-size: 14px; opacity: 0.9;">Sistema de Monitoreo Eureka POS</p>
          </div>

          <!-- Content -->
          <div style="padding: 40px 30px;">
            <h2 style="color: #dc2626; margin: 0 0 20px 0; font-size: 20px; font-weight: 600;">Detalles del Error</h2>
            
            <table style="width: 100%; border-collapse: collapse; margin-bottom: 30px;">
              <tr>
                <td style="padding: 8px; border-bottom: 1px solid #e9ecef;"><strong>Tipo de Error:</strong></td>
                <td style="padding: 8px; border-bottom: 1px solid #e9ecef;">${data.errorType}</td>
              </tr>
              <tr>
                <td style="padding: 8px; border-bottom: 1px solid #e9ecef;"><strong>Severidad:</strong></td>
                <td style="padding: 8px; border-bottom: 1px solid #e9ecef;"><span style="color: #dc2626; font-weight: 600;">${data.severity}</span></td>
              </tr>
              <tr>
                <td style="padding: 8px; border-bottom: 1px solid #e9ecef;"><strong>Mensaje:</strong></td>
                <td style="padding: 8px; border-bottom: 1px solid #e9ecef; word-break: break-word;">${data.message}</td>
              </tr>
              <tr>
                <td style="padding: 8px; border-bottom: 1px solid #e9ecef;"><strong>Fecha y Hora:</strong></td>
                <td style="padding: 8px; border-bottom: 1px solid #e9ecef;">${timestamp}</td>
              </tr>
              ${data.userEmail ? `
              <tr>
                <td style="padding: 8px; border-bottom: 1px solid #e9ecef;"><strong>Email del Usuario:</strong></td>
                <td style="padding: 8px; border-bottom: 1px solid #e9ecef;">${data.userEmail}</td>
              </tr>
              ` : ''}
              ${data.tenantId ? `
              <tr>
                <td style="padding: 8px; border-bottom: 1px solid #e9ecef;"><strong>Tenant ID:</strong></td>
                <td style="padding: 8px; border-bottom: 1px solid #e9ecef;">${data.tenantId}</td>
              </tr>
              ` : `
              <tr>
                <td style="padding: 8px; border-bottom: 1px solid #e9ecef;"><strong>Contexto:</strong></td>
                <td style="padding: 8px; border-bottom: 1px solid #e9ecef; color: #dc2626; font-weight: 600;">Error durante login (sin tenant)</td>
              </tr>
              `}
              ${data.ip ? `
              <tr>
                <td style="padding: 8px; border-bottom: 1px solid #e9ecef;"><strong>IP:</strong></td>
                <td style="padding: 8px; border-bottom: 1px solid #e9ecef;">${data.ip}</td>
              </tr>
              ` : ''}
              ${data.url ? `
              <tr>
                <td style="padding: 8px; border-bottom: 1px solid #e9ecef;"><strong>URL:</strong></td>
                <td style="padding: 8px; border-bottom: 1px solid #e9ecef; word-break: break-all;">${data.url}</td>
              </tr>
              ` : ''}
              ${data.method ? `
              <tr>
                <td style="padding: 8px; border-bottom: 1px solid #e9ecef;"><strong>Método HTTP:</strong></td>
                <td style="padding: 8px; border-bottom: 1px solid #e9ecef;">${data.method}</td>
              </tr>
              ` : ''}
              ${browserInfoText}
              ${metadataText}
            </table>

            ${data.stack ? `
            <h3 style="color: #333333; margin: 30px 0 10px 0; font-size: 16px; font-weight: 600;">Stack Trace:</h3>
            <div style="background-color: #f8f9fa; border: 1px solid #e9ecef; border-radius: 4px; padding: 15px; font-family: 'Courier New', monospace; font-size: 12px; overflow-x: auto; white-space: pre-wrap; word-break: break-word;">
${data.stack}
            </div>
            ` : ''}
          </div>

          <!-- Footer -->
          <div style="background-color: #f8f9fa; padding: 20px 30px; border-top: 1px solid #e9ecef;">
            <p style="color: #999999; font-size: 12px; margin: 0; text-align: center;">
              Este es un mensaje automático del sistema de monitoreo de errores de Eureka POS.<br>
              Por favor, revisa este error y toma las acciones necesarias.
            </p>
          </div>
        </div>
      </body>
      </html>
    `

    const textTemplate = `
ERROR CRÍTICO DETECTADO - Eureka POS

Tipo: ${data.errorType}
Severidad: ${data.severity}
Mensaje: ${data.message}
Fecha y Hora: ${timestamp}
${data.userEmail ? `Email del Usuario: ${data.userEmail}\n` : ''}
${data.tenantId ? `Tenant ID: ${data.tenantId}\n` : 'Contexto: Error durante login (sin tenant)\n'}
${data.ip ? `IP: ${data.ip}\n` : ''}
${data.url ? `URL: ${data.url}\n` : ''}
${data.method ? `Método: ${data.method}\n` : ''}
${data.browserInfo ? `Navegador: ${data.browserInfo.browser} ${data.browserInfo.browserVersion || ''}\nSistema Operativo: ${data.browserInfo.os} ${data.browserInfo.osVersion || ''}\n` : ''}

${data.stack ? `Stack Trace:\n${data.stack}\n` : ''}
    `.trim()

    await transporter.sendMail({
      from: {
        name: 'Eureka POS - Sistema de Errores',
        address: from
      },
      to: supportEmail,
      subject: `🚨 Error Crítico: ${data.errorType} - ${data.message.substring(0, 50)}${data.message.length > 50 ? '...' : ''}`,
      text: textTemplate,
      html: htmlTemplate,
      headers: {
        'X-Priority': '1',
        'X-MSMail-Priority': 'High',
        'Importance': 'high'
      }
    })
  } catch (error) {
    // Si falla el envío del email de notificación, al menos loguear
    console.error('[ErrorNotifier] Failed to send error notification email:', error)
    console.error('[ErrorNotifier] Original error data:', data)
  }
}

