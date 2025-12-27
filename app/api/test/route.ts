import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function GET() {
  try {
    // Probar conexión a la base de datos
    const userCount = await prisma.user.count()
    const sessionCount = await prisma.session.count()

    return NextResponse.json({
      ok: true,
      userCount,
      sessionCount,
      message: 'Base de datos conectada correctamente'
    })
  } catch (error) {
    return NextResponse.json({
      ok: false,
      error: error.message,
      message: 'Error conectando a la base de datos'
    }, { status: 500 })
  }
}
