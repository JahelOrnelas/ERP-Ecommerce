import { prisma } from '../prisma'

const MAX_ATTEMPTS = 5
const BLOCK_DURATION_MINUTES = 10

/**
 * Verifica si una IP está bloqueada por intentos fallidos
 * @returns null si no está bloqueado, o la fecha hasta cuándo está bloqueado
 */
export async function checkSecurityKeyBlock(ipAddress: string): Promise<{
  isBlocked: boolean
  blockedUntil: Date | null
  attemptsRemaining: number
} | null> {
  const attempt = await prisma.securityKeyAttempt.findUnique({
    where: { ipAddress }
  })

  if (!attempt) {
    return { isBlocked: false, blockedUntil: null, attemptsRemaining: MAX_ATTEMPTS }
  }

  // Si está bloqueado, verificar si el bloqueo sigue activo
  if (attempt.blockedUntil && attempt.blockedUntil > new Date()) {
    return {
      isBlocked: true,
      blockedUntil: attempt.blockedUntil,
      attemptsRemaining: 0
    }
  }

  // Si el bloqueo expiró, limpiar el registro
  if (attempt.blockedUntil && attempt.blockedUntil <= new Date()) {
    await prisma.securityKeyAttempt.delete({
      where: { ipAddress }
    })
    return { isBlocked: false, blockedUntil: null, attemptsRemaining: MAX_ATTEMPTS }
  }

  // Si no está bloqueado, calcular intentos restantes
  const attemptsRemaining = Math.max(0, MAX_ATTEMPTS - attempt.attemptCount)
  return {
    isBlocked: false,
    blockedUntil: null,
    attemptsRemaining
  }
}

/**
 * Registra un intento fallido de security key
 * Bloquea si se alcanza el máximo de intentos
 */
export async function recordSecurityKeyFailure(ipAddress: string): Promise<{
  isBlocked: boolean
  blockedUntil: Date | null
  attemptsRemaining: number
  totalAttempts: number
}> {
  const attempt = await prisma.securityKeyAttempt.findUnique({
    where: { ipAddress }
  })

  const now = new Date()
  const blockedUntil = new Date(now.getTime() + BLOCK_DURATION_MINUTES * 60 * 1000)

  if (!attempt) {
    // Primer intento fallido
    await prisma.securityKeyAttempt.create({
      data: {
        ipAddress,
        attemptCount: 1,
        firstAttemptAt: now,
        lastAttemptAt: now,
        blockedUntil: null
      }
    })
    return {
      isBlocked: false,
      blockedUntil: null,
      attemptsRemaining: MAX_ATTEMPTS - 1,
      totalAttempts: 1
    }
  }

  const newAttemptCount = attempt.attemptCount + 1
  const shouldBlock = newAttemptCount >= MAX_ATTEMPTS

  // Actualizar intentos
  const updated = await prisma.securityKeyAttempt.update({
    where: { ipAddress },
    data: {
      attemptCount: newAttemptCount,
      lastAttemptAt: now,
      blockedUntil: shouldBlock ? blockedUntil : null
    }
  })

  return {
    isBlocked: shouldBlock,
    blockedUntil: updated.blockedUntil,
    attemptsRemaining: Math.max(0, MAX_ATTEMPTS - newAttemptCount),
    totalAttempts: newAttemptCount
  }
}

/**
 * Limpia los intentos fallidos (se llama cuando el login es exitoso)
 */
export async function clearSecurityKeyAttempts(ipAddress: string): Promise<void> {
  await prisma.securityKeyAttempt.deleteMany({
    where: { ipAddress }
  })
}

/**
 * Limpia intentos antiguos (bloqueos expirados) - útil para limpieza periódica
 */
export async function cleanupExpiredBlocks(): Promise<number> {
  const result = await prisma.securityKeyAttempt.deleteMany({
    where: {
      blockedUntil: {
        lte: new Date()
      }
    }
  })
  return result.count
}