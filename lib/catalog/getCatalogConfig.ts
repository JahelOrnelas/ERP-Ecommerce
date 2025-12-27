import { prisma } from '@/lib/prisma';

export interface CatalogConfigBasic {
  primaryColor: string;
  secondaryColor: string;
  logoUrl: string | null;
  welcomeTitle: string | null;
}

export async function getCatalogConfig(subdomain: string): Promise<CatalogConfigBasic> {
  // Buscar solo la configuración básica del catálogo (muy rápido)
  const catalog = await prisma.onlineCatalog.findUnique({
    where: { subdomain: subdomain.toLowerCase() },
    select: {
      primaryColor: true,
      secondaryColor: true,
      logoUrl: true,
      welcomeTitle: true,
      isActive: true
    }
  });

  if (!catalog) {
    throw new Error('Catálogo no encontrado');
  }

  if (!catalog.isActive) {
    throw new Error('Catálogo no activo');
  }

  return {
    primaryColor: catalog.primaryColor,
    secondaryColor: catalog.secondaryColor,
    logoUrl: catalog.logoUrl,
    welcomeTitle: catalog.welcomeTitle
  };
}

