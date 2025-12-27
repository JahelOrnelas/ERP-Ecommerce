/**
 * Script de migración para agregar datos fiscales a todos los clientes
 * "PÚBLICO GENERAL" de todos los tenants en producción
 * 
 * Uso:
 *   npx tsx scripts/migrate-public-customers-billing.ts
 * 
 * O con ts-node:
 *   npx ts-node scripts/migrate-public-customers-billing.ts
 */

import { prisma } from '../lib/prisma';

async function migratePublicCustomersBilling() {
  console.log('🚀 Iniciando migración de datos fiscales para clientes PÚBLICO GENERAL...\n');

  try {
    // Buscar todos los clientes "PÚBLICO GENERAL" de todos los tenants
    const publicCustomers = await prisma.customer.findMany({
      where: {
        isSystem: true,
        name: 'PÚBLICO GENERAL',
      },
      select: {
        id: true,
        tenantId: true,
        name: true,
        taxId: true,
        postalCode: true,
        regimenFiscal: true,
        usoCFDI: true,
      },
    });

    console.log(`📊 Encontrados ${publicCustomers.length} clientes PÚBLICO GENERAL\n`);

    if (publicCustomers.length === 0) {
      console.log('✅ No hay clientes PÚBLICO GENERAL para actualizar');
      return;
    }

    let updated = 0;
    let skipped = 0;
    let errors = 0;

    // Datos fiscales por defecto para público general
    const defaultBillingData = {
      taxId: 'XAXX010101000', // RFC genérico para público en general
      postalCode: '00000', // Código postal genérico
      regimenFiscal: '616', // Sin obligaciones fiscales
      usoCFDI: 'G03', // Gastos en general
    };

    for (const customer of publicCustomers) {
      try {
        // Verificar si ya tiene todos los datos fiscales
        const hasAllData =
          customer.taxId === defaultBillingData.taxId &&
          customer.postalCode === defaultBillingData.postalCode &&
          customer.regimenFiscal === defaultBillingData.regimenFiscal &&
          customer.usoCFDI === defaultBillingData.usoCFDI;

        if (hasAllData) {
          console.log(`⏭️  Cliente ${customer.id} (tenant: ${customer.tenantId}) ya tiene todos los datos fiscales`);
          skipped++;
          continue;
        }

        // Actualizar el cliente con los datos fiscales
        await prisma.customer.update({
          where: { id: customer.id },
          data: {
            taxId: customer.taxId || defaultBillingData.taxId,
            postalCode: customer.postalCode || defaultBillingData.postalCode,
            regimenFiscal: customer.regimenFiscal || defaultBillingData.regimenFiscal,
            usoCFDI: customer.usoCFDI || defaultBillingData.usoCFDI,
          },
        });

        console.log(`✅ Actualizado cliente ${customer.id} (tenant: ${customer.tenantId})`);
        updated++;
      } catch (error) {
        console.error(`❌ Error actualizando cliente ${customer.id}:`, error);
        errors++;
      }
    }

    console.log('\n📈 Resumen de migración:');
    console.log(`   ✅ Actualizados: ${updated}`);
    console.log(`   ⏭️  Omitidos (ya tenían datos): ${skipped}`);
    console.log(`   ❌ Errores: ${errors}`);
    console.log(`   📊 Total procesados: ${publicCustomers.length}\n`);

    if (errors === 0) {
      console.log('✅ Migración completada exitosamente');
    } else {
      console.log(`⚠️  Migración completada con ${errors} error(es)`);
    }
  } catch (error) {
    console.error('❌ Error fatal en la migración:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

// Ejecutar la migración
migratePublicCustomersBilling()
  .then(() => {
    console.log('\n✨ Script finalizado');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n💥 Error fatal:', error);
    process.exit(1);
  });

