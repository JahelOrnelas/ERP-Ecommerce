import { cookies } from 'next/headers'

const ONE_DAY = 60 * 60 * 24
const FIFTEEN_DAYS = ONE_DAY * 15

export const COOKIE_DEVICE = 'ek_device'
export const COOKIE_SESSION = 'ek_session'
export const COOKIE_CATALOG_SESSION = 'catalog_session'
export const COOKIE_ACTIVE_BRANCH = 'ek_active_branch'
export const COOKIE_BRANDING = 'ek_branding'

function baseCookieOptions() {
  return {
    httpOnly: true as const,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  }
}

export async function setDeviceCookie(deviceId: string) {
  const cookieStore = await cookies()
  cookieStore.set(COOKIE_DEVICE, deviceId, {
    ...baseCookieOptions(),
    maxAge: FIFTEEN_DAYS,
  })
}

export async function getDeviceCookie(): Promise<string | undefined> {
  const cookieStore = await cookies()
  return cookieStore.get(COOKIE_DEVICE)?.value
}

export async function setSessionCookie(token: string) {
  const cookieStore = await cookies()
  cookieStore.set(COOKIE_SESSION, token, {
    ...baseCookieOptions(),
    maxAge: FIFTEEN_DAYS,
  })
}

export async function setSessionCookiePersistent(token: string) {
  const cookieStore = await cookies()
  cookieStore.set(COOKIE_SESSION, token, {
    ...baseCookieOptions(),
    maxAge: FIFTEEN_DAYS,  // 15 días
  })
}

export async function setSessionCookieBrowser(token: string) {
  const cookieStore = await cookies()
  // Para cookies httpOnly, no podemos hacer verdaderas "session cookies"
  // Usamos un maxAge corto (1 hora) y el cliente debe renovar o la sesión expirará
  // Si el usuario cierra el navegador, la cookie expirará en 1 hora máximo
  cookieStore.set(COOKIE_SESSION, token, {
    ...baseCookieOptions(),
    maxAge: 60 * 60, // 1 hora en segundos
  })
}

export async function clearSessionCookie() {
  const cookieStore = await cookies()
  cookieStore.delete(COOKIE_SESSION)
}

export async function getSessionCookie(): Promise<string | undefined> {
  const cookieStore = await cookies()
  return cookieStore.get(COOKIE_SESSION)?.value
}

// Funciones para manejar cookie de sucursal activa
export async function setActiveBranchCookie(branchId: string) {
  const cookieStore = await cookies()
  cookieStore.set(COOKIE_ACTIVE_BRANCH, branchId, {
    ...baseCookieOptions(),
    maxAge: FIFTEEN_DAYS,
  })
}

export async function getActiveBranchCookie(): Promise<string | undefined> {
  const cookieStore = await cookies()
  return cookieStore.get(COOKIE_ACTIVE_BRANCH)?.value
}

export async function clearActiveBranchCookie() {
  const cookieStore = await cookies()
  cookieStore.delete(COOKIE_ACTIVE_BRANCH)
}

// Funciones para manejar cookie de branding (solo servidor)
// NOTA: Esta cookie NO es httpOnly para permitir lectura rápida desde el cliente
export async function setBrandingCookie(brandingData: string) {
  const cookieStore = await cookies()
  cookieStore.set(COOKIE_BRANDING, brandingData, {
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: FIFTEEN_DAYS,
    // NO httpOnly para permitir lectura desde cliente
  })
}

export async function getBrandingCookie(): Promise<string | undefined> {
  const cookieStore = await cookies()
  return cookieStore.get(COOKIE_BRANDING)?.value
}

export async function clearBrandingCookie() {
  const cookieStore = await cookies()
  cookieStore.delete(COOKIE_BRANDING)
}

// ============================================================================
// CATALOG SESSION COOKIES (para clientes del catálogo online)
// ============================================================================

export async function setCatalogSessionCookie(token: string, isPersistent: boolean = false) {
  const cookieStore = await cookies()
  cookieStore.set(COOKIE_CATALOG_SESSION, token, {
    ...baseCookieOptions(),
    maxAge: isPersistent ? FIFTEEN_DAYS : 60 * 60, // 15 días o 1 hora
  })
}

export async function getCatalogSessionCookie(): Promise<string | undefined> {
  const cookieStore = await cookies()
  return cookieStore.get(COOKIE_CATALOG_SESSION)?.value
}

export async function clearCatalogSessionCookie() {
  const cookieStore = await cookies()
  cookieStore.delete(COOKIE_CATALOG_SESSION)
}

