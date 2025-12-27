import { NextRequest, NextResponse } from 'next/server'
import { COOKIE_SESSION } from '@/lib/auth/cookies'
import { splitSessionToken } from '@/lib/auth/session-edge'

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // console.log('Middleware ejecutándose para:', pathname)

  // Rutas que no requieren autenticación
  const publicRoutes = [
    '/login',
    '/',
    '/api/auth/request-code',
    '/api/auth/verify-code',
    '/api/auth/verify-link',
    '/api/auth/login-security-key', // Login con clave de seguridad
    '/api/auth/complete-registration',
    '/api/auth/sessions',
    '/api/auth/switch-session',
    '/api/auth/logout',
    '/api/test',
    '/auth/verify-link', // Página de verificación de link mágico
    '/catalog', // Catálogo público (legacy)
    '/shop', // Catálogo público (nuevo)
    '/api/catalog', // API pública del catálogo
    '/api/online-catalog/check-subdomain', // Verificación de subdominios (público)
    '/subscription-status', // Página de estado de suscripción (accesible sin verificación de suscripción)
    '/tenant-disabled' // Página de tenant deshabilitado (accesible sin autenticación)
  ]

  // Subdominios reservados que no pueden usarse para catálogos
  const reservedSubdomains = [
    'login', 'pos', 'settings', 'api', 'admin', 'dashboard',
    'app', 'www', 'mail', 'ftp', 'blog', 'shop', 'store',
    'catalog', 'help', 'support', 'docs', 'status'
  ]

  // Rutas protegidas
  const protectedRoutes = [
    '/pos'
  ]

  // Rutas que requieren superAdmin
  const superAdminRoutes = [
    '/administracion',
    '/main' // Mantener compatibilidad con ruta antigua
  ]

  // Verificar si es una ruta protegida
  const isProtectedRoute = protectedRoutes.some(route => pathname.startsWith(route))
  const isPublicRoute = publicRoutes.some(route => pathname.startsWith(route))
  const isSuperAdminRoute = superAdminRoutes.some(route => pathname.startsWith(route))

  // Verificar si es un catálogo (ruta como /shop/[subdomain])
  const isCatalogRoute = pathname.startsWith('/shop/') &&
    pathname.split('/').length >= 3

  // console.log('isProtectedRoute:', isProtectedRoute, 'isPublicRoute:', isPublicRoute, 'isCatalogRoute:', isCatalogRoute)

  // Si es una ruta que requiere superAdmin, verificar autenticación básica
  // La verificación completa de superAdmin se hace en el componente de la página
  if (isSuperAdminRoute) {
    try {
      console.log('Verificando sesión para ruta de superAdmin:', pathname)

      // Leer la cookie directamente del request (compatible con Edge Runtime)
      const cookies = request.headers.get('cookie') || ''
      const sessionCookie = cookies
        .split(';')
        .find(c => c.trim().startsWith(`${COOKIE_SESSION}=`))

      if (!sessionCookie) {
        console.log('No hay cookie de sesión, redirigiendo a login')
        return NextResponse.redirect(new URL('/login', request.url))
      }

      // Extraer el valor del token
      const sessionToken = sessionCookie.split('=')[1]?.trim()

      if (!sessionToken) {
        console.log('Token de sesión vacío, redirigiendo a login')
        return NextResponse.redirect(new URL('/login', request.url))
      }

      // Verificar formato básico del token (id.secret)
      const tokenParts = splitSessionToken(sessionToken)
      if (!tokenParts || !tokenParts.id || !tokenParts.secret) {
        console.log('Formato de token inválido, redirigiendo a login')
        return NextResponse.redirect(new URL('/login', request.url))
      }

      // Token válido en formato, permitir acceso
      // La verificación completa de superAdmin se hace en el componente de la página
      console.log('Token de sesión válido, permitiendo acceso (verificación completa en página)')
      return NextResponse.next()
    } catch (error) {
      console.error('Error verificando sesión de superAdmin en middleware:', error)
      // En caso de error, redirigir a login por seguridad
      return NextResponse.redirect(new URL('/login', request.url))
    }
  }

  // Si es una ruta protegida, verificar autenticación
  if (isProtectedRoute) {
    try {
      console.log('Verificando sesión para ruta protegida:', pathname)

      // Leer la cookie directamente del request (compatible con Edge Runtime)
      const cookies = request.headers.get('cookie') || ''
      const sessionCookie = cookies
        .split(';')
        .find(c => c.trim().startsWith(`${COOKIE_SESSION}=`))

      const sessionToken = sessionCookie?.split('=')[1]?.trim()
      console.log('Token de sesión encontrado:', !!sessionToken)

      if (!sessionToken) {
        console.log('No hay token de sesión, redirigiendo a login')
        return NextResponse.redirect(new URL('/login', request.url))
      }

      // Verificar formato básico del token
      const tokenParts = splitSessionToken(sessionToken)
      if (!tokenParts || !tokenParts.id || !tokenParts.secret) {
        console.log('Formato de token inválido, redirigiendo a login')
        return NextResponse.redirect(new URL('/login', request.url))
      }

      // La verificación completa de sesión (superAdmin, tenant status, etc.)
      // se hace en el componente MainPage.tsx para evitar problemas con Edge Runtime
      // Solo verificamos que el token esté presente aquí

      console.log('Token de sesión presente, permitiendo acceso')
      // Token presente, permitir acceso (la validación completa se hace en el cliente)
      return NextResponse.next()
    } catch (error) {
      console.error('Error verificando sesión en middleware:', error)
      // En caso de error, permitir acceso y dejar que el cliente maneje
      console.log('Error en middleware, permitiendo acceso para que el cliente maneje')
      return NextResponse.next()
    }
  }

  // Verificar rutas específicas que requieren validación de estado
  if (pathname === '/tenant-disabled') {
    try {
      const cookies = request.headers.get('cookie') || ''
      const sessionCookie = cookies
        .split(';')
        .find(c => c.trim().startsWith(`${COOKIE_SESSION}=`))

      const sessionToken = sessionCookie?.split('=')[1]?.trim()

      if (sessionToken) {
        const baseUrl = request.nextUrl.origin
        const verifyUrl = `${baseUrl}/api/auth/verify-session`

        try {
          const verifyResponse = await fetch(verifyUrl, {
            method: 'GET',
            headers: {
              'Cookie': request.headers.get('cookie') || '',
              'User-Agent': request.headers.get('user-agent') || '',
            },
          })

          if (verifyResponse.ok) {
            const sessionData = await verifyResponse.json()

            // Si es una sesión de tenant y el tenant está activo, redirigir a /pos
            if (sessionData.scope === 'TENANT' && sessionData.tenantStatus === 'ACTIVE') {
              console.log('Tenant activo detectado en /tenant-disabled, redirigiendo a /pos')
              return NextResponse.redirect(new URL('/pos', request.url))
            }
          }
        } catch (error) {
          // Si el fetch falla, permitir acceso y dejar que el componente verifique
          console.error('Error verificando tenant status en middleware:', error)
        }
      }
    } catch (error) {
      console.error('Error en verificación de tenant-disabled:', error)
    }
  }

  if (pathname === '/subscription-status') {
    try {
      const cookies = request.headers.get('cookie') || ''
      const sessionCookie = cookies
        .split(';')
        .find(c => c.trim().startsWith(`${COOKIE_SESSION}=`))

      const sessionToken = sessionCookie?.split('=')[1]?.trim()

      if (sessionToken) {
        const baseUrl = request.nextUrl.origin
        const checkAccessUrl = `${baseUrl}/api/subscriptions/check-access`

        try {
          const accessResponse = await fetch(checkAccessUrl, {
            method: 'GET',
            headers: {
              'Cookie': request.headers.get('cookie') || '',
              'User-Agent': request.headers.get('user-agent') || '',
            },
          })

          if (accessResponse.ok) {
            const accessData = await accessResponse.json()

            // Si tiene acceso válido, redirigir a /pos
            if (accessData.hasAccess) {
              console.log('Acceso válido detectado en /subscription-status, redirigiendo a /pos')
              return NextResponse.redirect(new URL('/pos', request.url))
            }
          }
        } catch (error) {
          // Si el fetch falla, permitir acceso y dejar que el componente verifique
          console.error('Error verificando acceso en middleware:', error)
        }
      }
    } catch (error) {
      console.error('Error en verificación de subscription-status:', error)
    }
  }

  // Si es una ruta pública, permitir acceso
  if (isPublicRoute) {
    // console.log('Ruta pública, permitiendo acceso')
    return NextResponse.next()
  }

  // Si es una ruta de catálogo, verificar que no sea un subdominio reservado
  if (isCatalogRoute) {
    const subdomain = pathname.split('/')[2] // Obtener el subdomain después de /shop/

    if (reservedSubdomains.includes(subdomain.toLowerCase())) {
      console.log('Subdominio reservado, redirigiendo a 404')
      return NextResponse.redirect(new URL('/404', request.url))
    }

    console.log('Ruta de catálogo detectada:', subdomain)
    return NextResponse.next()
  }

  // Para otras rutas, permitir acceso (será manejado por los endpoints individuales)
  // console.log('Ruta no protegida, permitiendo acceso')
  return NextResponse.next()
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder
     */
    '/((?!_next/static|_next/image|favicon.ico|public/).*)',
  ],
}


