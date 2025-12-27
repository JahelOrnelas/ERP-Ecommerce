import { PrismaClient } from '@prisma/client'
import { PERMISSIONS_CONFIG } from '../lib/permissions/permissions-config'

const prisma = new PrismaClient()

async function seedPermissions() {
  console.log('🌱 Iniciando seed de permisos...')

  try {
    let created = 0
    let skipped = 0

    for (const permission of PERMISSIONS_CONFIG) {
      try {
        await prisma.permission.create({
          data: permission
        })
        console.log(`✅ Permiso creado: ${permission.code}`)
        created++
      } catch (error: any) {
        if (error.code === 'P2002') {
          // Unique constraint violation - permission already exists
          console.log(`⚠️ Permiso ya existe: ${permission.code}`)
          skipped++
        } else {
          console.error(`❌ Error creando permiso ${permission.code}:`, error)
          throw error
        }
      }
    }

    console.log(`\n📊 Resumen del seed:`)
    console.log(`   ✅ Permisos creados: ${created}`)
    console.log(`   ⚠️ Permisos existentes: ${skipped}`)
    console.log(`   📝 Total procesados: ${PERMISSIONS_CONFIG.length}`)

    // Verificar que todos los permisos existen
    const totalPermissions = await prisma.permission.count()
    console.log(`\n🔍 Total de permisos en la base de datos: ${totalPermissions}`)

    // Mostrar permisos por módulo
    const modules = [...new Set(PERMISSIONS_CONFIG.map(p => p.module))]
    for (const module of modules) {
      const modulePermissions = await prisma.permission.count({
        where: { module }
      })
      console.log(`   📂 ${module}: ${modulePermissions} permisos`)
    }

  } catch (error) {
    console.error('❌ Error en seed de permisos:', error)
    throw error
  } finally {
    await prisma.$disconnect()
  }
}

// Ejecutar el seed si se llama directamente
if (require.main === module) {
  seedPermissions()
    .then(() => {
      console.log('\n🎉 Seed de permisos completado exitosamente!')
      process.exit(0)
    })
    .catch((error) => {
      console.error('\n💥 Error en seed de permisos:', error)
      process.exit(1)
    })
}

export { seedPermissions, PERMISSIONS_CONFIG as permissions }
