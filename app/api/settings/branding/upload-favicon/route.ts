import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';
import { getTenantFromRequest } from '@/lib/auth/session';
import sharp from 'sharp';

const MAX_FILE_SIZE_MB = 1;
const ACCEPTED_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/x-icon', 'image/vnd.microsoft.icon', 'image/svg+xml'];
const ACCEPTED_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.ico', '.svg'];

export async function POST(request: NextRequest) {
  try {
    const tenant = await getTenantFromRequest(request);

    if (!tenant) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get('file');

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: 'Archivo no proporcionado' }, { status: 400 });
    }

    const fileExtension = path.extname(file.name).toLowerCase();
    const isValidType = ACCEPTED_TYPES.includes(file.type);
    const isValidExtension = ACCEPTED_EXTENSIONS.includes(fileExtension);

    if (!isValidType && !isValidExtension) {
      return NextResponse.json(
        {
          error: `Formato no soportado. Tipos permitidos: ${ACCEPTED_EXTENSIONS.join(', ')}`
        },
        { status: 400 }
      );
    }

    const fileSizeMB = file.size / (1024 * 1024);
    if (fileSizeMB > MAX_FILE_SIZE_MB) {
      return NextResponse.json(
        { error: `El archivo supera el tamaño máximo de ${MAX_FILE_SIZE_MB}MB` },
        { status: 400 }
      );
    }

    const tenantDir = path.join(process.cwd(), 'public', 'uploads', 'branding', tenant.id);
    await fs.mkdir(tenantDir, { recursive: true });

    const timestamp = Date.now();
    const sanitizedExtension = isValidExtension ? fileExtension : '.png';
    const fileName = `favicon-${timestamp}${sanitizedExtension}`;
    const filePath = path.join(tenantDir, fileName);

    let buffer = Buffer.from(await file.arrayBuffer());

    // Si es SVG o ICO, guardarlo directamente sin procesar
    if (fileExtension === '.svg' || file.type === 'image/svg+xml' || fileExtension === '.ico' || file.type === 'image/x-icon' || file.type === 'image/vnd.microsoft.icon') {
      await fs.writeFile(filePath, buffer);
    } else {
      // Para otros formatos, convertir a PNG 32x32 (tamaño estándar de favicon)
      try {
        buffer = await sharp(buffer)
          .resize(32, 32, {
            fit: 'cover'
          })
          .png()
          .toBuffer();
      } catch (sharpError) {
        // Si sharp falla, guardar el archivo original
        console.warn('Error procesando favicon con sharp, guardando original:', sharpError);
      }
      await fs.writeFile(filePath, buffer);
    }

    const relativeUrl = `/uploads/branding/${tenant.id}/${fileName}`;

    return NextResponse.json({
      success: true,
      url: relativeUrl,
      fileName
    });
  } catch (error) {
    console.error('Error al subir favicon de branding:', error);
    return NextResponse.json({ error: 'Error al subir el favicon' }, { status: 500 });
  }
}

