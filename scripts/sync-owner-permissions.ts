import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

/**
 * Sincroniza todos los permisos faltantes al rol OWNER de todos los tenants
 * Este script detecta automáticamente qué permisos nuevos existen y los añade
 * al rol OWNER sin importar de qué módulo sean.
 */
async function syncOwnerPermissions() {
  console.log('🔄 Sincronizando permisos del rol OWNER para todos los tenants...\n')

  try {
    // Obtener todos los permisos del sistema
    const allPermissions = await prisma.permission.findMany({
      orderBy: [
        { module: 'asc' },
        { code: 'asc' }
      ]
    })

    console.log(`📋 Total de permisos en el sistema: ${allPermissions.length}`)

    // Agrupar permisos por módulo para mostrar resumen
    const permissionsByModule = allPermissions.reduce((acc, perm) => {
      if (!acc[perm.module]) {
        acc[perm.module] = []
      }
      acc[perm.module].push(perm)
      return acc
    }, {} as Record<string, typeof allPermissions>)

    console.log('\n📂 Permisos por módulo:')
    for (const [module, perms] of Object.entries(permissionsByModule)) {
      console.log(`   ${module}: ${perms.length} permisos`)
    }

    // Obtener todos los roles OWNER de todos los tenants
    const ownerRoles = await prisma.tenantRole.findMany({
      where: {
        name: 'OWNER'
      },
      include: {
        tenant: true,
        permissions: {
          include: {
            permission: true
          }
        }
      }
    })

    console.log(`\n👥 Roles OWNER encontrados: ${ownerRoles.length}`)

    if (ownerRoles.length === 0) {
      console.log('⚠️  No se encontraron roles OWNER. Nada que sincronizar.')
      return
    }

    let totalAssigned = 0
    let totalSkipped = 0
    const tenantsProcessed: Array<{ tenantName: string; assigned: number; skipped: number }> = []

    // Para cada rol OWNER, detectar y asignar permisos faltantes
    for (const role of ownerRoles) {
      const tenantName = role.tenant.name
      console.log(`\n🔧 Procesando tenant: ${tenantName} (${role.tenantId})`)

      // Obtener IDs de permisos ya asignados al rol OWNER
      const assignedPermissionIds = new Set(
        role.permissions.map(rp => rp.permissionId)
      )

      // Detectar permisos faltantes
      const missingPermissions = allPermissions.filter(
        perm => !assignedPermissionIds.has(perm.id)
      )

      console.log(`   📊 Permisos actuales: ${assignedPermissionIds.size}/${allPermissions.length}`)
      console.log(`   🔍 Permisos faltantes: ${missingPermissions.length}`)

      if (missingPermissions.length === 0) {
        console.log(`   ✅ El rol OWNER ya tiene todos los permisos`)
        tenantsProcessed.push({
          tenantName,
          assigned: 0,
          skipped: 0
        })
        continue
      }

      // Mostrar qué permisos se van a agregar (agrupados por módulo)
      const missingByModule = missingPermissions.reduce((acc, perm) => {
        if (!acc[perm.module]) {
          acc[perm.module] = []
        }
        acc[perm.module].push(perm)
        return acc
      }, {} as Record<string, typeof missingPermissions>)

      console.log(`   📝 Permisos a agregar por módulo:`)
      for (const [module, perms] of Object.entries(missingByModule)) {
        console.log(`      ${module}: ${perms.length} permisos`)
        perms.forEach(perm => {
          console.log(`         - ${perm.code}: ${perm.name}`)
        })
      }

      // Crear asignaciones de permisos faltantes
      const permissionAssignments = missingPermissions.map(permission => ({
        tenantId: role.tenantId,
        tenantRoleId: role.id,
        permissionId: permission.id
      }))

      // Insertar todas las asignaciones de permisos faltantes
      try {
        await prisma.tenantRolePermission.createMany({
          data: permissionAssignments,
          skipDuplicates: true // Evitar duplicados si ya existen
        })

        console.log(`   ✅ ${permissionAssignments.length} permisos agregados exitosamente`)
        totalAssigned += permissionAssignments.length

        tenantsProcessed.push({
          tenantName,
          assigned: permissionAssignments.length,
          skipped: 0
        })

      } catch (error: any) {
        console.error(`   ❌ Error agregando permisos:`, error.message)
        throw error
      }
    }

    // Resumen final
    console.log(`\n📊 Resumen de la sincronización:`)
    console.log(`   ✅ Total de permisos asignados: ${totalAssigned}`)
    console.log(`   ⚠️  Total de permisos ya existentes: ${totalSkipped}`)
    console.log(`   📝 Total de tenants procesados: ${tenantsProcessed.length}`)

    console.log(`\n📋 Detalle por tenant:`)
    for (const tenant of tenantsProcessed) {
      if (tenant.assigned > 0) {
        console.log(`   ✅ ${tenant.tenantName}: ${tenant.assigned} permisos agregados`)
      } else {
        console.log(`   ✓ ${tenant.tenantName}: ya tenía todos los permisos`)
      }
    }

    // Verificación final
    console.log(`\n🔍 Verificación final:`)
    for (const role of ownerRoles) {
      const finalCount = await prisma.tenantRolePermission.count({
        where: {
          tenantRoleId: role.id
        }
      })
      const percentage = ((finalCount / allPermissions.length) * 100).toFixed(1)
      console.log(`   📂 ${role.tenant.name}: ${finalCount}/${allPermissions.length} permisos (${percentage}%)`)
    }

  } catch (error) {
    console.error('\n❌ Error en la sincronización de permisos:', error)
    throw error
  } finally {
    await prisma.$disconnect()
  }
}

// Ejecutar el script si se llama directamente
if (require.main === module) {
  syncOwnerPermissions()
    .then(() => {
      console.log('\n🎉 Sincronización de permisos del rol OWNER completada exitosamente!')
      process.exit(0)
    })
    .catch((error) => {
      console.error('\n💥 Error en la sincronización de permisos:', error)
      process.exit(1)
    })
}

export { syncOwnerPermissions }

