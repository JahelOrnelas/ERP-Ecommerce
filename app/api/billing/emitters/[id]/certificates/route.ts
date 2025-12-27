import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest } from '@/lib/auth/session';
import { validateCertificates, isOpenSSLAvailable } from '@/lib/billing/certificates';
import { encrypt } from '@/lib/billing/encryption';
import type { EmitterResponse, ApiResponse, CertificateInfo } from '@/lib/billing/types';

/**
 * Transforma un emisor de Prisma a EmitterResponse
 */
function toEmitterResponse(emitter: {
  id: string;
  rfc: string;
  razonSocial: string;
  regimenFiscal: string;
  domicilioFiscal: string;
  noCertificado: string | null;
  certValidFrom: Date | null;
  certValidTo: Date | null;
  cerPem: string | null;
  keyPem: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}): EmitterResponse {
  return {
    id: emitter.id,
    rfc: emitter.rfc,
    razonSocial: emitter.razonSocial,
    regimenFiscal: emitter.regimenFiscal,
    domicilioFiscal: emitter.domicilioFiscal,
    noCertificado: emitter.noCertificado,
    certValidFrom: emitter.certValidFrom,
    certValidTo: emitter.certValidTo,
    hasCertificates: !!(emitter.cerPem && emitter.keyPem),
    isActive: emitter.isActive,
    createdAt: emitter.createdAt,
    updatedAt: emitter.updatedAt,
  };
}

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * POST /api/billing/emitters/[id]/certificates
 * Subir y validar certificados CER/KEY para un emisor
 * 
 * Body: multipart/form-data con:
 * - cerFile: archivo .cer
 * - keyFile: archivo .key
 * - password: contraseña del .key
 */
export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const tenant = await getTenantFromRequest(request);

    if (!tenant) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'No autenticado' },
        { status: 401 }
      );
    }

    // Verificar que OpenSSL está disponible
    if (!isOpenSSLAvailable()) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'OpenSSL no está disponible en el servidor. Contacte al administrador.' },
        { status: 500 }
      );
    }

    const { id } = await params;

    // Verificar que el emisor existe y pertenece al tenant
    const existing = await prisma.tenantEmitter.findFirst({
      where: {
        id,
        tenantId: tenant.id,
      },
    });

    if (!existing) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'Emisor no encontrado' },
        { status: 404 }
      );
    }

    // Parsear el FormData
    const formData = await request.formData();
    const cerFile = formData.get('cerFile') as File | null;
    const keyFile = formData.get('keyFile') as File | null;
    const password = formData.get('password') as string | null;

    if (!cerFile || !keyFile || !password) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'Los campos cerFile, keyFile y password son requeridos' },
        { status: 400 }
      );
    }

    // Convertir archivos a Buffer
    const cerBuffer = Buffer.from(await cerFile.arrayBuffer());
    const keyBuffer = Buffer.from(await keyFile.arrayBuffer());

    // Validar certificados
    let validation;
    try {
      validation = validateCertificates(cerBuffer, keyBuffer, password);
    } catch (error) {
      console.error('Error en validateCertificates:', error);
      return NextResponse.json<ApiResponse>(
        {
          ok: false,
          error: error instanceof Error ? error.message : 'Error al validar los certificados',
        },
        { status: 500 }
      );
    }

    if (!validation || !validation.isValid) {
      return NextResponse.json<ApiResponse>(
        {
          ok: false,
          error: validation?.error || 'Error validando certificados',
          // Incluir el código de error para que el frontend pueda mostrar mensajes específicos
          message: validation?.errorCode,
        },
        { status: 400 }
      );
    }

    // Verificar que tenemos los PEMs necesarios
    if (!validation.cerPem || !validation.keyPem) {
      return NextResponse.json<ApiResponse>(
        {
          ok: false,
          error: 'No se pudieron generar los certificados en formato PEM',
        },
        { status: 500 }
      );
    }

    // Verificar que el RFC del certificado coincida con el del emisor (si se pudo extraer)
    if (validation.certificateInfo?.rfc) {
      const certRfc = validation.certificateInfo.rfc.toUpperCase();
      const emitterRfc = existing.rfc.toUpperCase();

      if (certRfc !== emitterRfc) {
        return NextResponse.json<ApiResponse>(
          {
            ok: false,
            error: `El RFC del certificado (${certRfc}) no coincide con el RFC del emisor (${emitterRfc})`,
          },
          { status: 400 }
        );
      }
    }

    // Encriptar los certificados y la contraseña antes de guardarlos
    let encryptedCerPem: string;
    let encryptedKeyPem: string;
    let encryptedPassword: string;
    try {
      encryptedCerPem = encrypt(validation.cerPem);
      encryptedKeyPem = encrypt(validation.keyPem);
      encryptedPassword = encrypt(password); // Guardar contraseña encriptada para cancelación
    } catch (error) {
      console.error('Error encriptando certificados:', error);
      return NextResponse.json<ApiResponse>(
        {
          ok: false,
          error: 'Error al encriptar los certificados',
        },
        { status: 500 }
      );
    }

    // Actualizar el emisor con los certificados
    let emitter;
    try {
      emitter = await prisma.tenantEmitter.update({
        where: { id },
        data: {
          cerPem: encryptedCerPem,
          keyPem: encryptedKeyPem,
          keyPassword: encryptedPassword, // Guardar contraseña para uso en cancelación
          noCertificado: validation.certificateInfo?.noCertificado || null,
          certValidFrom: validation.certificateInfo?.validFrom || null,
          certValidTo: validation.certificateInfo?.validTo || null,
        },
      });
    } catch (error) {
      console.error('Error guardando certificados en la base de datos:', error);
      return NextResponse.json<ApiResponse>(
        {
          ok: false,
          error: 'Error al guardar los certificados en la base de datos',
        },
        { status: 500 }
      );
    }

    if (!validation.certificateInfo) {
      return NextResponse.json<ApiResponse>(
        {
          ok: false,
          error: 'No se pudo extraer la información del certificado',
        },
        { status: 500 }
      );
    }

    return NextResponse.json<ApiResponse<{
      emitter: EmitterResponse;
      certificateInfo: CertificateInfo;
    }>>({
      ok: true,
      data: {
        emitter: toEmitterResponse(emitter),
        certificateInfo: validation.certificateInfo,
      },
      message: 'Certificados guardados correctamente',
    });
  } catch (error) {
    console.error('Error subiendo certificados:', error);
    const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
    return NextResponse.json<ApiResponse>(
      {
        ok: false,
        error: `Error al procesar los certificados: ${errorMessage}`,
      },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/billing/emitters/[id]/certificates
 * Eliminar los certificados de un emisor
 */
export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const tenant = await getTenantFromRequest(request);

    if (!tenant) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'No autenticado' },
        { status: 401 }
      );
    }

    const { id } = await params;

    // Verificar que el emisor existe y pertenece al tenant
    const existing = await prisma.tenantEmitter.findFirst({
      where: {
        id,
        tenantId: tenant.id,
      },
    });

    if (!existing) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'Emisor no encontrado' },
        { status: 404 }
      );
    }

    // Eliminar los certificados
    const emitter = await prisma.tenantEmitter.update({
      where: { id },
      data: {
        cerPem: null,
        keyPem: null,
        keyPassword: null,
        noCertificado: null,
        certValidFrom: null,
        certValidTo: null,
      },
    });

    return NextResponse.json<ApiResponse<EmitterResponse>>({
      ok: true,
      data: toEmitterResponse(emitter),
      message: 'Certificados eliminados correctamente',
    });
  } catch (error) {
    console.error('Error eliminando certificados:', error);
    return NextResponse.json<ApiResponse>(
      { ok: false, error: 'Error al eliminar los certificados' },
      { status: 500 }
    );
  }
}

