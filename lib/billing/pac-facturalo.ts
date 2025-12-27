/**
 * Servicio de comunicación con el PAC FacturaloPlus
 * Adaptado de invoice-api/src/services/facturaloService.js
 */

import type {
  TimbradoResponse,
  CancelacionResponse,
  CancelacionMotivo,
  Cfdi,
} from './types';

const FACTURALO_API_BASE = (
  process.env.FACTURALO_API_BASE || 'https://dev.facturaloplus.com'
).replace(/\/$/, '');

/**
 * Convierte un objeto a URLSearchParams para envío x-www-form-urlencoded
 */
function toUrlEncoded(body: Record<string, string | undefined>): URLSearchParams {
  const params = new URLSearchParams();
  Object.entries(body).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      params.append(key, String(value));
    }
  });
  return params;
}

/**
 * Codifica un string UTF-8 a Base64
 */
function utf8ToBase64(str: string): string {
  return Buffer.from(str, 'utf8').toString('base64');
}

/**
 * Realiza una llamada al API de FacturaloPlus
 */
async function callFacturalo(
  path: string,
  form: URLSearchParams
): Promise<unknown> {
  const url = `${FACTURALO_API_BASE}${path}`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: form.toString(),
  });

  if (!response.ok) {
    const errorText = await response.text();
    let errorData: unknown;
    try {
      errorData = JSON.parse(errorText);
    } catch {
      errorData = errorText;
    }
    throw {
      status: response.status,
      data: errorData,
    };
  }

  return response.json();
}

export interface TimbrarParams {
  apikey: string;
  cfdi: Cfdi;
  keyPem: string;
  cerPem: string;
  noCertificado: string;
}

/**
 * Timbra un CFDI usando FacturaloPlus
 * @param params Parámetros de timbrado
 * @returns Respuesta del timbrado
 */
export async function timbrarCfdi(params: TimbrarParams): Promise<TimbradoResponse> {
  const { apikey, cfdi, keyPem, cerPem, noCertificado } = params;

  if (!apikey) {
    return {
      ok: false,
      error: 'API key del PAC no configurada',
      errorCode: 'PAC_API_KEY_MISSING',
    };
  }

  // Inyectar NoCertificado en el comprobante
  const cfdiWithCert = {
    ...cfdi,
    Comprobante: {
      ...cfdi.Comprobante,
      NoCertificado: noCertificado,
    },
  };

  const jsonRaw = JSON.stringify(cfdiWithCert);
  const jsonB64 = utf8ToBase64(jsonRaw);

  const formPayload = {
    apikey,
    jsonB64,
    keyPEM: keyPem,
    cerPEM: cerPem,
  };

  try {
    const data = await callFacturalo(
      '/api/rest/servicio/timbrarJSON',
      toUrlEncoded(formPayload)
    ) as Record<string, unknown>;

    // Extraer XML y UUID de la respuesta
    const xmlCandidate = (
      data.xml ||
      data.xmlCFDI ||
      data.cfdi ||
      data.CFDI ||
      data.XML ||
      data.data
    ) as string | undefined;

    let xmlString: string | undefined;
    let xmlBase64: string | undefined;

    if (xmlCandidate) {
      const s = String(xmlCandidate);
      const maybeB64 = /^[A-Za-z0-9+/=\r\n]+$/.test(s) && !s.trim().startsWith('<');

      if (!maybeB64) {
        xmlString = s;
        xmlBase64 = Buffer.from(s, 'utf8').toString('base64');
      } else {
        try {
          const decoded = Buffer.from(s, 'base64').toString('utf8');
          if (decoded.startsWith('<')) {
            xmlString = decoded;
            xmlBase64 = s.replace(/\r?\n/g, '');
          } else {
            xmlString = s;
            xmlBase64 = s.replace(/\r?\n/g, '');
          }
        } catch {
          xmlString = s;
          xmlBase64 = Buffer.from(s, 'utf8').toString('base64');
        }
      }
    }

    // Extraer UUID
    let uuid = (
      data.uuid ||
      data.UUID ||
      (data.tfd as Record<string, unknown>)?.UUID ||
      (data.timbre as Record<string, unknown>)?.uuid
    ) as string | undefined;

    if (!uuid && xmlString) {
      const match = xmlString.match(/TimbreFiscalDigital[^>]*\bUUID="([^"]+)"/);
      if (match) {
        uuid = match[1];
      }
    }

    if (!uuid) {
      return {
        ok: false,
        error: 'No se pudo obtener el UUID del CFDI timbrado',
        errorCode: 'PAC_NO_UUID',
        pacResponse: data,
      };
    }

    return {
      ok: true,
      uuid,
      xmlBase64,
      xmlString,
      pacResponse: data,
    };
  } catch (err: unknown) {
    const error = err as { status?: number; data?: unknown; message?: string };
    console.error('[PAC FacturaloPlus] Error en timbrado:', error);

    return {
      ok: false,
      error: extractErrorMessage(error.data) || error.message || 'Error desconocido del PAC',
      errorCode: `PAC_ERROR_${error.status || 500}`,
      pacResponse: error.data,
    };
  }
}

export interface CancelarParams {
  apikey: string;
  keyPem: string;
  cerPem: string;
  keyPassword?: string; // Contraseña de la llave privada (requerida por el PAC)
  uuid: string;
  rfcEmisor: string;
  rfcReceptor: string;
  total: string;
  motivo: CancelacionMotivo;
  folioSustitucion?: string;
}

/**
 * Cancela un CFDI usando FacturaloPlus
 * @param params Parámetros de cancelación
 * @returns Respuesta de la cancelación
 */
export async function cancelarCfdi(params: CancelarParams): Promise<CancelacionResponse> {
  const {
    apikey,
    keyPem,
    cerPem,
    keyPassword = '',
    uuid,
    rfcEmisor,
    rfcReceptor,
    total,
    motivo,
    folioSustitucion,
  } = params;

  if (!apikey) {
    return {
      ok: false,
      error: 'API key del PAC no configurada',
      errorCode: 'PAC_API_KEY_MISSING',
    };
  }

  // Validar que si motivo es '01', se requiere folioSustitucion
  if (motivo === '01' && !folioSustitucion) {
    return {
      ok: false,
      error: 'El motivo 01 requiere un folio de sustitución',
      errorCode: 'CANCEL_FOLIO_REQUIRED',
    };
  }

  // FacturaloPlus espera los certificados en base64
  // Extraer solo el contenido base64 del PEM (sin headers BEGIN/END)
  const extractPemBase64 = (pem: string): string => {
    // Remover headers y footers PEM, y todos los espacios en blanco
    return pem
      .replace(/-----BEGIN[^-]+-----/g, '')
      .replace(/-----END[^-]+-----/g, '')
      .replace(/\s/g, '');
  };

  // Convertir PEM a base64 (solo el contenido)
  const cerCSDBase64 = extractPemBase64(cerPem);
  const keyCSDBase64 = extractPemBase64(keyPem);

  const formPayload = {
    apikey,
    keyCSD: keyCSDBase64,
    cerCSD: cerCSDBase64,
    passCSD: keyPassword || '', // Contraseña de la llave privada (requerida por FacturaloPlus)
    uuid,
    rfcEmisor,
    rfcReceptor,
    total: String(total),
    motivo,
    folioSustitucion: folioSustitucion || '',
  };

  try {
    const data = await callFacturalo(
      '/api/rest/servicio/cancelar2',
      toUrlEncoded(formPayload)
    ) as Record<string, unknown>;

    // Verificar respuesta exitosa
    const status = (
      data.status ||
      data.Status ||
      data.estatus ||
      data.Estatus
    ) as string | undefined;

    const acuse = (
      data.acuse ||
      data.Acuse ||
      data.acuseXML ||
      data.xml
    ) as string | undefined;

    // FacturaloPlus puede devolver diferentes formatos de respuesta exitosa
    const isSuccess =
      status?.toLowerCase().includes('cancelado') ||
      status?.toLowerCase().includes('proceso') ||
      status?.toLowerCase().includes('211') || // Código de cancelación aceptada
      status?.toLowerCase().includes('201') ||
      data.codigo === '201' ||
      data.codigo === '211';

    if (!isSuccess) {
      // Extraer mensaje específico del PAC
      const errorMessage = extractErrorMessage(data) || status || 'Error desconocido en cancelación';

      return {
        ok: false,
        error: errorMessage,
        errorCode: 'PAC_CANCEL_REJECTED',
        status,
        pacResponse: data,
      };
    }

    return {
      ok: true,
      uuid,
      status: status || 'Procesando',
      acuse,
      pacResponse: data,
    };
  } catch (err: unknown) {
    const error = err as { status?: number; data?: unknown; message?: string };
    console.error('[PAC FacturaloPlus] Error en cancelación:', error);

    return {
      ok: false,
      error: extractErrorMessage(error.data) || error.message || 'Error desconocido del PAC',
      errorCode: `PAC_ERROR_${error.status || 500}`,
      pacResponse: error.data,
    };
  }
}

/**
 * Extrae un mensaje de error legible de la respuesta del PAC
 */
function extractErrorMessage(data: unknown): string | undefined {
  if (!data) return undefined;

  if (typeof data === 'string') {
    return data;
  }

  if (typeof data === 'object') {
    const obj = data as Record<string, unknown>;
    // Buscar mensajes de error en diferentes campos comunes del PAC
    return (
      obj.mensaje ||
      obj.Mensaje ||
      obj.message ||
      obj.Message ||
      obj.error ||
      obj.Error ||
      obj.descripcion ||
      obj.Descripcion ||
      obj.detalle ||
      obj.Detalle ||
      obj.detail ||
      obj.Detail ||
      obj.motivo ||
      obj.Motivo ||
      obj.causa ||
      obj.Causa
    ) as string | undefined;
  }

  return undefined;
}

/**
 * Verifica la conexión con el PAC
 */
export async function verifyPacConnection(apikey: string): Promise<{
  ok: boolean;
  error?: string;
}> {
  if (!apikey) {
    return {
      ok: false,
      error: 'API key no proporcionada',
    };
  }

  try {
    // Intentar una operación simple para verificar la API key
    // FacturaloPlus no tiene un endpoint de "ping", así que verificamos
    // que la URL base sea accesible
    const response = await fetch(`${FACTURALO_API_BASE}/api/rest/`, {
      method: 'HEAD',
    });

    // Si llegamos aquí, al menos el servidor está respondiendo
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'No se pudo conectar con el PAC',
    };
  }
}

