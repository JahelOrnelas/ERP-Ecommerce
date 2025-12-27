import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest } from '@/lib/auth/session';
import { validateOnlineCatalogAccess } from '@/lib/plan-limits/validate-module-access';
import { getDefaultBranch } from '@/lib/auth/branch-context';
import { promises as fs } from 'fs';
import path from 'path';

// GET - Obtener configuración del catálogo
export async function GET(req: NextRequest) {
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

    // Obtener catálogo
    const catalog = await prisma.onlineCatalog.findUnique({
      where: { tenantId },
      include: {
        stockBranch: {
          select: {
            id: true,
            name: true,
            code: true,
          }
        }
      }
    });

    if (!catalog) {
      return NextResponse.json(
        { error: 'No existe un catálogo en línea' },
        { status: 404 }
      );
    }

    // Si no hay sucursal configurada, obtener la por defecto
    let effectiveStockBranchId = catalog.stockBranchId;
    let stockBranch = catalog.stockBranch;

    if (!effectiveStockBranchId) {
      const defaultBranch = await getDefaultBranch(tenantId);
      if (defaultBranch) {
        effectiveStockBranchId = defaultBranch.id;
        stockBranch = {
          id: defaultBranch.id,
          name: defaultBranch.name,
          code: defaultBranch.code,
        };
      }
    }

    // Los campos JSON ya vienen parseados desde Prisma
    return NextResponse.json({ 
      catalog: {
        ...catalog,
        stockBranch,
        effectiveStockBranchId, // ID efectivo (configurado o por defecto)
      }
    });
  } catch (error) {
    console.error('Error obteniendo configuración:', error);
    return NextResponse.json(
      { error: 'Error al obtener la configuración' },
      { status: 500 }
    );
  }
}

// PUT - Actualizar configuración del catálogo
export async function PUT(req: NextRequest) {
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
    const data = await req.json();

    // Verificar que el catálogo existe
    const existingCatalog = await prisma.onlineCatalog.findUnique({
      where: { tenantId }
    });

    if (!existingCatalog) {
      return NextResponse.json(
        { error: 'No existe un catálogo en línea' },
        { status: 404 }
      );
    }

    // Función para limpiar valores que podrían ser objetos de evento React
    const cleanValue = (value: any): string | null => {
      if (typeof value === 'string') return value;
      if (value && typeof value === 'object' && value.target && typeof value.target.value === 'string') {
        return value.target.value;
      }
      return null;
    };

    // Función para eliminar archivo del storage si es una URL local
    const deleteFileIfLocal = async (url: string | null | undefined) => {
      if (!url || typeof url !== 'string') return;
      
      // Solo eliminar archivos locales (que empiezan con /uploads/)
      if (url.startsWith('/uploads/catalog-banners/')) {
        try {
          const filePath = path.join(process.cwd(), 'public', url);
          
          // Verificar que el archivo pertenece al tenant
          if (filePath.includes(tenantId)) {
            await fs.unlink(filePath);
            console.log(`Archivo eliminado del storage: ${url}`);
          }
        } catch (fileError: any) {
          // Si el archivo no existe, continuar (puede haber sido eliminado manualmente)
          if (fileError.code !== 'ENOENT') {
            console.error('Error al eliminar archivo del storage:', fileError);
            // No fallar si no se puede eliminar el archivo, pero registrar el error
          }
        }
      }
    };

    // Detectar y eliminar archivos que ya no están en uso
    // 1. Banner principal (bannerUrl)
    const oldBannerUrl = existingCatalog.bannerUrl;
    const newBannerUrl = data.bannerUrl === '' || data.bannerUrl === null || data.bannerUrl === undefined 
      ? null 
      : (data.bannerUrl || existingCatalog.bannerUrl);
    
    if (oldBannerUrl && oldBannerUrl !== newBannerUrl) {
      await deleteFileIfLocal(oldBannerUrl);
    }

    // 2. Logo (logoUrl)
    const oldLogoUrl = existingCatalog.logoUrl;
    const newLogoUrl = data.logoUrl === '' || data.logoUrl === null || data.logoUrl === undefined 
      ? null 
      : (data.logoUrl || existingCatalog.logoUrl);
    
    if (oldLogoUrl && oldLogoUrl !== newLogoUrl) {
      await deleteFileIfLocal(oldLogoUrl);
    }

    // 3. Favicon (faviconUrl)
    const oldFaviconUrl = existingCatalog.faviconUrl;
    // Limpiar el valor primero si es necesario (para manejar objetos de evento React)
    const cleanedFaviconUrl = cleanValue(data.faviconUrl);
    const newFaviconUrl = cleanedFaviconUrl === '' || cleanedFaviconUrl === null || cleanedFaviconUrl === undefined || data.faviconUrl === '' || data.faviconUrl === null || data.faviconUrl === undefined
      ? null 
      : (cleanedFaviconUrl || data.faviconUrl || existingCatalog.faviconUrl);
    
    if (oldFaviconUrl && oldFaviconUrl !== newFaviconUrl) {
      await deleteFileIfLocal(oldFaviconUrl);
    }

    // 4. Imágenes del slider (bannerImages)
    const oldBannerImages = Array.isArray(existingCatalog.bannerImages) 
      ? existingCatalog.bannerImages 
      : [];
    const newBannerImages = data.bannerImages !== undefined
      ? (Array.isArray(data.bannerImages) && data.bannerImages.length > 0 ? data.bannerImages : [])
      : oldBannerImages;

    // Encontrar imágenes que se eliminaron
    const deletedImages = oldBannerImages.filter(
      (oldImage: string) => !newBannerImages.includes(oldImage)
    );

    // Eliminar archivos del storage para las imágenes eliminadas
    for (const deletedImage of deletedImages) {
      await deleteFileIfLocal(deletedImage);
    }

    // Validar stockBranchId si se proporciona
    if (data.stockBranchId !== undefined && data.stockBranchId !== null && data.stockBranchId !== '') {
      // Verificar que la sucursal existe y pertenece al tenant
      const branch = await prisma.branch.findFirst({
        where: {
          id: data.stockBranchId,
          tenantId,
          status: 'ACTIVE',
        },
      });

      if (!branch) {
        return NextResponse.json(
          { error: 'La sucursal especificada no existe o no está activa' },
          { status: 400 }
        );
      }
    }

    // Validar lowStockThreshold si se proporciona
    if (data.lowStockThreshold !== undefined) {
      const threshold = parseInt(data.lowStockThreshold, 10);
      if (isNaN(threshold) || threshold < 1) {
        return NextResponse.json(
          { error: 'El umbral de stock bajo debe ser un número mayor a 0' },
          { status: 400 }
        );
      }
    }

    // Preparar datos para actualización, manejando campos JSON correctamente
    const updateData: any = {
      isActive: data.isActive ?? existingCatalog.isActive,
      onboardingCompleted: data.onboardingCompleted !== undefined ? data.onboardingCompleted : existingCatalog.onboardingCompleted,
      primaryColor: data.primaryColor ?? existingCatalog.primaryColor,
      secondaryColor: data.secondaryColor ?? existingCatalog.secondaryColor,
      logoUrl: newLogoUrl,
      bannerUrl: newBannerUrl,
      welcomeTitle: data.welcomeTitle ?? existingCatalog.welcomeTitle,
      welcomeMessage: data.welcomeMessage ?? existingCatalog.welcomeMessage,
      contactPhone: data.contactPhone ?? existingCatalog.contactPhone,
      contactEmail: data.contactEmail ?? existingCatalog.contactEmail,
      contactAddress: cleanValue(data.contactAddress) ?? existingCatalog.contactAddress,
      socialFacebook: data.socialFacebook ?? existingCatalog.socialFacebook,
      socialInstagram: data.socialInstagram ?? existingCatalog.socialInstagram,
      socialWhatsapp: data.socialWhatsapp ?? existingCatalog.socialWhatsapp,
      faviconUrl: newFaviconUrl,
      pageTitle: cleanValue(data.pageTitle) ?? existingCatalog.pageTitle,
    };

    // Agregar campos de stock si se proporcionan
    if (data.stockBranchId !== undefined) {
      updateData.stockBranchId = data.stockBranchId === '' || data.stockBranchId === null 
        ? null 
        : data.stockBranchId;
    }
    if (data.lowStockThreshold !== undefined) {
      updateData.lowStockThreshold = parseInt(data.lowStockThreshold, 10);
    } else {
      // Mantener el valor actual si no se proporciona
      updateData.lowStockThreshold = existingCatalog.lowStockThreshold ?? 5;
    }
    if (data.stockBranchId === undefined) {
      // Mantener el valor actual si no se proporciona
      updateData.stockBranchId = existingCatalog.stockBranchId;
    }

    // Manejar campos JSON correctamente
    if (data.bannerImages !== undefined) {
      updateData.bannerImages = Array.isArray(data.bannerImages) && data.bannerImages.length > 0
        ? data.bannerImages
        : null;
    } else {
      updateData.bannerImages = existingCatalog.bannerImages;
    }

    if (data.featuredCategoryIds !== undefined) {
      updateData.featuredCategoryIds = Array.isArray(data.featuredCategoryIds) && data.featuredCategoryIds.length > 0
        ? data.featuredCategoryIds
        : null;
    } else {
      updateData.featuredCategoryIds = existingCatalog.featuredCategoryIds;
    }

    if (data.featuredProductIds !== undefined) {
      updateData.featuredProductIds = Array.isArray(data.featuredProductIds) && data.featuredProductIds.length > 0
        ? data.featuredProductIds
        : null;
    } else {
      updateData.featuredProductIds = existingCatalog.featuredProductIds;
    }

    // Actualizar catálogo
    const catalog = await prisma.onlineCatalog.update({
      where: { tenantId },
      data: updateData,
      include: {
        stockBranch: {
          select: {
            id: true,
            name: true,
            code: true,
          }
        }
      }
    });

    // Obtener sucursal efectiva (configurada o por defecto)
    let effectiveStockBranchId = catalog.stockBranchId;
    let stockBranch = catalog.stockBranch;

    if (!effectiveStockBranchId) {
      const defaultBranch = await getDefaultBranch(tenantId);
      if (defaultBranch) {
        effectiveStockBranchId = defaultBranch.id;
        stockBranch = {
          id: defaultBranch.id,
          name: defaultBranch.name,
          code: defaultBranch.code,
        };
      }
    }

    return NextResponse.json({
      success: true,
      catalog: {
        ...catalog,
        stockBranch,
        effectiveStockBranchId,
      }
    });
  } catch (error) {
    console.error('Error actualizando configuración:', error);
    return NextResponse.json(
      { error: 'Error al actualizar la configuración' },
      { status: 500 }
    );
  }
}


