import { PrismaClient } from '@prisma/client'
import { PLAN_LIMITS_CONFIG } from '../lib/plan-limits/plan-limits-config'

const prisma = new PrismaClient()

async function seedPlanLimits() {
  console.log('🌱 Iniciando seed de límites de planes...')

  try {
    let created = 0
    let skipped = 0

    for (const limit of PLAN_LIMITS_CONFIG) {
      try {
        await prisma.planLimit.create({
          data: {
            code: limit.code,
            name: limit.name,
            description: limit.description,
            type: limit.type,
            category: limit.category,
            defaultValue: limit.defaultValue,
            metadata: limit.metadata || {}
          }
        })
        console.log(`✅ Límite creado: ${limit.code}`)
        created++
      } catch (error: any) {
        if (error.code === 'P2002') {
          // Unique constraint violation - limit already exists
          console.log(`⚠️ Límite ya existe: ${limit.code}`)
          skipped++
        } else {
          console.error(`❌ Error creando límite ${limit.code}:`, error)
          throw error
        }
      }
    }

    console.log(`\n📊 Resumen del seed:`)
    console.log(`   ✅ Límites creados: ${created}`)
    console.log(`   ⚠️ Límites existentes: ${skipped}`)
    console.log(`   📝 Total procesados: ${PLAN_LIMITS_CONFIG.length}`)

    // Verificar que todos los límites existen
    const totalLimits = await prisma.planLimit.count()
    console.log(`\n🔍 Total de límites en la base de datos: ${totalLimits}`)

    // Mostrar límites por categoría
    const categories = [...new Set(PLAN_LIMITS_CONFIG.map(l => l.category))]
    for (const category of categories) {
      const categoryLimits = await prisma.planLimit.count({
        where: { category }
      })
      console.log(`   📂 ${category}: ${categoryLimits} límites`)
    }

  } catch (error) {
    console.error('❌ Error en seed de límites de planes:', error)
    throw error
  } finally {
    await prisma.$disconnect()
  }
}

// Ejecutar el seed si se llama directamente
if (require.main === module) {
  seedPlanLimits()
    .then(() => {
      console.log('\n🎉 Seed de límites de planes completado exitosamente!')
      process.exit(0)
    })
    .catch((error) => {
      console.error('\n💥 Error en seed de límites de planes:', error)
      process.exit(1)
    })
}

export { seedPlanLimits, PLAN_LIMITS_CONFIG as planLimits }

