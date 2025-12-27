import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ subdomain: string }> }
) {
  try {
    const { subdomain } = await params;
    const { searchParams } = new URL(req.url);

    const yearId = searchParams.get('yearId');
    const brandId = searchParams.get('brandId');

    // Buscar el catálogo por subdominio
    const catalog = await prisma.onlineCatalog.findUnique({
      where: { subdomain: subdomain.toLowerCase() },
      select: { tenantId: true, isActive: true }
    });

    if (!catalog || !catalog.isActive) {
      return NextResponse.json(
        { error: 'Catálogo no encontrado o no activo' },
        { status: 404 }
      );
    }

    const tenantId = catalog.tenantId;

    // Caso 1: Sin filtros - devolver todas las características
    if (!yearId && !brandId) {
      const [years, brands, models, colors, sizes] = await Promise.all([
        // Años con conteo de productos
        prisma.year.findMany({
          where: { tenantId },
          select: {
            id: true,
            value: true,
            _count: {
              select: {
                productYears: {
                  where: {
                    product: {
                      isActive: true,
                      includeOnline: true,
                      deletedAt: null
                    }
                  }
                }
              }
            }
          },
          orderBy: { value: 'desc' }
        }),
        // Marcas con conteo de productos
        prisma.brand.findMany({
          where: { tenantId },
          select: {
            id: true,
            name: true,
            _count: {
              select: {
                productBrands: {
                  where: {
                    product: {
                      isActive: true,
                      includeOnline: true,
                      deletedAt: null
                    }
                  }
                }
              }
            }
          },
          orderBy: { name: 'asc' }
        }),
        // Modelos con conteo de productos
        prisma.model.findMany({
          where: { tenantId },
          select: {
            id: true,
            name: true,
            brandId: true,
            _count: {
              select: {
                productModels: {
                  where: {
                    product: {
                      isActive: true,
                      includeOnline: true,
                      deletedAt: null
                    }
                  }
                }
              }
            }
          },
          orderBy: { name: 'asc' }
        }),
        // Colores con conteo de productos
        prisma.color.findMany({
          where: { tenantId },
          select: {
            id: true,
            name: true,
            _count: {
              select: {
                productColors: {
                  where: {
                    product: {
                      isActive: true,
                      includeOnline: true,
                      deletedAt: null
                    }
                  }
                }
              }
            }
          },
          orderBy: { name: 'asc' }
        }),
        // Tamaños con conteo de productos
        prisma.size.findMany({
          where: { tenantId },
          select: {
            id: true,
            name: true,
            _count: {
              select: {
                productSizes: {
                  where: {
                    product: {
                      isActive: true,
                      includeOnline: true,
                      deletedAt: null
                    }
                  }
                }
              }
            }
          },
          orderBy: { name: 'asc' }
        })
      ]);

      return NextResponse.json({
        years: years.map(y => ({
          id: y.id,
          value: y.value,
          productCount: y._count.productYears
        })),
        brands: brands.map(b => ({
          id: b.id,
          name: b.name,
          productCount: b._count.productBrands
        })),
        models: models.map(m => ({
          id: m.id,
          name: m.name,
          brandId: m.brandId,
          productCount: m._count.productModels
        })),
        colors: colors.map(c => ({
          id: c.id,
          name: c.name,
          productCount: c._count.productColors
        })),
        sizes: sizes.map(s => ({
          id: s.id,
          name: s.name,
          productCount: s._count.productSizes
        }))
      });
    }

    // Caso 2: Con yearId - devolver marcas filtradas por año
    if (yearId && !brandId) {
      // Obtener marcas asociadas al año mediante la tabla YearBrand
      const yearBrands = await prisma.yearBrand.findMany({
        where: {
          tenantId,
          yearId
        },
        include: {
          brand: {
            include: {
              _count: {
                select: {
                  productBrands: {
                    where: {
                      product: {
                        isActive: true,
                        includeOnline: true,
                        deletedAt: null,
                        productYears: {
                          some: { yearId }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      });

      // También obtener todas las marcas que no tienen relación con años
      // (productos con marca pero sin año especificado)
      const allBrands = await prisma.brand.findMany({
        where: { tenantId },
        select: {
          id: true,
          name: true,
          _count: {
            select: {
              productBrands: {
                where: {
                  product: {
                    isActive: true,
                    includeOnline: true,
                    deletedAt: null,
                    productYears: {
                      none: {} // Productos sin año
                    }
                  }
                }
              }
            }
          }
        }
      });

      // Combinar resultados: marcas del año + marcas sin año
      const brandsMap = new Map();

      yearBrands.forEach(yb => {
        brandsMap.set(yb.brand.id, {
          id: yb.brand.id,
          name: yb.brand.name,
          productCount: yb.brand._count.productBrands,
          hasRelation: true
        });
      });

      allBrands.forEach(b => {
        if (!brandsMap.has(b.id) && b._count.productBrands > 0) {
          brandsMap.set(b.id, {
            id: b.id,
            name: b.name,
            productCount: b._count.productBrands,
            hasRelation: false
          });
        }
      });

      const brands = Array.from(brandsMap.values()).sort((a, b) =>
        a.name.localeCompare(b.name)
      );

      return NextResponse.json({ brands });
    }

    // Caso 3: Con yearId y brandId - devolver modelos filtrados
    if (yearId && brandId) {
      // Obtener modelos asociados al año mediante YearModel
      const yearModels = await prisma.yearModel.findMany({
        where: {
          tenantId,
          yearId
        },
        include: {
          model: {
            include: {
              _count: {
                select: {
                  productModels: {
                    where: {
                      product: {
                        isActive: true,
                        includeOnline: true,
                        deletedAt: null,
                        productYears: {
                          some: { yearId }
                        },
                        productBrands: {
                          some: { brandId }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      });

      // Filtrar modelos por marca después de obtener los datos
      const filteredYearModels = yearModels.filter(ym =>
        ym.model && (ym.model.brandId === brandId || ym.model.brandId === null)
      );

      // También obtener modelos sin relación con años
      const modelsWithoutYear = await prisma.model.findMany({
        where: {
          tenantId,
          OR: [
            { brandId },
            { brandId: null }
          ]
        },
        select: {
          id: true,
          name: true,
          brandId: true,
          _count: {
            select: {
              productModels: {
                where: {
                  product: {
                    isActive: true,
                    includeOnline: true,
                    deletedAt: null,
                    productYears: {
                      none: {}
                    },
                    productBrands: {
                      some: { brandId }
                    }
                  }
                }
              }
            }
          }
        }
      });

      // Combinar resultados
      const modelsMap = new Map();

      filteredYearModels.forEach(ym => {
        if (ym.model) {
          modelsMap.set(ym.model.id, {
            id: ym.model.id,
            name: ym.model.name,
            brandId: ym.model.brandId,
            productCount: ym.model._count.productModels,
            hasRelation: true
          });
        }
      });

      modelsWithoutYear.forEach(m => {
        if (!modelsMap.has(m.id) && m._count.productModels > 0) {
          modelsMap.set(m.id, {
            id: m.id,
            name: m.name,
            brandId: m.brandId,
            productCount: m._count.productModels,
            hasRelation: false
          });
        }
      });

      const models = Array.from(modelsMap.values()).sort((a, b) =>
        a.name.localeCompare(b.name)
      );

      return NextResponse.json({ models });
    }

    return NextResponse.json({ error: 'Parámetros inválidos' }, { status: 400 });

  } catch (error) {
    console.error('Error en characteristics:', error);
    return NextResponse.json(
      { error: 'Error al obtener características' },
      { status: 500 }
    );
  }
}

