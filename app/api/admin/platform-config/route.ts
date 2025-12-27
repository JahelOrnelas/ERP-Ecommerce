import { NextRequest, NextResponse } from 'next/server'
import { getSessionFromRequest } from '@/lib/auth/session'
import { prisma } from '@/lib/prisma'
import {
  PLATFORM_CONFIG_KEYS,
  DEFAULT_PLATFORM_FEE_PERCENT,
  DEFAULT_RETENTION_DAYS,
  STRIPE_FEE_PERCENT,
  STRIPE_FEE_FIXED,
} from '@/lib/stripe/connect'

/**
 * GET /api/admin/platform-config
 * Obtiene la configuración de la plataforma (solo superadmins)
 */
export async function GET(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req)
    
    if (!session || session.scope !== 'PLATFORM') {
      return NextResponse.json(
        { error: 'No autorizado' },
        { status: 403 }
      )
    }
    
    // Verificar que es superadmin
    const user = await prisma.user.findUnique({
      where: { id: session.userId! },
    })
    
    if (!user?.isSuperAdmin) {
      return NextResponse.json(
        { error: 'Solo los superadmins pueden acceder a esta configuración' },
        { status: 403 }
      )
    }
    
    // Obtener todas las configuraciones
    const configs = await prisma.platformConfig.findMany()
    
    const configMap: Record<string, string> = {}
    configs.forEach(c => {
      configMap[c.key] = c.value
    })
    
    return NextResponse.json({
      platformFeePercent: parseFloat(configMap[PLATFORM_CONFIG_KEYS.PLATFORM_FEE_PERCENT] || String(DEFAULT_PLATFORM_FEE_PERCENT)),
      retentionDays: parseInt(configMap[PLATFORM_CONFIG_KEYS.RETENTION_DAYS] || String(DEFAULT_RETENTION_DAYS), 10),
      // Estos son informativos (no editables)
      stripeFeePercent: STRIPE_FEE_PERCENT * 100, // Convertir a porcentaje
      stripeFeeFixed: STRIPE_FEE_FIXED,
    })
  } catch (error) {
    console.error('Error obteniendo configuración de plataforma:', error)
    return NextResponse.json(
      { error: 'Error al obtener la configuración' },
      { status: 500 }
    )
  }
}

/**
 * PUT /api/admin/platform-config
 * Actualiza la configuración de la plataforma (solo superadmins)
 */
export async function PUT(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req)
    
    if (!session || session.scope !== 'PLATFORM') {
      return NextResponse.json(
        { error: 'No autorizado' },
        { status: 403 }
      )
    }
    
    // Verificar que es superadmin
    const user = await prisma.user.findUnique({
      where: { id: session.userId! },
    })
    
    if (!user?.isSuperAdmin) {
      return NextResponse.json(
        { error: 'Solo los superadmins pueden modificar esta configuración' },
        { status: 403 }
      )
    }
    
    const body = await req.json()
    const { platformFeePercent, retentionDays } = body
    
    // Validaciones
    if (platformFeePercent !== undefined) {
      const fee = parseFloat(platformFeePercent)
      if (isNaN(fee) || fee < 0 || fee > 50) {
        return NextResponse.json(
          { error: 'La comisión de plataforma debe ser un número entre 0 y 50' },
          { status: 400 }
        )
      }
      
      await prisma.platformConfig.upsert({
        where: { key: PLATFORM_CONFIG_KEYS.PLATFORM_FEE_PERCENT },
        create: {
          key: PLATFORM_CONFIG_KEYS.PLATFORM_FEE_PERCENT,
          value: fee.toString(),
          description: 'Porcentaje de comisión de la plataforma por venta online',
        },
        update: { value: fee.toString() },
      })
    }
    
    if (retentionDays !== undefined) {
      const days = parseInt(retentionDays, 10)
      if (isNaN(days) || days < 0 || days > 30) {
        return NextResponse.json(
          { error: 'Los días de retención deben ser un número entre 0 y 30' },
          { status: 400 }
        )
      }
      
      await prisma.platformConfig.upsert({
        where: { key: PLATFORM_CONFIG_KEYS.RETENTION_DAYS },
        create: {
          key: PLATFORM_CONFIG_KEYS.RETENTION_DAYS,
          value: days.toString(),
          description: 'Días de retención antes de dispersar fondos a tenants',
        },
        update: { value: days.toString() },
      })
    }
    
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error actualizando configuración de plataforma:', error)
    return NextResponse.json(
      { error: 'Error al actualizar la configuración' },
      { status: 500 }
    )
  }
}

