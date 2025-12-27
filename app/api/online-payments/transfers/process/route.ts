import { NextRequest, NextResponse } from 'next/server'
import { getSessionFromRequest } from '@/lib/auth/session'
import { prisma } from '@/lib/prisma'
import { processPendingTransfers } from '@/lib/stripe/connect'

/**
 * POST /api/online-payments/transfers/process
 * Procesa las dispersiones pendientes (solo superadmins)
 */
export async function POST(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req)
    
    if (!session || session.scope !== 'PLATFORM') {
      return NextResponse.json(
        { error: 'No autorizado' },
        { status: 403 }
      )
    }
    
    const user = await prisma.user.findUnique({
      where: { id: session.userId! },
    })
    
    if (!user?.isSuperAdmin) {
      return NextResponse.json(
        { error: 'Solo los superadmins pueden procesar dispersiones' },
        { status: 403 }
      )
    }
    
    // Procesar las dispersiones
    const result = await processPendingTransfers()
    
    return NextResponse.json({
      success: true,
      ...result,
    })
  } catch (error) {
    console.error('Error procesando dispersiones:', error)
    const message = error instanceof Error ? error.message : 'Error al procesar las dispersiones'
    return NextResponse.json(
      { error: message },
      { status: 500 }
    )
  }
}

