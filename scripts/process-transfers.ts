/**
 * Script para procesar dispersiones pendientes de pagos online
 * 
 * Este script se puede ejecutar manualmente o mediante un cron job:
 * - Manual: npx tsx scripts/process-transfers.ts
 * - Cron: Configurar en el sistema operativo o usar un servicio como Railway, Vercel Cron, etc.
 * 
 * Recomendación: Ejecutar diariamente
 */

import { processPendingTransfers, getRetentionDays } from '../lib/stripe/connect'
import { prisma } from '../lib/prisma'

async function main() {
  console.log('='.repeat(60))
  console.log('🚀 Iniciando proceso de dispersión de pagos')
  console.log('='.repeat(60))
  console.log(`📅 Fecha: ${new Date().toISOString()}`)
  
  try {
    const retentionDays = await getRetentionDays()
    console.log(`⏱️  Días de retención configurados: ${retentionDays}`)
    
    // Contar pagos pendientes
    const cutoffDate = new Date()
    cutoffDate.setDate(cutoffDate.getDate() - retentionDays)
    
    const pendingCount = await prisma.onlinePayment.count({
      where: {
        paymentStatus: 'SUCCEEDED',
        transferStatus: 'PENDING',
        paidAt: { lte: cutoffDate },
      },
    })
    
    console.log(`📊 Pagos listos para dispersión: ${pendingCount}`)
    
    if (pendingCount === 0) {
      console.log('✅ No hay pagos pendientes de dispersión')
      return
    }
    
    // Procesar dispersiones
    console.log('\n🔄 Procesando dispersiones...\n')
    
    const result = await processPendingTransfers()
    
    console.log('='.repeat(60))
    console.log('📋 RESUMEN')
    console.log('='.repeat(60))
    console.log(`✅ Dispersiones exitosas: ${result.processed}`)
    console.log(`❌ Dispersiones fallidas: ${result.failed}`)
    
    if (result.errors.length > 0) {
      console.log('\n⚠️  Errores encontrados:')
      result.errors.forEach((err, i) => {
        console.log(`   ${i + 1}. ${err}`)
      })
    }
    
    // Calcular totales dispersados
    const dispersed = await prisma.onlinePayment.aggregate({
      where: {
        transferStatus: 'COMPLETED',
        transferredAt: { gte: new Date(new Date().setHours(0, 0, 0, 0)) },
      },
      _sum: {
        amountToTransfer: true,
      },
      _count: true,
    })
    
    if (dispersed._count > 0) {
      console.log(`\n💰 Total dispersado hoy: $${Number(dispersed._sum.amountToTransfer || 0).toFixed(2)} MXN`)
      console.log(`   En ${dispersed._count} transacciones`)
    }
    
  } catch (error) {
    console.error('\n❌ Error fatal:', error)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
  
  console.log('\n✅ Proceso completado')
  console.log('='.repeat(60))
}

main()

