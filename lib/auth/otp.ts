import crypto from 'crypto'
import { prisma } from '../prisma'
import { AuthScope } from '@prisma/client'

export function generateNumericCode(length = 6) {
  const max = 10 ** length
  const num = crypto.randomInt(0, max)
  return num.toString().padStart(length, '0')
}

export function generateLoginToken() {
  // Generar un token seguro de 32 bytes (64 caracteres hexadecimales)
  return crypto.randomBytes(32).toString('hex')
}

/**
 * Genera una clave de seguridad única para login alternativo
 * Formato: 8 grupos de 4 caracteres alfanuméricos separados por guiones
 * Solo usa letras mayúsculas (A-Z) y números (0-9)
 * Ejemplo: A3F7-B2K9-M8N4-P5Q1-R6S3-T4U7-V9W2-X8Y5
 */
export function generateSecurityKey(): string {
  // Caracteres permitidos: solo letras mayúsculas y números
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
  const groups: string[] = []

  // Generar 8 grupos de 4 caracteres cada uno
  for (let i = 0; i < 8; i++) {
    let group = ''
    // Generar 4 caracteres aleatorios para cada grupo
    for (let j = 0; j < 4; j++) {
      const randomIndex = crypto.randomInt(0, chars.length)
      group += chars[randomIndex]
    }
    groups.push(group)
  }

  // Unir los grupos con guiones
  return groups.join('-')
}

export async function createLoginCode(params: {
  email: string
  scope: AuthScope
  tenantId?: string
  ttlMinutes?: number
}) {
  // Normalizar email - CRÍTICO para seguridad y consistencia
  const normalizedEmail = params.email.trim().toLowerCase()

  const ttl = (params.ttlMinutes ?? 10) * 60 * 1000
  const expiresAt = new Date(Date.now() + ttl)
  const code = generateNumericCode(6)

  // Siempre crear código temporal para cualquier email - guardar email normalizado
  await prisma.loginCode.create({
    data: {
      type: params.scope,
      code,
      email: normalizedEmail, // Guardar el email normalizado
      expiresAt,
      userId: null,
      tenantUserId: null
    }
  })
  return { created: true, code }
}

export async function createLoginLink(params: {
  email: string
  scope: AuthScope
  tenantId?: string
  ttlMinutes?: number
}) {
  // Normalizar email - CRÍTICO para seguridad y consistencia
  const normalizedEmail = params.email.trim().toLowerCase()

  const ttl = (params.ttlMinutes ?? 15) * 60 * 1000 // 15 minutos por defecto para links
  const expiresAt = new Date(Date.now() + ttl)
  const token = generateLoginToken()

  // Crear token de link mágico - guardar email normalizado
  await prisma.loginCode.create({
    data: {
      type: params.scope,
      code: token,
      email: normalizedEmail, // Guardar email normalizado
      expiresAt,
      userId: null,
      tenantUserId: null
    }
  })
  return { created: true, token }
}

export async function verifyLoginLink(params: {
  email: string
  token: string
  scope?: AuthScope
}) {
  // Normalizar email - CRÍTICO para seguridad
  const normalizedEmail = params.email.trim().toLowerCase()

  // Buscar token por email (soporta cualquier scope)
  const lc = await prisma.loginCode.findFirst({
    where: {
      email: normalizedEmail,
      code: params.token,
      consumedAt: null
    },
    orderBy: { expiresAt: 'desc' },
  })

  if (!lc || lc.expiresAt < new Date()) return null

  // Determinar el scope basado en el tipo de login code o usar PLATFORM por defecto
  const scope = params.scope || lc.type

  if (scope === 'PLATFORM') {
    // Buscar usuario existente - CRÍTICO: usar normalizedEmail
    const user = await prisma.user.findUnique({ where: { email: normalizedEmail } })

    if (user) {
      // Marcar token como consumido
      await prisma.loginCode.update({
        where: { id: lc.id },
        data: { consumedAt: new Date(), userId: user.id }
      })
      return { scope: 'PLATFORM' as const, subjectId: user.id }
    }

    // Si no existe usuario, marcar como consumido y requerir registro
    await prisma.loginCode.update({
      where: { id: lc.id },
      data: { consumedAt: new Date() }
    })
    return { scope: 'PLATFORM' as const, subjectId: null, needsRegistration: true }
  }

  // Para scope TENANT - CRÍTICO: usar normalizedEmail
  const tenantUser = await prisma.tenantUser.findFirst({
    where: { email: normalizedEmail },
    include: { tenant: true }
  })

  if (!tenantUser) return null

  await prisma.loginCode.update({
    where: { id: lc.id },
    data: { consumedAt: new Date(), tenantUserId: tenantUser.id }
  })

  return {
    scope: 'TENANT' as const,
    subjectId: tenantUser.id,
    tenantId: tenantUser.tenantId
  }
}

export async function verifyLoginCode(params: {
  email: string
  scope: AuthScope
  code: string
  tenantId?: string
}) {
  // Normalizar email - CRÍTICO para seguridad
  const normalizedEmail = params.email.trim().toLowerCase()

  if (params.scope === 'PLATFORM') {
    // Buscar código por email en lugar de por userId
    const lc = await prisma.loginCode.findFirst({
      where: {
        type: 'PLATFORM',
        email: normalizedEmail,
        code: params.code,
        consumedAt: null
      },
      orderBy: { expiresAt: 'desc' },
    })
    if (!lc || lc.expiresAt < new Date()) return null

    // Si el usuario existe, actualizar el userId - CRÍTICO: usar normalizedEmail
    const user = await prisma.user.findUnique({ where: { email: normalizedEmail } })
    if (user) {
      await prisma.loginCode.update({
        where: { id: lc.id },
        data: { consumedAt: new Date(), userId: user.id }
      })
      return { scope: 'PLATFORM' as const, subjectId: user.id }
    }

    // Si no existe usuario, marcar como consumido pero no retornar subjectId
    await prisma.loginCode.update({
      where: { id: lc.id },
      data: { consumedAt: new Date() }
    })
    return { scope: 'PLATFORM' as const, subjectId: null, needsRegistration: true }
  }

  if (!params.tenantId) return null
  // CRÍTICO: usar normalizedEmail para evitar problemas de seguridad
  const tenantUser = await prisma.tenantUser.findFirst({ where: { tenantId: params.tenantId, email: normalizedEmail } })
  if (!tenantUser) return null
  const lc = await prisma.loginCode.findFirst({
    where: { type: 'TENANT', tenantUserId: tenantUser.id, code: params.code, consumedAt: null },
    orderBy: { expiresAt: 'desc' },
  })
  if (!lc || lc.expiresAt < new Date()) return null
  await prisma.loginCode.update({ where: { id: lc.id }, data: { consumedAt: new Date() } })
  return { scope: 'TENANT' as const, subjectId: tenantUser.id }
}


