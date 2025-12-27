import { PrismaClient } from '@prisma/client'
import { generateSecurityKey } from '../lib/auth/otp'

const prisma = new PrismaClient()

/**
 * Script para generar claves de seguridad para todos los tenants existentes
 * que no tengan una clave asignada
 * 
 * Ejecutar después de la migración:
 * npx tsx scripts/generate-security-keys-for-existing-tenants.ts
 */
async function main() {
  console.log('🔑 Generando claves de seguridad para tenants existentes...\n')

  // Obtener todos los tenants sin clave de seguridad
  const tenantsWithoutKey = await prisma.tenant.findMany({
    where: {
      securityKey: null
    },
    select: {
      id: true,
      name: true,
      owner: {
        select: {
          email: true,
          displayName: true
        }
      }
    }
  })

  if (tenantsWithoutKey.length === 0) {
    console.log('✅ Todos los tenants ya tienen una clave de seguridad asignada.')
    return
  }

  console.log(`📊 Encontrados ${tenantsWithoutKey.length} tenant(s) sin clave de seguridad.\n`)

  let successCount = 0
  let errorCount = 0

  for (const tenant of tenantsWithoutKey) {
    try {
      // Generar clave única
      let securityKey = generateSecurityKey()

      // Verificar unicidad (aunque es muy raro que se repita)
      let existingTenant = await prisma.tenant.findUnique({
        where: { securityKey },
        select: { id: true }
      })

      let attempts = 0
      while (existingTenant && attempts < 10) {
        securityKey = generateSecurityKey()
        existingTenant = await prisma.tenant.findUnique({
          where: { securityKey },
          select: { id: true }
        })
        attempts++
      }

      if (attempts >= 10) {
        throw new Error('No se pudo generar una clave única después de 10 intentos')
      }

      // Actualizar tenant
      await prisma.tenant.update({
        where: { id: tenant.id },
        data: { securityKey }
      })

      successCount++
      console.log(`✅ ${tenant.name} (${tenant.owner?.email || 'Sin owner'})`)
      console.log(`   Clave: ${securityKey}\n`)
    } catch (error) {
      errorCount++
      console.error(`❌ Error generando clave para ${tenant.name}:`, error)
    }
  }

  console.log('\n📈 Resumen:')
  console.log(`   ✅ Exitosos: ${successCount}`)
  console.log(`   ❌ Errores: ${errorCount}`)
  console.log(`   📊 Total: ${tenantsWithoutKey.length}`)
}

main()
  .catch((error) => {
    console.error('Error en el script:', error)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
