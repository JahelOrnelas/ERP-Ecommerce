import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  console.log('🌱 Iniciando seeds...')

  // 1) Plan básico global
  const plan = await prisma.plan.upsert({
    where: { code: 'BASIC' },
    update: {},
    create: {
      code: 'BASIC',
      name: 'Plan Básico',
      features: {
        maxUsers: 5,
        maxBranches: 2,
        maxProducts: 100,
        features: ['inventory', 'sales', 'customers', 'reports']
      },
      price: 29.99,
      billingCycle: 'MONTHLY',
    },
  })
  console.log('✅ Plan básico listo:', plan.name)

  // 2) Super admins globales
  const superAdmins = [
    {
      email: 'soporte@eurekasigma.com',
      displayName: 'Jahel Dev',
    },
    {
      email: 'mreurekapps@gmail.com',
      displayName: 'Mario Davalos',
    },
  ]

  for (const adminData of superAdmins) {
    let superAdmin = await prisma.user.findUnique({ where: { email: adminData.email } })
    if (!superAdmin) {
      superAdmin = await prisma.user.create({
        data: {
          email: adminData.email,
          displayName: adminData.displayName,
          isSuperAdmin: true,
          status: 'ACTIVE',
        },
      })
      console.log('✅ Super admin creado:', superAdmin.email)
    } else {
      console.log('ℹ️ Super admin existente:', superAdmin.email)
    }
  }

  console.log('🎉 Seeds completados exitosamente!')
}

main()
  .catch((e) => {
    console.error('❌ Error en seeds:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
