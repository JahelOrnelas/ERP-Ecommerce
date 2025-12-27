import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTenantFromRequest, requirePermission } from '@/lib/auth/session';
import { validateBillingAccess } from '@/lib/plan-limits/validate-module-access';
import { decrypt } from '@/lib/billing/encryption';
import { cancelarCfdi } from '@/lib/billing/pac-facturalo';
import { getStampAvailability, consumeStamp } from '@/lib/billing/stamp-limits';
import type { CancelInvoiceRequest, InvoiceResponse, ApiResponse, CancelacionMotivo } from '@/lib/billing/types';

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * POST /api/billing/invoices/[id]/cancel
 * Cancelar una factura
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

    // Validar acceso al módulo de facturación
    try {
      await validateBillingAccess(tenant.id);
    } catch (error: any) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: error.message || 'El módulo de facturación no está disponible en tu plan actual' },
        { status: 403 }
      );
    }

    // Validar permiso para cancelar facturas
    const permissionError = await requirePermission(request, 'BILLING_CANCEL');
    if (permissionError) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: permissionError.error },
        { status: permissionError.status }
      );
    }

    const { id } = await params;
    const body: CancelInvoiceRequest = await request.json();

    // Validar motivo
    const validMotivos: CancelacionMotivo[] = ['01', '02', '03', '04'];
    if (!body.motivo || !validMotivos.includes(body.motivo)) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'El motivo de cancelación debe ser 01, 02, 03 o 04' },
        { status: 400 }
      );
    }

    // Si motivo es '01', se requiere folioSustitucion
    if (body.motivo === '01' && !body.folioSustitucion) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'El motivo 01 requiere un folio de sustitución (UUID de la factura que sustituye)' },
        { status: 400 }
      );
    }

    // Obtener la factura
    const invoice = await prisma.invoice.findFirst({
      where: {
        id,
        tenantId: tenant.id,
      },
      include: {
        emitter: true,
      },
    });

    if (!invoice) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'Factura no encontrada' },
        { status: 404 }
      );
    }

    // Verificar que no esté ya cancelada
    if (invoice.status === 'CANCELLED') {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'La factura ya está cancelada' },
        { status: 400 }
      );
    }

    // Obtener configuración de billing
    const billingConfig = await prisma.tenantBillingConfig.findUnique({
      where: { tenantId: tenant.id },
    });

    // Obtener API Key global del entorno
    const pacApiKey = process.env.FACTURALO_API_KEY;
    if (!pacApiKey) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'No hay API key del PAC configurada en el servidor' },
        { status: 500 }
      );
    }

    // Verificar que el emisor tenga certificados
    if (!invoice.emitter.cerPem || !invoice.emitter.keyPem) {
      return NextResponse.json<ApiResponse>(
        { ok: false, error: 'El emisor no tiene certificados CSD configurados' },
        { status: 400 }
      );
    }

    // Verificar que tenga la contraseña guardada (requerida por el PAC para cancelación)
    if (!invoice.emitter.keyPassword) {
      return NextResponse.json<ApiResponse>(
        {
          ok: false,
          error: 'No se encuentra la contraseña del certificado. Por favor, vuelva a subir los certificados con su contraseña para poder realizar cancelaciones.'
        },
        { status: 400 }
      );
    }

    // Verificar disponibilidad de timbres antes de cancelar (FacturaloPlus cobra un timbre por cancelación)
    const stampAvailability = await getStampAvailability(tenant.id);
    if (!stampAvailability.hasStamps) {
      return NextResponse.json<ApiResponse>(
        {
          ok: false,
          error: stampAvailability.message || 'No tienes timbres disponibles para realizar la cancelación. Compra un paquete de timbres para continuar.'
        },
        { status: 403 }
      );
    }

    // Desencriptar certificados y contraseña
    const cerPem = decrypt(invoice.emitter.cerPem);
    const keyPem = decrypt(invoice.emitter.keyPem);
    const keyPassword = decrypt(invoice.emitter.keyPassword);
    // pacApiKey ya obtenida del entorno arriba

    // Cancelar el CFDI
    const cancelResult = await cancelarCfdi({
      apikey: pacApiKey,
      keyPem,
      cerPem,
      keyPassword,
      uuid: invoice.uuid,
      rfcEmisor: invoice.emitter.rfc,
      rfcReceptor: invoice.rfcReceptor,
      total: invoice.total.toString(),
      motivo: body.motivo,
      folioSustitucion: body.folioSustitucion,
    });

    if (!cancelResult.ok) {
      // cancelResult.error ya contiene el mensaje específico extraído del PAC
      let errorMessage = cancelResult.error || 'Error al cancelar el CFDI';

      // Si el error indica que el UUID no existe, es probablemente porque estamos en modo desarrollo/demo
      // con facturas ficticias que no están realmente registradas en el SAT
      if (errorMessage.toLowerCase().includes('uuid') && errorMessage.toLowerCase().includes('no existe')) {
        errorMessage = 'No se puede cancelar esta factura porque el UUID no existe en el SAT. Esto es normal en modo desarrollo/demo cuando se usan facturas de prueba que no están realmente registradas en el SAT. Para probar la cancelación, use facturas timbradas en producción con certificados válidos.';
      }

      return NextResponse.json<ApiResponse>(
        {
          ok: false,
          error: errorMessage,
          message: cancelResult.errorCode,
        },
        { status: 400 }
      );
    }

    // Actualizar la factura en la base de datos
    const updatedInvoice = await prisma.invoice.update({
      where: { id },
      data: {
        status: 'CANCELLED',
        cancelledAt: new Date(),
        cancelMotivo: body.motivo,
        cancelAcuse: cancelResult.acuse || null, // Guardar el XML del acuse de cancelación
      },
    });

    // Consumir un timbre por la cancelación exitosa (FacturaloPlus cobra un timbre por cancelación)
    const consumeResult = await consumeStamp(tenant.id, invoice.id);
    if (!consumeResult.ok) {
      // Log del error pero no fallamos la cancelación porque ya fue exitosa en el PAC
      // El usuario ya fue cobrado por FacturaloPlus, así que registramos el consumo aunque falle
      console.error('[CANCEL] Error consuming stamp after cancellation:', consumeResult.error);
      // Nota: En este caso, la cancelación ya fue exitosa en el PAC y el usuario ya fue cobrado,
      // pero no pudimos registrar el consumo en nuestro sistema. Esto debería ser raro y requiere atención.
    }

    // Si la factura tenía una venta asociada, desmarcarla como facturada
    if (invoice.saleId) {
      await prisma.sale.update({
        where: { id: invoice.saleId },
        data: { isInvoiced: false },
      });
    }

    const response: InvoiceResponse = {
      id: updatedInvoice.id,
      uuid: updatedInvoice.uuid,
      serie: updatedInvoice.serie,
      folio: updatedInvoice.folio,
      tipoComprobante: updatedInvoice.tipoComprobante,
      rfcReceptor: updatedInvoice.rfcReceptor,
      nombreReceptor: updatedInvoice.nombreReceptor,
      total: updatedInvoice.total.toString(),
      status: updatedInvoice.status,
      createdAt: updatedInvoice.createdAt,
      cancelledAt: updatedInvoice.cancelledAt,
      cancelMotivo: updatedInvoice.cancelMotivo,
      cancelAcuse: updatedInvoice.cancelAcuse,
    };

    return NextResponse.json<ApiResponse<InvoiceResponse>>({
      ok: true,
      data: response,
      message: 'Factura cancelada correctamente',
    });
  } catch (error) {
    console.error('Error cancelando factura:', error);
    return NextResponse.json<ApiResponse>(
      { ok: false, error: 'Error al cancelar la factura' },
      { status: 500 }
    );
  }
}

