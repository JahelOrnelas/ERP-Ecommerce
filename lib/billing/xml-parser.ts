/**
 * Parser para extraer datos del XML timbrado del CFDI
 */

/**
 * Extrae datos importantes del XML timbrado del CFDI
 */
export function extractXmlData(xmlString: string): {
  selloDigital?: string;
  selloSAT?: string;
  cadenaOriginal?: string;
  noCertificadoEmisor?: string;
  noCertificadoSAT?: string;
  fechaTimbrado?: string;
} {
  if (!xmlString) {
    return {};
  }

  const data: {
    selloDigital?: string;
    selloSAT?: string;
    cadenaOriginal?: string;
    noCertificadoEmisor?: string;
    noCertificadoSAT?: string;
    fechaTimbrado?: string;
  } = {};

  try {
    // Extraer Sello del Comprobante (soporta múltiples formatos de namespace)
    const selloMatch = xmlString.match(/<[^:]*:?Comprobante[^>]*\sSello="([^"]+)"/i) ||
      xmlString.match(/<Comprobante[^>]*\sSello="([^"]+)"/i);
    if (selloMatch && selloMatch[1]) {
      data.selloDigital = selloMatch[1];
    }

    // Extraer NoCertificado del Comprobante
    const noCertificadoMatch = xmlString.match(/<[^:]*:?Comprobante[^>]*\sNoCertificado="([^"]+)"/i) ||
      xmlString.match(/<Comprobante[^>]*\sNoCertificado="([^"]+)"/i);
    if (noCertificadoMatch && noCertificadoMatch[1]) {
      data.noCertificadoEmisor = noCertificadoMatch[1];
    }

    // Extraer datos del TimbreFiscalDigital (soporta múltiples formatos)
    const tfdMatch = xmlString.match(/<[^:]*:?TimbreFiscalDigital[^>]*>[\s\S]*?<\/[^:]*:?TimbreFiscalDigital>/i) ||
      xmlString.match(/<TimbreFiscalDigital[^>]*>[\s\S]*?<\/TimbreFiscalDigital>/i) ||
      xmlString.match(/<[^:]*:?TimbreFiscalDigital[^>]*\/>/i) ||
      xmlString.match(/<TimbreFiscalDigital[^>]*\/>/i);

    if (tfdMatch && tfdMatch[0]) {
      const tfdContent = tfdMatch[0];

      // Extraer SelloSAT
      const selloSATMatch = tfdContent.match(/\sSelloSAT="([^"]+)"/i);
      if (selloSATMatch && selloSATMatch[1]) {
        data.selloSAT = selloSATMatch[1];
      }

      // Extraer NoCertificadoSAT
      const noCertificadoSATMatch = tfdContent.match(/\sNoCertificadoSAT="([^"]+)"/i);
      if (noCertificadoSATMatch && noCertificadoSATMatch[1]) {
        data.noCertificadoSAT = noCertificadoSATMatch[1];
      }

      // Extraer FechaTimbrado
      const fechaTimbradoMatch = tfdContent.match(/\sFechaTimbrado="([^"]+)"/i);
      if (fechaTimbradoMatch && fechaTimbradoMatch[1]) {
        data.fechaTimbrado = fechaTimbradoMatch[1];
      }
    }

    // La cadena original se puede generar después si es necesario
    // Por ahora no la generamos aquí ya que requiere un formato específico del SAT
  } catch (error) {
    console.error('Error extrayendo datos del XML:', error);
  }

  return data;
}

/**
 * Genera el código QR en base64 a partir de los datos del CFDI
 * El QR contiene: URL del SAT + UUID + RFC Emisor + RFC Receptor + Total + Sello Digital
 */
export function generateQRCodeBase64(cfdiData: {
  uuid: string;
  rfcEmisor: string;
  rfcReceptor: string;
  total: string;
  selloDigital: string;
}): string | undefined {
  try {
    // URL base del SAT para verificación
    const satUrl = 'https://verificacfdi.facturaelectronica.sat.gob.mx/default.aspx';

    // Construir parámetros del QR
    const params = new URLSearchParams({
      id: cfdiData.uuid,
      re: cfdiData.rfcEmisor,
      rr: cfdiData.rfcReceptor,
      tt: cfdiData.total,
      fe: cfdiData.selloDigital.substring(cfdiData.selloDigital.length - 8), // Últimos 8 caracteres del sello
    });

    const qrUrl = `${satUrl}?${params.toString()}`;

    // Para generar el QR en base64, necesitaríamos una librería como 'qrcode'
    // Por ahora retornamos undefined y se puede generar después si es necesario
    // O se puede usar una librería del lado del servidor
    return undefined;
  } catch (error) {
    console.error('Error generando QR code:', error);
    return undefined;
  }
}
