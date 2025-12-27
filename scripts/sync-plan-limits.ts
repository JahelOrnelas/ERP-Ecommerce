import { PrismaClient } from '@prisma/client'
import { PLAN_LIMITS_CONFIG } from '../lib/plan-limits/plan-limits-config'

const prisma = new PrismaClient()

/**
 * Sincroniza los límites de planes desde el archivo de configuración a la base de datos
 * Este script detecta automáticamente qué límites nuevos existen y los añade
 */
async function syncPlanLimits() {
  console.log('🔄 Sincronizando límites de planes desde configuración...\n')

  try {
    // Obtener todos los límites existentes en la base de datos
    const existingLimits = await prisma.planLimit.findMany({
      orderBy: [
        { category: 'asc' },
        { code: 'asc' }
      ]
    })

    console.log(`📋 Total de límites en la base de datos: ${existingLimits.length}`)
    console.log(`📋 Total de límites en configuración: ${PLAN_LIMITS_CONFIG.length}`)

    // Crear un Set con los códigos de límites existentes
    const existingCodes = new Set(existingLimits.map(limit => limit.code))

    // Detectar límites nuevos que están en el config pero no en la BD
    const newLimits = PLAN_LIMITS_CONFIG.filter(
      limit => !existingCodes.has(limit.code)
    )

    console.log(`\n🔍 Límites nuevos detectados: ${newLimits.length}`)

    if (newLimits.length === 0) {
      console.log('✅ Todos los límites del config ya existen en la base de datos')
      
      // Verificar si hay límites en BD que no están en el config
      const configCodes = new Set(PLAN_LIMITS_CONFIG.map(l => l.code))
      const orphanedLimits = existingLimits.filter(
        limit => !configCodes.has(limit.code)
      )

      if (orphanedLimits.length > 0) {
        console.log(`\n⚠️  Advertencia: ${orphanedLimits.length} límite(s) en BD no están en el config:`)
        orphanedLimits.forEach(limit => {
          console.log(`   - ${limit.code}: ${limit.name}`)
        })
      }

      return
    }

    // Agrupar nuevos límites por categoría
    const newLimitsByCategory = newLimits.reduce((acc, limit) => {
      if (!acc[limit.category]) {
        acc[limit.category] = []
      }
      acc[limit.category].push(limit)
      return acc
    }, {} as Record<string, typeof newLimits>)

    console.log('\n📝 Límites a agregar por categoría:')
    for (const [category, limits] of Object.entries(newLimitsByCategory)) {
      console.log(`   ${category}: ${limits.length} límites`)
      limits.forEach(limit => {
        console.log(`      - ${limit.code}: ${limit.name} (${limit.type})`)
      })
    }

    // Insertar los nuevos límites
    let created = 0
    for (const limit of newLimits) {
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
        console.log(`   ✅ Límite creado: ${limit.code}`)
        created++
      } catch (error: any) {
        console.error(`   ❌ Error creando límite ${limit.code}:`, error.message)
      }
    }

    console.log(`\n📊 Resumen de la sincronización:`)
    console.log(`   ✅ Límites creados: ${created}`)
    console.log(`   ⚠️  Límites con error: ${newLimits.length - created}`)

    // Verificación final
    const finalCount = await prisma.planLimit.count()
    console.log(`\n🔍 Verificación final:`)
    console.log(`   📂 Total de límites en BD: ${finalCount}`)

    // Mostrar resumen por categoría
    const categories = [...new Set(PLAN_LIMITS_CONFIG.map(l => l.category))]
    for (const category of categories) {
      const categoryCount = await prisma.planLimit.count({
        where: { category }
      })
      console.log(`   📂 ${category}: ${categoryCount} límites`)
    }

    // Opcional: Asignar valores por defecto a planes existentes que no tienen estos límites
    const plans = await prisma.plan.findMany({
      include: {
        limitValues: true
      }
    })

    if (plans.length > 0 && created > 0) {
      console.log(`\n🔧 Asignando valores por defecto a ${plans.length} plan(es) existente(s)...`)
      
      let assignmentsCreated = 0
      for (const plan of plans) {
        const existingLimitIds = new Set(plan.limitValues.map(lv => lv.limitId))
        
        // Obtener los IDs de los nuevos límites creados
        const newLimitRecords = await prisma.planLimit.findMany({
          where: {
            code: {
              in: newLimits.map(l => l.code)
            }
          }
        })

        // Crear asignaciones para límites que el plan no tiene
        const missingLimits = newLimitRecords.filter(
          limit => !existingLimitIds.has(limit.id)
        )

        if (missingLimits.length > 0) {
          const assignments = missingLimits.map(limit => ({
            planId: plan.id,
            limitId: limit.id,
            value: limit.defaultValue
          }))

          await prisma.planLimitValue.createMany({
            data: assignments,
            skipDuplicates: true
          })

          assignmentsCreated += assignments.length
          console.log(`   ✅ Plan "${plan.name}": ${assignments.length} límite(s) asignado(s)`)
        }
      }

      console.log(`\n📊 Total de asignaciones creadas: ${assignmentsCreated}`)
    }

  } catch (error) {
    console.error('\n❌ Error en la sincronización de límites de planes:', error)
    throw error
  } finally {
    await prisma.$disconnect()
  }
}

// Ejecutar el script si se llama directamente
if (require.main === module) {
  syncPlanLimits()
    .then(() => {
      console.log('\n🎉 Sincronización de límites de planes completada exitosamente!')
      process.exit(0)
    })
    .catch((error) => {
      console.error('\n💥 Error en la sincronización de límites de planes:', error)
      process.exit(1)
    })
}

export { syncPlanLimits }

