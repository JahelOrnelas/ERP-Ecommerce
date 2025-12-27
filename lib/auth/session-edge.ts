/**
 * Funciones de sesión compatibles con Edge Runtime
 * Usa Web Crypto API en lugar de Node.js crypto
 */

/**
 * Hashea un secret usando Web Crypto API (compatible con Edge Runtime)
 */
export async function hashSecretEdge(secret: string): Promise<string> {
  const encoder = new TextEncoder()
  const data = encoder.encode(secret)
  const hashBuffer = await crypto.subtle.digest('SHA-256', data)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('')
  return hashHex
}

/**
 * Divide el token de sesión en id y secret
 */
export function splitSessionToken(token: string | undefined): { id: string; secret: string } | null {
  if (!token) return null
  const [id, secret] = token.split('.')
  if (!id || !secret) return null
  return { id, secret }
}

