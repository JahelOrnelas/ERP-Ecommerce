import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';
import sharp from 'sharp';
import { getTenantFromRequest } from '@/lib/auth/session';
import { getLimitValue, calculateStorageUsage } from '@/lib/plan-limits/check-limits';

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export async function POST(request: NextRequest) {
  try {
    const tenant = await getTenantFromRequest(request);
    if (!tenant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get('file');

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: 'Archivo no proporcionado' }, { status: 400 });
    }

    if (!ACCEPTED_TYPES.includes(file.type)) {
      return NextResponse.json({ error: 'Tipo de archivo no permitido' }, { status: 400 });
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

    const tenantDir = path.join(process.cwd(), 'public', 'uploads', 'categorias', tenant.id);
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
          .resize(1920, 1920, { // Max dimensions
            fit: 'inside',
            withoutEnlargement: true
          })
          .jpeg({ quality: 80 }) // Comprimir a JPEG con calidad 80%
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

    const relativeUrl = `/uploads/categorias/${tenant.id}/${fileName}`;

    return NextResponse.json({ url: relativeUrl });
  } catch (error) {
    console.error('Error al subir imagen de categoría:', error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}

