import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';
import sharp from 'sharp';
import { getTenantFromRequest } from '@/lib/auth/session';

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_SIZE_MB = 5;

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
      return NextResponse.json({ error: 'Tipo de archivo no permitido. Solo se permiten JPG, PNG y WebP' }, { status: 400 });
    }

    // Validar tamaño
    const fileSizeMB = file.size / (1024 * 1024);
    if (fileSizeMB > MAX_SIZE_MB) {
      return NextResponse.json(
        { error: `La imagen no debe exceder ${MAX_SIZE_MB}MB` },
        { status: 413 }
      );
    }

    const tenantDir = path.join(process.cwd(), 'public', 'uploads', 'support', tenant.id);
    await fs.mkdir(tenantDir, { recursive: true });

    const fileExt = path.extname(file.name) || '.jpg';
    const fileName = `${Date.now()}${fileExt}`;
    const filePath = path.join(tenantDir, fileName);

    let buffer = Buffer.from(await file.arrayBuffer());

    // Comprimir imagen si es necesario
    try {
      const compressedBuffer = await sharp(buffer)
        .resize(1920, 1920, {
          fit: 'inside',
          withoutEnlargement: true
        })
        .jpeg({ quality: 85 })
        .toBuffer();

      buffer = compressedBuffer;
    } catch (compressionError) {
      // Si falla la compresión, usar el buffer original
      console.warn('Error comprimiendo imagen de soporte:', compressionError);
    }

    await fs.writeFile(filePath, buffer);

    const relativeUrl = `/uploads/support/${tenant.id}/${fileName}`;

    return NextResponse.json({ url: relativeUrl });
  } catch (error) {
    console.error('Error al subir imagen de soporte:', error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}
