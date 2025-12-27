import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest } from '@/lib/auth/session';
import { validateOnlineCatalogAccess } from '@/lib/plan-limits/validate-module-access';

export async function POST(req: NextRequest) {
  try {
    // Verificar autenticación y obtener tenant
    const tenant = await getTenantFromRequest(req);

    if (!tenant) {
      return NextResponse.json(
        { error: 'No autenticado' },
        { status: 401 }
      );
    }

    const tenantId = tenant.id;

    // Validar acceso al módulo de catálogo en línea
    try {
      await validateOnlineCatalogAccess(tenantId);
    } catch (error: any) {
      return NextResponse.json(
        { error: error.message || 'El catálogo en línea no está disponible en tu plan actual' },
        { status: 403 }
      );
    }

    const { subdomain } = await req.json();

    if (!subdomain) {
      return NextResponse.json(
        { error: 'El subdominio es requerido' },
        { status: 400 }
      );
    }

    // Validar formato del subdominio
    const subdomainRegex = /^[a-z0-9][a-z0-9-]*[a-z0-9]$/;
    if (!subdomainRegex.test(subdomain)) {
      return NextResponse.json(
        { error: 'Formato de subdominio inválido' },
        { status: 400 }
      );
    }

    // Verificar si ya existe un catálogo para este tenant
    const existingCatalog = await prisma.onlineCatalog.findUnique({
      where: { tenantId }
    });

    // Si ya existe, devolverlo en lugar de dar error (permite continuar el wizard)
    if (existingCatalog) {
      return NextResponse.json({
        success: true,
        catalog: existingCatalog,
        alreadyExists: true
      });
    }

    // Verificar si el subdominio está disponible
    const subdomainTaken = await prisma.onlineCatalog.findUnique({
      where: { subdomain: subdomain.toLowerCase() }
    });

    if (subdomainTaken) {
      return NextResponse.json(
        { error: 'El subdominio no está disponible' },
        { status: 400 }
      );
    }

    // Obtener categorías hoja disponibles para selección automática
    const availableCategories = await prisma.category.findMany({
      where: {
        tenantId,
        isLeaf: true // Solo categorías hoja
      },
      take: 1,
      orderBy: { createdAt: 'asc' }
    });

    // Obtener productos disponibles para selección automática
    const availableProducts = await prisma.product.findMany({
      where: {
        tenantId,
        isActive: true
      },
      take: 4,
      orderBy: { createdAt: 'asc' }
    });

    // Crear el catálogo en línea (usando el tenant ya obtenido)
    const catalog = await prisma.onlineCatalog.create({
      data: {
        tenantId,
        subdomain: subdomain.toLowerCase(),
        isActive: true,
        onboardingCompleted: false, // El onboarding se completa cuando termine todos los pasos
        welcomeTitle: tenant.name || 'Mi Empresa',
        welcomeMessage: 'Explora nuestros productos y encuentra lo que necesitas',
        pageTitle: `${tenant.name || 'Mi Empresa'} - Catálogo en Línea`,
        featuredCategoryIds: availableCategories.length > 0 ? [availableCategories[0].id] : null,
        featuredProductIds: availableProducts.length > 0 ? availableProducts.map(p => p.id) : null
      }
    });

    return NextResponse.json({
      success: true,
      catalog
    });
  } catch (error) {
    console.error('Error activando catálogo:', error);
    return NextResponse.json(
      { error: 'Error al activar el catálogo' },
      { status: 500 }
    );
  }
}


