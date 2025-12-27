import { NextRequest, NextResponse } from 'next/server';
import { getTenantFromRequest } from '@/lib/auth/session';
import { validateCertificates, isOpenSSLAvailable } from '@/lib/billing/certificates';
import type { ApiResponse, CertificateInfo, CertificateValidationResult } from '@/lib/billing/types';

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * POST /api/billing/emitters/[id]/validate-certificates
 * Validar certificados CER/KEY sin guardarlos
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

    if (!validation) {
      return NextResponse.json<ApiResponse>(
        {
          ok: false,
          error: 'No se pudo validar los certificados',
        },
        { status: 500 }
      );
    }

    if (!validation.isValid) {
      return NextResponse.json<ApiResponse<{
        isValid: false;
        error: string;
        errorCode?: string;
      }>>({
        ok: true, // La operación de validación fue exitosa, aunque el resultado sea inválido
        data: {
          isValid: false,
          error: validation.error || 'Error validando certificados',
          errorCode: validation.errorCode,
        },
      });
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
      isValid: true;
      certificateInfo: CertificateInfo;
    }>>({
      ok: true,
      data: {
        isValid: true,
        certificateInfo: validation.certificateInfo,
      },
    });
  } catch (error) {
    console.error('Error validando certificados:', error);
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

