import { NextRequest } from 'next/server'

/**
 * Parsea el user-agent y genera un label descriptivo
 */
export function generateSessionLabel(userAgent: string | null): string {
  if (!userAgent) return 'Sesión desconocida'

  const ua = userAgent.toLowerCase()

  // Detectar navegador
  let browser = 'Navegador'
  if (ua.includes('chrome') && !ua.includes('edg')) {
    browser = 'Chrome'
  } else if (ua.includes('firefox')) {
    browser = 'Firefox'
  } else if (ua.includes('safari') && !ua.includes('chrome')) {
    browser = 'Safari'
  } else if (ua.includes('edg')) {
    browser = 'Edge'
  } else if (ua.includes('opera')) {
    browser = 'Opera'
  }

  // Detectar sistema operativo
  let os = 'Sistema'
  if (ua.includes('windows')) {
    os = 'Windows'
  } else if (ua.includes('mac')) {
    os = 'macOS'
  } else if (ua.includes('linux')) {
    os = 'Linux'
  } else if (ua.includes('android')) {
    os = 'Android'
  } else if (ua.includes('iphone') || ua.includes('ipad')) {
    os = 'iOS'
  }

  return `${browser} en ${os}`
}

/**
 * Obtiene la IP real del cliente
 */
export function getClientIP(request: NextRequest): string {
  // Intentar múltiples headers para obtener la IP real
  const forwardedFor = request.headers.get('x-forwarded-for')
  const realIP = request.headers.get('x-real-ip')
  const cfConnectingIP = request.headers.get('cf-connecting-ip')

  // Si hay x-forwarded-for, tomar la primera IP (la del cliente original)
  if (forwardedFor) {
    const ips = forwardedFor.split(',').map(ip => ip.trim())
    const clientIP = ips[0]
    if (clientIP && clientIP !== '::1' && clientIP !== '127.0.0.1') {
      return clientIP
    }
  }

  // Intentar otros headers
  if (realIP && realIP !== '::1' && realIP !== '127.0.0.1') {
    return realIP
  }

  if (cfConnectingIP && cfConnectingIP !== '::1' && cfConnectingIP !== '127.0.0.1') {
    return cfConnectingIP
  }

  // En desarrollo local, usar una IP más descriptiva
  if (process.env.NODE_ENV === 'development') {
    return 'localhost-dev'
  }

  // Fallback a localhost
  return 'localhost'
}

/**
 * Extrae información detallada del navegador desde el user-agent
 */
export function extractBrowserInfo(userAgent: string | null): {
  browser: string
  browserVersion?: string
  os: string
  osVersion?: string
  device?: string
  raw: string
} {
  if (!userAgent) {
    return {
      browser: 'Desconocido',
      os: 'Desconocido',
      raw: ''
    }
  }

  const ua = userAgent.toLowerCase()
  const result: {
    browser: string
    browserVersion?: string
    os: string
    osVersion?: string
    device?: string
    raw: string
  } = {
    browser: 'Desconocido',
    os: 'Desconocido',
    raw: userAgent
  }

  // Detectar navegador y versión
  const chromeMatch = ua.match(/chrome\/([\d.]+)/)
  const firefoxMatch = ua.match(/firefox\/([\d.]+)/)
  const safariMatch = ua.match(/version\/([\d.]+).*safari/)
  const edgeMatch = ua.match(/edg\/([\d.]+)/)
  const operaMatch = ua.match(/opr\/([\d.]+)/) || ua.match(/opera\/([\d.]+)/)

  if (ua.includes('edg')) {
    result.browser = 'Edge'
    if (edgeMatch) result.browserVersion = edgeMatch[1]
  } else if (ua.includes('opr') || ua.includes('opera')) {
    result.browser = 'Opera'
    if (operaMatch) result.browserVersion = operaMatch[1]
  } else if (ua.includes('chrome')) {
    result.browser = 'Chrome'
    if (chromeMatch) result.browserVersion = chromeMatch[1]
  } else if (ua.includes('firefox')) {
    result.browser = 'Firefox'
    if (firefoxMatch) result.browserVersion = firefoxMatch[1]
  } else if (ua.includes('safari')) {
    result.browser = 'Safari'
    if (safariMatch) result.browserVersion = safariMatch[1]
  }

  // Detectar sistema operativo y versión
  const winMatch = ua.match(/windows nt ([\d.]+)/)
  const macMatch = ua.match(/mac os x ([\d_]+)/)
  const linuxMatch = ua.match(/linux/i)
  const androidMatch = ua.match(/android ([\d.]+)/)
  const iosMatch = ua.match(/os ([\d_]+)/)

  if (ua.includes('windows')) {
    result.os = 'Windows'
    if (winMatch) {
      const version = winMatch[1]
      const versionMap: Record<string, string> = {
        '10.0': '10/11',
        '6.3': '8.1',
        '6.2': '8',
        '6.1': '7'
      }
      result.osVersion = versionMap[version] || version
    }
  } else if (ua.includes('mac')) {
    result.os = 'macOS'
    if (macMatch) {
      result.osVersion = macMatch[1].replace(/_/g, '.')
    }
  } else if (androidMatch) {
    result.os = 'Android'
    result.osVersion = androidMatch[1]
  } else if (ua.includes('iphone') || ua.includes('ipad')) {
    result.os = 'iOS'
    if (iosMatch) {
      result.osVersion = iosMatch[1].replace(/_/g, '.')
    }
    result.device = ua.includes('iphone') ? 'iPhone' : 'iPad'
  } else if (linuxMatch) {
    result.os = 'Linux'
  }

  return result
}

/**
 * Obtiene la URL base correcta para redirecciones
 * Prioriza NEXTAUTH_URL, luego construye desde headers de la petición
 */
export function getBaseUrl(request: NextRequest): string {
  // 1. Prioridad: Variable de entorno NEXTAUTH_URL (configurada en producción)
  if (process.env.NEXTAUTH_URL) {
    return process.env.NEXTAUTH_URL
  }

  // 2. Intentar construir desde headers (útil cuando hay proxy/load balancer)
  let protocol = 'http'
  if (request.headers.get('x-forwarded-proto')) {
    protocol = request.headers.get('x-forwarded-proto') || 'http'
  } else if (request.headers.get('x-forwarded-ssl') === 'on') {
    protocol = 'https'
  } else {
    // Intentar detectar desde la URL de la petición
    try {
      const url = new URL(request.url)
      protocol = url.protocol.replace(':', '')
    } catch {
      protocol = 'http'
    }
  }
  
  const host = request.headers.get('x-forwarded-host') || 
               request.headers.get('host') ||
               'localhost:3000'

  // 3. Construir URL base
  const baseUrl = `${protocol}://${host}`

  // 4. Validar que no sea una URL interna del servidor (0.0.0.0, 127.0.0.1, etc.)
  if (baseUrl.includes('0.0.0.0') || baseUrl.includes('127.0.0.1') || baseUrl.includes('localhost')) {
    // Si es desarrollo, está bien
    if (process.env.NODE_ENV === 'development') {
      return baseUrl
    }
    // En producción, si no hay NEXTAUTH_URL configurado, usar un fallback seguro
    console.warn('⚠️  URL base contiene dirección interna. Asegúrate de configurar NEXTAUTH_URL en producción.')
    return process.env.NEXTAUTH_URL || 'http://localhost:3000'
  }

  return baseUrl
}