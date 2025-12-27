import { PrismaClient } from '@prisma/client';
import { createDefaultFolioSeries } from '../lib/tenant/tenant-seeds';

const prisma = new PrismaClient();

/**
 * Script para migrar tenants existentes y agregarles series de folios por defecto
 * si no las tienen.
 * 
 * Uso:
 *   npx tsx scripts/migrate-folio-series.ts
 * 
 * O para un tenant específico:
 *   npx tsx scripts/migrate-folio-series.ts --tenant-id=<ID>
 */
async function main() {
  console.log('🚀 Iniciando migración de series de folios...\n');

  // Obtener tenant ID desde argumentos si se proporciona
  const args = process.argv.slice(2);
  const tenantIdArg = args.find(arg => arg.startsWith('--tenant-id='));
  const specificTenantId = tenantIdArg ? tenantIdArg.split('=')[1] : null;

  try {
    let tenants;
    
    if (specificTenantId) {
      // Migrar solo un tenant específico
      const tenant = await prisma.tenant.findUnique({
        where: { id: specificTenantId },
        include: { branches: true }
      });
      
      if (!tenant) {
        console.error(`❌ Tenant con ID ${specificTenantId} no encontrado`);
        process.exit(1);
      }
      
      tenants = [tenant];
      console.log(`📋 Migrando tenant específico: ${tenant.name} (${tenant.id})\n`);
    } else {
      // Migrar todos los tenants
      tenants = await prisma.tenant.findMany({
        include: { branches: true },
        orderBy: { createdAt: 'asc' }
      });
      console.log(`📋 Encontrados ${tenants.length} tenants para migrar\n`);
    }

    let totalProcessed = 0;
    let totalCreated = 0;
    let totalSkipped = 0;
    let totalErrors = 0;

    for (const tenant of tenants) {
      console.log(`\n📦 Procesando tenant: ${tenant.name} (${tenant.id})`);
      
      if (!tenant.branches || tenant.branches.length === 0) {
        console.log(`  ⚠️  Tenant sin sucursales, saltando...`);
        totalSkipped++;
        continue;
      }

      for (const branch of tenant.branches) {
        try {
          // Verificar si ya tiene series para esta sucursal
          const existingSeries = await prisma.folioSeries.findFirst({
            where: {
              tenantId: tenant.id,
              branchId: branch.id
            }
          });

          if (existingSeries) {
            console.log(`  ✓ Sucursal "${branch.name}" ya tiene series, saltando...`);
            totalSkipped++;
            continue;
          }

          // Crear series por defecto
          console.log(`  🔧 Creando series para sucursal "${branch.name}" (${branch.code})...`);
          await createDefaultFolioSeries(tenant.id, branch.id);
          console.log(`  ✅ Series creadas para sucursal "${branch.name}"`);
          totalCreated++;
        } catch (error) {
          console.error(`  ❌ Error al crear series para sucursal "${branch.name}":`, error);
          totalErrors++;
        }
      }

      totalProcessed++;
    }

    console.log('\n' + '='.repeat(60));
    console.log('📊 Resumen de migración:');
    console.log('='.repeat(60));
    console.log(`✅ Tenants procesados: ${totalProcessed}`);
    console.log(`🆕 Series creadas: ${totalCreated}`);
    console.log(`⏭️  Sucursales saltadas (ya tenían series): ${totalSkipped}`);
    console.log(`❌ Errores: ${totalErrors}`);
    console.log('='.repeat(60));

    if (totalErrors === 0) {
      console.log('\n🎉 Migración completada exitosamente!');
    } else {
      console.log('\n⚠️  Migración completada con algunos errores. Revisa los logs arriba.');
    }
  } catch (error) {
    console.error('\n❌ Error fatal en la migración:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main()
  .catch((error) => {
    console.error('Error no manejado:', error);
    process.exit(1);
  });

