import { prisma } from '../prisma'

const MAX_ATTEMPTS = 5
const BLOCK_DURATION_MINUTES = 10

/**
 * Verifica si una IP está bloqueada por intentos fallidos de verificación de código
 * para un email específico
 * @returns null si no está bloqueado, o información del bloqueo
 */
export async function checkCodeVerificationBlock(
  ipAddress: string,
  email: string
): Promise<{
  isBlocked: boolean
  blockedUntil: Date | null
  attemptsRemaining: number
} | null> {
  const normalizedEmail = email.trim().toLowerCase()

  const attempt = await prisma.codeVerificationAttempt.findUnique({
    where: {
      ipAddress_email: {
        ipAddress,
        email: normalizedEmail
      }
    }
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
    await prisma.codeVerificationAttempt.delete({
      where: {
        ipAddress_email: {
          ipAddress,
          email: normalizedEmail
        }
      }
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
 * Registra un intento fallido de verificación de código
 * Bloquea si se alcanza el máximo de intentos
 */
export async function recordCodeVerificationFailure(
  ipAddress: string,
  email: string
): Promise<{
  isBlocked: boolean
  blockedUntil: Date | null
  attemptsRemaining: number
  totalAttempts: number
}> {
  const normalizedEmail = email.trim().toLowerCase()
  const now = new Date()
  const blockedUntil = new Date(now.getTime() + BLOCK_DURATION_MINUTES * 60 * 1000)

  try {
    const attempt = await prisma.codeVerificationAttempt.findUnique({
      where: {
        ipAddress_email: {
          ipAddress,
          email: normalizedEmail
        }
      }
    })

    if (!attempt) {
      // Primer intento fallido
      await prisma.codeVerificationAttempt.create({
        data: {
          ipAddress,
          email: normalizedEmail,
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
    const updated = await prisma.codeVerificationAttempt.update({
      where: {
        ipAddress_email: {
          ipAddress,
          email: normalizedEmail
        }
      },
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
  } catch (error) {
    // Si hay error (por ejemplo, constraint violation), intentar actualizar
    console.error('[CodeVerificationRateLimit] Error:', error)
    throw error
  }
}

/**
 * Limpia los intentos fallidos (se llama cuando la verificación es exitosa)
 */
export async function clearCodeVerificationAttempts(
  ipAddress: string,
  email: string
): Promise<void> {
  const normalizedEmail = email.trim().toLowerCase()

  await prisma.codeVerificationAttempt.deleteMany({
    where: {
      ipAddress,
      email: normalizedEmail
    }
  })
}

/**
 * Limpia intentos antiguos (bloqueos expirados) - útil para limpieza periódica
 */
export async function cleanupExpiredCodeBlocks(): Promise<number> {
  const result = await prisma.codeVerificationAttempt.deleteMany({
    where: {
      blockedUntil: {
        lte: new Date()
      }
    }
  })
  return result.count
}
