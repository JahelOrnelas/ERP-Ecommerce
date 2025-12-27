import { prisma } from '../prisma'

/**
 * Función principal que orquesta todos los seeds para un nuevo tenant
 * @param tenantId ID del tenant recién creado
 * @param companyName Nombre de la empresa para personalizar los datos
 */
export async function seedNewTenant(tenantId: string, companyName: string) {
  console.log(`🌱 Iniciando seed para tenant ${tenantId} (${companyName})`)

  try {
    // Obtener información del tenant para crear TenantUser si hay owner
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      include: { owner: true }
    })

    // Crear sucursal principal
    const mainBranch = await createMainBranch(tenantId, companyName)

    // Crear caja principal para la sucursal principal
    await createMainCashbox(tenantId, mainBranch.id)

    // Crear cliente público general
    await createDefaultCustomer(tenantId)

    // Crear rol OWNER con todos los permisos
    await createOwnerRole(tenantId)

    // Crear TenantUser si hay un owner
    if (tenant?.owner) {
      await createTenantUser(tenantId, tenant.owner)
    }

    // Crear datos por defecto
    await createDefaultPriceList(tenantId)
    await createDefaultCategories(tenantId)
    await createDefaultCharacteristics(tenantId)
    await createDefaultProducts(tenantId)

    // Crear series de folios por defecto
    await createDefaultFolioSeries(tenantId, mainBranch.id)

    console.log(`✅ Seed completado para tenant ${tenantId}`)
  } catch (error) {
    console.error(`❌ Error en seed para tenant ${tenantId}:`, error)
    throw error
  }
}

/**
 * Crea la sucursal principal del tenant
 * @param tenantId ID del tenant
 * @param companyName Nombre de la empresa
 */
async function createMainBranch(tenantId: string, companyName: string) {
  console.log(`🏢 Creando sucursal principal para tenant ${tenantId}`)

  // Verificar que no exista ya una sucursal principal
  const existingBranch = await prisma.branch.findFirst({
    where: {
      tenantId,
      code: 'MAIN'
    }
  })

  if (existingBranch) {
    console.log(`⚠️ Sucursal principal ya existe para tenant ${tenantId}`)
    return existingBranch
  }

  const branch = await prisma.branch.create({
    data: {
      tenantId,
      name: 'Sucursal Principal',
      code: 'MAIN',
      status: 'ACTIVE',
      isDefault: true // Marcar como sucursal matriz
    }
  })

  console.log(`✅ Sucursal principal creada: ${branch.id}`)
  return branch
}

/**
 * Crea la caja principal para la sucursal principal
 * @param tenantId ID del tenant
 * @param branchId ID de la sucursal principal
 */
async function createMainCashbox(tenantId: string, branchId: string) {
  console.log(`💰 Creando caja principal para tenant ${tenantId}`)

  // Verificar que no exista ya una caja principal
  const existingCashbox = await prisma.cashbox.findFirst({
    where: {
      tenantId,
      code: 'MAIN'
    }
  })

  if (existingCashbox) {
    console.log(`⚠️ Caja principal ya existe para tenant ${tenantId}`)
    return existingCashbox
  }

  const cashbox = await prisma.cashbox.create({
    data: {
      tenantId,
      branchId,
      name: 'Caja Principal',
      code: 'MAIN',
      description: 'Caja principal de la sucursal principal',
      isDefault: true // Marcar como caja principal
    }
  })

  console.log(`✅ Caja principal creada: ${cashbox.id}`)
  return cashbox
}

/**
 * Crea el cliente "Público General" del sistema
 * @param tenantId ID del tenant
 */
async function createDefaultCustomer(tenantId: string) {
  console.log(`👥 Creando cliente público general para tenant ${tenantId}`)

  // Verificar que no exista ya el cliente público general
  const existingCustomer = await prisma.customer.findFirst({
    where: {
      tenantId,
      isSystem: true,
      name: 'PÚBLICO GENERAL'
    }
  })

  if (existingCustomer) {
    console.log(`⚠️ Cliente público general ya existe para tenant ${tenantId}`)
    return existingCustomer
  }

  const customer = await prisma.customer.create({
    data: {
      tenantId,
      name: 'PÚBLICO GENERAL',
      email: null,
      phone: null,
      taxId: 'XAXX010101000', // RFC genérico para público en general
      postalCode: '00000', // Código postal genérico
      regimenFiscal: '616', // Sin obligaciones fiscales
      usoCFDI: 'G03', // Gastos en general (uso más común para público general)
      isSystem: true // Marcar como cliente del sistema (no eliminable)
    }
  })

  console.log(`✅ Cliente público general creado: ${customer.id}`)
  return customer
}

/**
 * Crea la lista de precios por defecto "Precio Público"
 * @param tenantId ID del tenant
 */
export async function createDefaultPriceList(tenantId: string) {
  console.log(`💰 Creando lista de precios por defecto para tenant ${tenantId}`)

  // Verificar que no exista ya la lista de precios por defecto
  const existingPriceList = await prisma.priceList.findFirst({
    where: {
      tenantId,
      isDefault: true
    }
  })

  if (existingPriceList) {
    console.log(`⚠️ Lista de precios por defecto ya existe para tenant ${tenantId}`)
    return existingPriceList
  }

  const priceList = await prisma.priceList.create({
    data: {
      tenantId,
      name: 'Precio Público',
      isDefault: true,
      isActive: true
    }
  })

  console.log(`✅ Lista de precios por defecto creada: ${priceList.id}`)
  return priceList
}

/**
 * Función para crear productos por defecto (futuro)
 * @param tenantId ID del tenant
 */
export async function createDefaultProducts(tenantId: string) {
  console.log(`📦 Creando productos por defecto para tenant ${tenantId}`)

  try {
    // Verificar si ya existen productos
    const existingProducts = await prisma.product.count({ where: { tenantId } })
    if (existingProducts > 0) {
      console.log(`⚠️ Productos ya existen para tenant ${tenantId}, saltando...`)
      return
    }
    // Obtener la categoría "General"
    const generalCategory = await prisma.category.findFirst({
      where: { tenantId, slug: 'general' }
    })

    if (!generalCategory) {
      console.log(`⚠️ No se encontró categoría General para tenant ${tenantId}`)
      return
    }

    // Obtener algunas características para asignar a productos
    const years = await prisma.year.findMany({ where: { tenantId }, take: 3 })
    const brands = await prisma.brand.findMany({ where: { tenantId }, take: 3 })
    const models = await prisma.model.findMany({ where: { tenantId }, take: 3 })
    const colors = await prisma.color.findMany({ where: { tenantId }, take: 3 })
    const sizes = await prisma.size.findMany({ where: { tenantId }, take: 3 })

    const defaultProducts = [
      {
        name: 'Smartphone Premium',
        description: 'Smartphone de última generación con características avanzadas',
        sku: 'SP-001',
        price: 899.99
      },
      {
        name: 'Laptop Gaming',
        description: 'Laptop potente para gaming y trabajo profesional',
        sku: 'LG-002',
        price: 1299.99
      },
      {
        name: 'Zapatillas Deportivas',
        description: 'Zapatillas cómodas para deporte y uso diario',
        sku: 'ZD-003',
        price: 89.99
      },
      {
        name: 'Auriculares Inalámbricos',
        description: 'Auriculares con cancelación de ruido y sonido premium',
        sku: 'AI-004',
        price: 199.99
      },
      {
        name: 'Camiseta Básica',
        description: 'Camiseta de algodón 100% para uso diario',
        sku: 'CB-005',
        price: 19.99
      }
    ]

    // Obtener la lista de precios por defecto
    const defaultPriceList = await prisma.priceList.findFirst({
      where: {
        tenantId,
        isDefault: true
      }
    })

    if (!defaultPriceList) {
      console.log(`⚠️ No se encontró la lista de precios por defecto para tenant ${tenantId}`)
      return
    }

    for (const productData of defaultProducts) {
      const product = await prisma.product.create({
        data: {
          tenantId,
          name: productData.name,
          description: productData.description,
          sku: productData.sku,
          cost: productData.price * 0.6, // Asumir 40% de margen
          categoryId: generalCategory.id,
          isActive: true,
          includeOnline: true // Incluir en catálogo en línea por defecto
        }
      })

      // Crear precio en la lista por defecto
      await prisma.productPrice.create({
        data: {
          tenantId,
          productId: product.id,
          priceListId: defaultPriceList.id,
          price: productData.price
        }
      })

      // Crear stock inicial en la sucursal principal
      const mainBranch = await prisma.branch.findFirst({
        where: {
          tenantId,
          isDefault: true
        }
      })

      if (mainBranch) {
        await prisma.productStock.create({
          data: {
            tenantId,
            productId: product.id,
            branchId: mainBranch.id,
            stock: 10, // Stock inicial de ejemplo
            minStock: 5
          }
        })
      }

      // Asignar características al producto (relaciones N:M)
      if (years.length > 0) {
        await prisma.productYear.create({
          data: {
            tenantId,
            productId: product.id,
            yearId: years[0].id
          }
        })
      }

      if (brands.length > 0) {
        await prisma.productBrand.create({
          data: {
            tenantId,
            productId: product.id,
            brandId: brands[0].id
          }
        })
      }

      if (models.length > 0) {
        await prisma.productModel.create({
          data: {
            tenantId,
            productId: product.id,
            modelId: models[0].id
          }
        })
      }

      if (colors.length > 0) {
        await prisma.productColor.create({
          data: {
            tenantId,
            productId: product.id,
            colorId: colors[0].id
          }
        })
      }

      if (sizes.length > 0) {
        await prisma.productSize.create({
          data: {
            tenantId,
            productId: product.id,
            sizeId: sizes[0].id
          }
        })
      }
    }

    console.log(`✅ ${defaultProducts.length} productos por defecto creados para tenant ${tenantId}`)
  } catch (error) {
    console.error(`❌ Error creando productos por defecto:`, error)
    throw error
  }
}

/**
 * Función para crear categorías por defecto (futuro)
 * @param tenantId ID del tenant
 */
export async function createDefaultCategories(tenantId: string) {
  console.log(`📂 Creando categorías por defecto para tenant ${tenantId}`)

  try {
    // Verificar si ya existen categorías
    const existingCategories = await prisma.category.count({ where: { tenantId } })
    if (existingCategories > 0) {
      console.log(`⚠️ Categorías ya existen para tenant ${tenantId}, saltando...`)
      return
    }
    // Crear categorías principales
    const mainCategories = [
      { name: 'General', slug: 'general' },
      { name: 'Electrónicos', slug: 'electronicos' },
      { name: 'Ropa', slug: 'ropa' },
      { name: 'Hogar', slug: 'hogar' },
      { name: 'Deportes', slug: 'deportes' }
    ]

    const createdCategories = []

    for (const category of mainCategories) {
      const created = await prisma.category.create({
        data: {
          tenantId,
          name: category.name,
          slug: category.slug,
          parentId: null,
          depth: 0,
          path: category.slug,
          position: 0,
          isLeaf: false // Cambiar a false para permitir subcategorías
        }
      })
      createdCategories.push(created)
    }

    // Crear subcategorías para Electrónicos
    const electronicsCategory = createdCategories.find(c => c.slug === 'electronicos')
    if (electronicsCategory) {
      const electronicsSubcategories = [
        { name: 'Smartphones', slug: 'smartphones' },
        { name: 'Laptops', slug: 'laptops' },
        { name: 'Auriculares', slug: 'auriculares' }
      ]

      for (let i = 0; i < electronicsSubcategories.length; i++) {
        const sub = electronicsSubcategories[i]
        await prisma.category.create({
          data: {
            tenantId,
            name: sub.name,
            slug: sub.slug,
            parentId: electronicsCategory.id,
            depth: 1,
            path: `${electronicsCategory.slug}/${sub.slug}`,
            position: i,
            isLeaf: true
          }
        })
      }
    }

    // Crear subcategorías para Ropa
    const clothingCategory = createdCategories.find(c => c.slug === 'ropa')
    if (clothingCategory) {
      const clothingSubcategories = [
        { name: 'Camisetas', slug: 'camisetas' },
        { name: 'Pantalones', slug: 'pantalones' },
        { name: 'Zapatos', slug: 'zapatos' }
      ]

      for (let i = 0; i < clothingSubcategories.length; i++) {
        const sub = clothingSubcategories[i]
        await prisma.category.create({
          data: {
            tenantId,
            name: sub.name,
            slug: sub.slug,
            parentId: clothingCategory.id,
            depth: 1,
            path: `${clothingCategory.slug}/${sub.slug}`,
            position: i,
            isLeaf: true
          }
        })
      }
    }

    // Crear subcategorías para Hogar
    const homeCategory = createdCategories.find(c => c.slug === 'hogar')
    if (homeCategory) {
      const homeSubcategories = [
        { name: 'Cocina', slug: 'cocina' },
        { name: 'Dormitorio', slug: 'dormitorio' },
        { name: 'Baño', slug: 'bano' }
      ]

      for (let i = 0; i < homeSubcategories.length; i++) {
        const sub = homeSubcategories[i]
        await prisma.category.create({
          data: {
            tenantId,
            name: sub.name,
            slug: sub.slug,
            parentId: homeCategory.id,
            depth: 1,
            path: `${homeCategory.slug}/${sub.slug}`,
            position: i,
            isLeaf: true
          }
        })
      }
    }

    console.log(`✅ Categorías con jerarquías creadas para tenant ${tenantId}`)
    console.log(`   📂 ${mainCategories.length} categorías principales`)
    console.log(`   📁 9 subcategorías en 3 categorías principales`)
  } catch (error) {
    console.error(`❌ Error creando categorías por defecto:`, error)
    throw error
  }
}

/**
 * Función para crear características por defecto
 * @param tenantId ID del tenant
 */
export async function createDefaultCharacteristics(tenantId: string) {
  console.log(`🎨 Creando características por defecto para tenant ${tenantId}`)

  try {
    // Verificar si ya existen características
    const existingYears = await prisma.year.count({ where: { tenantId } })
    if (existingYears > 0) {
      console.log(`⚠️ Características ya existen para tenant ${tenantId}, saltando...`)
      return
    }

    // Crear años por defecto
    const defaultYears = ['2020', '2021', '2022', '2023', '2024']
    const createdYears = []

    for (const year of defaultYears) {
      const yearRecord = await prisma.year.create({
        data: {
          tenantId,
          value: year
        }
      })
      createdYears.push(yearRecord)
    }

    // Crear marcas por defecto
    const defaultBrands = ['Apple', 'Samsung', 'Nike', 'Adidas', 'Sony', 'LG', 'HP', 'Dell']
    const createdBrands = []

    for (const brand of defaultBrands) {
      const brandRecord = await prisma.brand.create({
        data: {
          tenantId,
          name: brand
        }
      })
      createdBrands.push(brandRecord)
    }

    // Crear modelos por defecto (asignados a marcas)
    const defaultModels = [
      { name: 'iPhone 14', brandName: 'Apple' },
      { name: 'iPhone 13', brandName: 'Apple' },
      { name: 'Galaxy S23', brandName: 'Samsung' },
      { name: 'Galaxy S22', brandName: 'Samsung' },
      { name: 'Air Max 270', brandName: 'Nike' },
      { name: 'Ultraboost 22', brandName: 'Adidas' },
      { name: 'WH-1000XM4', brandName: 'Sony' },
      { name: 'Gram 17', brandName: 'LG' }
    ]

    for (const model of defaultModels) {
      const brand = createdBrands.find(b => b.name === model.brandName)
      if (brand) {
        await prisma.model.create({
          data: {
            tenantId,
            name: model.name,
            brandId: brand.id
          }
        })
      }
    }

    // Crear colores por defecto
    const defaultColors = ['Negro', 'Blanco', 'Rojo', 'Azul', 'Verde', 'Amarillo', 'Gris', 'Rosa']

    for (const color of defaultColors) {
      await prisma.color.create({
        data: {
          tenantId,
          name: color
        }
      })
    }

    // Crear medidas por defecto
    const defaultSizes = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '28', '30', '32', '34', '36', '38']

    for (const size of defaultSizes) {
      await prisma.size.create({
        data: {
          tenantId,
          name: size
        }
      })
    }

    // Crear algunas relaciones entre años y marcas
    const yearBrandRelations = [
      { year: '2023', brands: ['Apple', 'Samsung', 'Sony'] },
      { year: '2024', brands: ['Apple', 'Samsung', 'Nike', 'Adidas'] },
      { year: '2022', brands: ['Samsung', 'LG', 'HP'] }
    ]

    for (const relation of yearBrandRelations) {
      const year = createdYears.find(y => y.value === relation.year)
      if (year) {
        for (const brandName of relation.brands) {
          const brand = createdBrands.find(b => b.name === brandName)
          if (brand) {
            await prisma.yearBrand.create({
              data: {
                tenantId,
                yearId: year.id,
                brandId: brand.id
              }
            })
          }
        }
      }
    }

    // Crear relaciones entre años y modelos
    const yearModelRelations = [
      { year: '2023', models: ['iPhone 14', 'Galaxy S23', 'WH-1000XM4'] },
      { year: '2024', models: ['iPhone 14', 'Galaxy S23', 'Air Max 270', 'Ultraboost 22'] },
      { year: '2022', models: ['iPhone 13', 'Galaxy S22', 'Gram 17'] }
    ]

    // Obtener todos los modelos creados
    const allModels = await prisma.model.findMany({
      where: { tenantId },
      include: { brand: true }
    })

    for (const relation of yearModelRelations) {
      const year = createdYears.find(y => y.value === relation.year)
      if (year) {
        for (const modelName of relation.models) {
          const model = allModels.find(m => m.name === modelName)
          if (model) {
            await prisma.yearModel.create({
              data: {
                tenantId,
                yearId: year.id,
                modelId: model.id
              }
            })
          }
        }
      }
    }

    console.log(`✅ Características por defecto creadas para tenant ${tenantId}`)
    console.log(`   📅 ${defaultYears.length} años`)
    console.log(`   🏷️ ${defaultBrands.length} marcas`)
    console.log(`   📦 ${defaultModels.length} modelos`)
    console.log(`   🎨 ${defaultColors.length} colores`)
    console.log(`   📏 ${defaultSizes.length} medidas`)
    console.log(`   🔗 ${yearBrandRelations.reduce((acc, r) => acc + r.brands.length, 0)} relaciones año-marca`)
    console.log(`   🔗 ${yearModelRelations.reduce((acc, r) => acc + r.models.length, 0)} relaciones año-modelo`)
  } catch (error) {
    console.error(`❌ Error creando características por defecto:`, error)
    throw error
  }
}

/**
 * Función para verificar si un tenant ya tiene datos iniciales
 * @param tenantId ID del tenant
 * @returns true si ya tiene datos iniciales, false si no
 */
export async function hasInitialData(tenantId: string): Promise<boolean> {
  const branchCount = await prisma.branch.count({
    where: { tenantId }
  })

  const customerCount = await prisma.customer.count({
    where: {
      tenantId,
      isSystem: true
    }
  })

  return branchCount > 0 && customerCount > 0
}

/**
 * Crea el TenantUser (espejo del owner) para el tenant
 * @param tenantId ID del tenant
 * @param owner Usuario owner
 */
async function createTenantUser(tenantId: string, owner: { id: string; email: string; displayName: string }) {
  console.log(`👥 Creando TenantUser para owner ${owner.email}`)

  try {
    // Verificar que no exista ya el TenantUser
    const existingTenantUser = await prisma.tenantUser.findFirst({
      where: {
        tenantId,
        email: owner.email
      }
    })

    if (existingTenantUser) {
      console.log(`⚠️ TenantUser ya existe para ${owner.email}, saltando...`)
      return existingTenantUser
    }

    // Crear TenantUser
    const tenantUser = await prisma.tenantUser.create({
      data: {
        tenantId,
        email: owner.email,
        displayName: owner.displayName,
        status: 'ACTIVE',
        allBranches: true // El owner tiene acceso a todas las sucursales
      }
    })

    // Obtener el rol OWNER
    const ownerRole = await prisma.tenantRole.findFirst({
      where: {
        tenantId,
        name: 'OWNER'
      }
    })

    if (ownerRole) {
      // Asignar el rol OWNER al TenantUser
      await prisma.tenantUserRole.create({
        data: {
          tenantId,
          tenantUserId: tenantUser.id,
          tenantRoleId: ownerRole.id
        }
      })
      console.log(`✅ Rol OWNER asignado al TenantUser ${tenantUser.email}`)
    }

    console.log(`✅ TenantUser creado: ${tenantUser.email}`)
    return tenantUser
  } catch (error) {
    console.error(`❌ Error creando TenantUser:`, error)
    throw error
  }
}

/**
 * Crea el rol OWNER con todos los permisos del sistema
 * @param tenantId ID del tenant
 */
async function createOwnerRole(tenantId: string) {
  console.log(`👑 Creando rol OWNER para tenant ${tenantId}`)

  // Verificar que no exista ya el rol OWNER
  const existingRole = await prisma.tenantRole.findFirst({
    where: {
      tenantId,
      name: 'OWNER'
    }
  })

  if (existingRole) {
    console.log(`⚠️ Rol OWNER ya existe para tenant ${tenantId}`)
    return existingRole
  }

  // Crear rol OWNER
  const ownerRole = await prisma.tenantRole.create({
    data: {
      tenantId,
      name: 'OWNER'
    }
  })

  console.log(`✅ Rol OWNER creado: ${ownerRole.id}`)

  // Asignar TODOS los permisos al rol OWNER
  await assignAllPermissionsToOwner(tenantId, ownerRole.id)

  return ownerRole
}

/**
 * Asigna todos los permisos disponibles al rol OWNER
 * @param tenantId ID del tenant
 * @param ownerRoleId ID del rol OWNER
 */
async function assignAllPermissionsToOwner(tenantId: string, ownerRoleId: string) {
  console.log(`🔐 Asignando todos los permisos al rol OWNER para tenant ${tenantId}`)

  try {
    // Obtener todos los permisos del sistema
    const allPermissions = await prisma.permission.findMany()

    console.log(`📋 Encontrados ${allPermissions.length} permisos en el sistema`)

    // Crear asignaciones de permisos para el rol OWNER
    const permissionAssignments = allPermissions.map(permission => ({
      tenantId,
      tenantRoleId: ownerRoleId,
      permissionId: permission.id
    }))

    // Insertar todas las asignaciones de permisos
    await prisma.tenantRolePermission.createMany({
      data: permissionAssignments,
      skipDuplicates: true // Evitar duplicados si ya existen
    })

    console.log(`✅ ${permissionAssignments.length} permisos asignados al rol OWNER`)

    // Mostrar resumen por módulo
    const modules = [...new Set(allPermissions.map(p => p.module))]
    for (const module of modules) {
      const modulePermissions = allPermissions.filter(p => p.module === module)
      console.log(`   📂 ${module}: ${modulePermissions.length} permisos`)
    }

  } catch (error) {
    console.error(`❌ Error asignando permisos al rol OWNER:`, error)
    throw error
  }
}

/**
 * Valida y asegura que el rol OWNER tenga todos los permisos disponibles
 * @param tenantId ID del tenant
 */
export async function validateOwnerRolePermissions(tenantId: string) {
  console.log(`🔍 Validando permisos del rol OWNER para tenant ${tenantId}`)

  try {
    // Buscar el rol OWNER del tenant
    const ownerRole = await prisma.tenantRole.findFirst({
      where: {
        tenantId,
        name: 'OWNER'
      },
      include: {
        permissions: {
          include: {
            permission: true
          }
        }
      }
    })

    if (!ownerRole) {
      console.log(`⚠️ Rol OWNER no encontrado para tenant ${tenantId}`)
      return false
    }

    // Obtener todos los permisos del sistema
    const allPermissions = await prisma.permission.findMany()
    const ownerPermissionIds = ownerRole.permissions.map(rp => rp.permissionId)
    const missingPermissions = allPermissions.filter(p => !ownerPermissionIds.includes(p.id))

    if (missingPermissions.length > 0) {
      console.log(`🔧 Agregando ${missingPermissions.length} permisos faltantes al rol OWNER`)

      // Agregar permisos faltantes
      const missingAssignments = missingPermissions.map(permission => ({
        tenantId,
        tenantRoleId: ownerRole.id,
        permissionId: permission.id
      }))

      await prisma.tenantRolePermission.createMany({
        data: missingAssignments,
        skipDuplicates: true
      })

      console.log(`✅ ${missingAssignments.length} permisos agregados al rol OWNER`)
    } else {
      console.log(`✅ El rol OWNER ya tiene todos los permisos (${ownerPermissionIds.length}/${allPermissions.length})`)
    }

    return true
  } catch (error) {
    console.error(`❌ Error validando permisos del rol OWNER:`, error)
    throw error
  }
}

/**
 * Crea las series de folios por defecto para un tenant
 * @param tenantId ID del tenant
 * @param branchId ID de la sucursal
 */
export async function createDefaultFolioSeries(tenantId: string, branchId: string) {
  console.log(`📋 Creando series de folios por defecto para tenant ${tenantId}`)

  // Verificar que no existan ya series
  const existingSeries = await prisma.folioSeries.findFirst({
    where: { tenantId, branchId }
  })

  if (existingSeries) {
    console.log(`⚠️ Series de folios ya existen para tenant ${tenantId}, saltando...`)
    return
  }

  const defaultSeries = [
    { module: 'SALES', serie: 'A', description: 'Serie principal de ventas' },
    { module: 'INVOICES', serie: 'FAC', description: 'Serie principal de facturas' },
    { module: 'PURCHASES', serie: 'C', description: 'Serie principal de compras' },
    { module: 'ORDERS', serie: 'P', description: 'Serie principal de pedidos' }
  ]

  for (const serieData of defaultSeries) {
    await prisma.folioSeries.create({
      data: {
        tenantId,
        branchId,
        module: serieData.module as any,
        serie: serieData.serie,
        currentNumber: 0,
        isPreferred: true,
        isActive: true,
        description: serieData.description
      }
    })
  }

  console.log(`✅ ${defaultSeries.length} series de folios creadas para tenant ${tenantId}`)
}

/**
 * Función para limpiar datos iniciales de un tenant (para testing)
 * @param tenantId ID del tenant
 */
export async function cleanupTenantData(tenantId: string) {
  console.log(`🧹 Limpiando datos del tenant ${tenantId}`)

  try {
    // Eliminar en orden correcto para respetar foreign keys
    await prisma.tenantRolePermission.deleteMany({
      where: { tenantId }
    })

    await prisma.tenantRole.deleteMany({
      where: { tenantId }
    })

    await prisma.customer.deleteMany({
      where: { tenantId }
    })

    await prisma.branch.deleteMany({
      where: { tenantId }
    })

    console.log(`✅ Datos limpiados para tenant ${tenantId}`)
  } catch (error) {
    console.error(`❌ Error limpiando datos del tenant ${tenantId}:`, error)
    throw error
  }
}
