import { prisma } from '@/lib/prisma';
import { FolioModule } from '@prisma/client';

/**
 * Obtiene el siguiente folio para un módulo específico
 * @param tenantId ID del tenant
 * @param branchId ID de la sucursal
 * @param module Módulo (SALES, INVOICES, PURCHASES, ORDERS)
 * @param serieId ID de la serie específica (opcional, usa la preferida si no se especifica)
 * @returns Objeto con serie, folio y folio completo (serie-folio)
 */
export async function getNextFolio(
  tenantId: string,
  branchId: string,
  module: FolioModule,
  serieId?: string
): Promise<{ serie: string; folio: string; fullFolio: string }> {
  // Obtener serie (la especificada o la preferida)
  const folioSeries = serieId
    ? await prisma.folioSeries.findUnique({ where: { id: serieId } })
    : await prisma.folioSeries.findFirst({
        where: {
          tenantId,
          branchId,
          module,
          isPreferred: true,
          isActive: true
        }
      });

  if (!folioSeries) {
    throw new Error(`No se encontró serie activa para ${module} en la sucursal especificada`);
  }

  // Incrementar número de forma atómica
  const updated = await prisma.folioSeries.update({
    where: { id: folioSeries.id },
    data: { currentNumber: { increment: 1 } }
  });

  const folio = String(updated.currentNumber);
  const fullFolio = `${updated.serie}-${folio}`;

  return { serie: updated.serie, folio, fullFolio };
}

/**
 * Reinicia el consecutivo de una serie
 * @param serieId ID de la serie
 * @param newStartNumber Nuevo número inicial (por defecto 0)
 */
export async function resetSerieConsecutive(
  serieId: string,
  newStartNumber: number = 0
): Promise<void> {
  await prisma.folioSeries.update({
    where: { id: serieId },
    data: { currentNumber: newStartNumber }
  });
}

/**
 * Establece una serie como preferida para un módulo/sucursal
 * @param tenantId ID del tenant
 * @param branchId ID de la sucursal
 * @param module Módulo
 * @param serieId ID de la serie a marcar como preferida
 */
export async function setPreferredSerie(
  tenantId: string,
  branchId: string,
  module: FolioModule,
  serieId: string
): Promise<void> {
  // Desmarcar todas las series del módulo como no preferidas
  await prisma.folioSeries.updateMany({
    where: { tenantId, branchId, module },
    data: { isPreferred: false }
  });

  // Marcar la serie seleccionada como preferida
  await prisma.folioSeries.update({
    where: { id: serieId },
    data: { isPreferred: true }
  });
}

/**
 * Lista las series de un tenant/sucursal para un módulo específico
 * @param tenantId ID del tenant
 * @param branchId ID de la sucursal (opcional, si no se especifica lista todas)
 * @param module Módulo (opcional, si no se especifica lista todos)
 * @returns Array de series
 */
export async function listSeries(
  tenantId: string,
  branchId?: string,
  module?: FolioModule
) {
  const where: any = { tenantId };
  
  if (branchId !== undefined) {
    where.branchId = branchId;
  }
  
  if (module) {
    where.module = module;
  }

  return await prisma.folioSeries.findMany({
    where,
    include: {
      branch: {
        select: {
          id: true,
          name: true,
          code: true
        }
      }
    },
    orderBy: [
      { module: 'asc' },
      { isPreferred: 'desc' },
      { serie: 'asc' }
    ]
  });
}

/**
 * Crea una nueva serie
 * @param data Datos de la serie
 * @returns Serie creada
 */
export async function createSerie(data: {
  tenantId: string;
  branchId: string;
  module: FolioModule;
  serie: string;
  description?: string;
  currentNumber?: number;
  isPreferred?: boolean;
  isActive?: boolean;
}) {
  // Validar que no exista una serie con el mismo nombre en la misma sucursal/módulo
  const existing = await prisma.folioSeries.findFirst({
    where: {
      tenantId: data.tenantId,
      branchId: data.branchId,
      module: data.module,
      serie: data.serie
    }
  });

  if (existing) {
    throw new Error(`Ya existe una serie "${data.serie}" para ${data.module} en esta sucursal`);
  }

  // Si se marca como preferida, desmarcar las demás
  if (data.isPreferred) {
    await prisma.folioSeries.updateMany({
      where: {
        tenantId: data.tenantId,
        branchId: data.branchId,
        module: data.module
      },
      data: { isPreferred: false }
    });
  }

  return await prisma.folioSeries.create({
    data: {
      tenantId: data.tenantId,
      branchId: data.branchId,
      module: data.module,
      serie: data.serie,
      description: data.description,
      currentNumber: data.currentNumber ?? 0,
      isPreferred: data.isPreferred ?? false,
      isActive: data.isActive ?? true
    },
    include: {
      branch: {
        select: {
          id: true,
          name: true,
          code: true
        }
      }
    }
  });
}

/**
 * Actualiza una serie existente
 * @param serieId ID de la serie
 * @param data Datos a actualizar
 * @returns Serie actualizada
 */
export async function updateSerie(
  serieId: string,
  data: {
    description?: string;
    isPreferred?: boolean;
    isActive?: boolean;
  }
) {
  const serie = await prisma.folioSeries.findUnique({
    where: { id: serieId }
  });

  if (!serie) {
    throw new Error('Serie no encontrada');
  }

  // Si se marca como preferida, desmarcar las demás
  if (data.isPreferred) {
    await prisma.folioSeries.updateMany({
      where: {
        tenantId: serie.tenantId,
        branchId: serie.branchId,
        module: serie.module,
        id: { not: serieId }
      },
      data: { isPreferred: false }
    });
  }

  return await prisma.folioSeries.update({
    where: { id: serieId },
    data,
    include: {
      branch: {
        select: {
          id: true,
          name: true,
          code: true
        }
      }
    }
  });
}

/**
 * Elimina una serie
 * @param serieId ID de la serie
 */
export async function deleteSerie(serieId: string): Promise<void> {
  const serie = await prisma.folioSeries.findUnique({
    where: { id: serieId }
  });

  if (!serie) {
    throw new Error('Serie no encontrada');
  }

  // Validar que no se haya usado (currentNumber > 0)
  if (serie.currentNumber > 0) {
    throw new Error('No se puede eliminar una serie que ya tiene folios generados');
  }

  await prisma.folioSeries.delete({
    where: { id: serieId }
  });
}

/**
 * Obtiene una serie por ID
 * @param serieId ID de la serie
 * @returns Serie encontrada
 */
export async function getSerieById(serieId: string) {
  return await prisma.folioSeries.findUnique({
    where: { id: serieId },
    include: {
      branch: {
        select: {
          id: true,
          name: true,
          code: true
        }
      }
    }
  });
}

