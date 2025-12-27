import { NextRequest, NextResponse } from 'next/server';
import { getTenantFromRequest } from '@/lib/auth/session';
import { promises as fs } from 'fs';
import path from 'path';
import sharp from 'sharp';
import { getLimitValue, calculateStorageUsage } from '@/lib/plan-limits/check-limits';
import { validateOnlineCatalogAccess } from '@/lib/plan-limits/validate-module-access';

const ACCEPTED_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/bmp',
  'image/tiff'
];

export async function POST(request: NextRequest) {
  try {
    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    // Validar acceso al módulo de catálogo en línea
    try {
      await validateOnlineCatalogAccess(tenant.id);
    } catch (error: any) {
      return NextResponse.json(
        { error: error.message || 'El catálogo en línea no está disponible en tu plan actual' },
        { status: 403 }
      );
    }

    const formData = await request.formData();
    const file = formData.get('file');

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: 'Archivo no proporcionado' }, { status: 400 });
    }

    // Debug: Log del tipo de archivo recibido
    console.log('Tipo de archivo recibido:', file.type);
    console.log('Nombre del archivo:', file.name);

    // Validar por MIME type o por extensión
    const fileExtension = path.extname(file.name).toLowerCase();
    const validExtensions = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp', '.tiff'];

    const isValidMimeType = ACCEPTED_TYPES.includes(file.type);
    const isValidExtension = validExtensions.includes(fileExtension);

    if (!isValidMimeType && !isValidExtension) {
      return NextResponse.json({
        error: `Tipo de archivo no permitido. Tipo recibido: ${file.type}, Extensión: ${fileExtension}. Tipos permitidos: ${ACCEPTED_TYPES.join(', ')}`
      }, { status: 400 });
    }

    // Obtener límites del plan
    const maxImageSizeMB = Number(await getLimitValue(tenant.id, 'MAX_IMAGE_SIZE_MB')) || 5;
    const maxStorageMB = Number(await getLimitValue(tenant.id, 'MAX_STORAGE_MB')) || 100;

    // Validar almacenamiento total
    const currentStorageMB = await calculateStorageUsage(tenant.id);
    const estimatedNewImageSizeMB = file.size / (1024 * 1024);
    
    if (currentStorageMB + estimatedNewImageSizeMB > maxStorageMB) {
      return NextResponse.json(
        { error: `Has alcanzado el límite de almacenamiento de tu plan (${maxStorageMB}MB). Elimina imágenes o actualiza tu plan.` },
        { status: 507 }
      );
    }

    // Crear directorio específico para el tenant
    const tenantDir = path.join(process.cwd(), 'public', 'uploads', 'catalog-banners', tenant.id);
    await fs.mkdir(tenantDir, { recursive: true });

    const fileExt = path.extname(file.name) || '.jpg';
    const fileName = `${Date.now()}${fileExt}`;
    const filePath = path.join(tenantDir, fileName);

    let buffer = Buffer.from(await file.arrayBuffer());
    let fileSizeMB = buffer.length / (1024 * 1024);

    // Si el archivo excede el límite, intentar comprimir
    if (fileSizeMB > maxImageSizeMB) {
      try {
        // Comprimir imagen con sharp
        const compressedBuffer = await sharp(buffer)
          .resize(2560, 1440, { // Max dimensions para banners
            fit: 'inside',
            withoutEnlargement: true
          })
          .jpeg({ quality: 85 }) // Calidad ligeramente superior para banners
          .toBuffer();

        const compressedSizeMB = compressedBuffer.length / (1024 * 1024);

        // Si después de comprimir sigue siendo muy grande, rechazar
        if (compressedSizeMB > maxImageSizeMB) {
          return NextResponse.json(
            { error: `La imagen es demasiado grande para tu plan (máximo ${maxImageSizeMB}MB). Intenta con una imagen más pequeña.` },
            { status: 413 }
          );
        }

        buffer = compressedBuffer;
        fileSizeMB = compressedSizeMB;
      } catch (compressionError) {
        console.error('Error comprimiendo imagen:', compressionError);
        return NextResponse.json(
          { error: `La imagen es demasiado grande (máximo ${maxImageSizeMB}MB)` },
          { status: 413 }
        );
      }
    }

    await fs.writeFile(filePath, buffer);

    const relativeUrl = `/uploads/catalog-banners/${tenant.id}/${fileName}`;

    return NextResponse.json({
      success: true,
      url: relativeUrl,
      fileName: fileName
    });
  } catch (error) {
    console.error('Error al subir imagen del banner:', error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}
