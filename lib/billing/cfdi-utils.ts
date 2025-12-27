/**
 * Utilidades para generar campos adicionales del CFDI
 */

import QRCode from 'qrcode';
import { install } from '@nodecfdi/cfdiutils-common';
import { XMLSerializer, DOMImplementation, DOMParser } from '@xmldom/xmldom';
import { XmlResolver, SaxonbCliBuilder } from '@nodecfdi/cfdiutils-core';
import { execSync } from 'child_process';
import * as path from 'path';
import * as fs from 'fs';
import * as os from 'os';

// Variable para rastrear si el DOM ya está configurado
let domConfigured = false;

/**
 * Configura las implementaciones DOM necesarias para @nodecfdi
 * Esta función debe llamarse antes de usar cualquier funcionalidad de @nodecfdi
 * IMPORTANTE: Esta función debe ejecutarse en el contexto del módulo, no dentro de funciones async
 */
function ensureDomConfigured(): void {
  if (domConfigured) {
    return;
  }

  try {
    // Crear nuevas instancias cada vez para evitar problemas de contexto
    const parser = new DOMParser();
    const serializer = new XMLSerializer();
    const implementation = new DOMImplementation();

    install(parser, serializer, implementation);
    domConfigured = true;
  } catch (error: any) {
    // Si hay un error, intentar reinstalar
    try {
      const parser = new DOMParser();
      const serializer = new XMLSerializer();
      const implementation = new DOMImplementation();
      install(parser, serializer, implementation);
      domConfigured = true;
    } catch (retryError) {
      console.error('Error crítico al configurar DOM:', retryError);
      // No marcar como configurado para que se intente de nuevo
      throw new Error('No se pudo configurar el DOM para @nodecfdi');
    }
  }
}

// Configurar el DOM al cargar el módulo
try {
  ensureDomConfigured();
} catch (error) {
  console.warn('Error inicial al configurar DOM, se intentará de nuevo cuando sea necesario:', error);
}

// Detectar la ruta de Saxon-HE
function detectSaxonPath(): string | null {

  // Intentar rutas comunes donde puede estar Saxon-HE
  const commonPaths = [
    'C:\\saxon\\saxon-he.jar',
    'C:\\Program Files\\Saxon\\saxon-he.jar',
    'C:\\saxon-he\\saxon-he.jar',
    path.join(process.cwd(), 'saxon-he.jar'),
    path.join(process.cwd(), 'saxon', 'saxon-he.jar'),
  ];

  for (const saxonPath of commonPaths) {
    try {
      // Verificar si el archivo existe
      if (fs.existsSync(saxonPath)) {
        // Verificar que Java esté disponible
        try {
          execSync('java -version', { stdio: 'ignore' });
          return saxonPath;
        } catch {
          console.warn('Java no encontrado. Por favor instala Java JDK.');
          return null;
        }
      }
    } catch {
      // Continuar con la siguiente ruta
    }
  }

  // Si no se encuentra, retornar null
  return null;
}

/**
 * Convierte un número a letras en español (para totalConLetra)
 * Ejemplo: 1234.56 -> "MIL DOSCIENTOS TREINTA Y CUATRO PESOS 56/100 M.N."
 */
export function numeroALetras(numero: number): string {
  const enteros = Math.floor(numero);
  const decimales = Math.round((numero - enteros) * 100);

  const unidades = [
    '',
    'UN',
    'DOS',
    'TRES',
    'CUATRO',
    'CINCO',
    'SEIS',
    'SIETE',
    'OCHO',
    'NUEVE',
  ];

  const decenas = [
    '',
    '',
    'VEINTE',
    'TREINTA',
    'CUARENTA',
    'CINCUENTA',
    'SESENTA',
    'SETENTA',
    'OCHENTA',
    'NOVENTA',
  ];

  const decenasEspeciales = [
    'DIEZ',
    'ONCE',
    'DOCE',
    'TRECE',
    'CATORCE',
    'QUINCE',
    'DIECISÉIS',
    'DIECISIETE',
    'DIECIOCHO',
    'DIECINUEVE',
  ];

  const centenas = [
    '',
    'CIENTO',
    'DOSCIENTOS',
    'TRESCIENTOS',
    'CUATROCIENTOS',
    'QUINIENTOS',
    'SEISCIENTOS',
    'SETECIENTOS',
    'OCHOCIENTOS',
    'NOVECIENTOS',
  ];

  const miles = ['', 'MIL', 'MILLÓN', 'MILLONES'];

  function convertirGrupo(num: number): string {
    if (num === 0) return '';
    if (num === 100) return 'CIEN';

    let resultado = '';

    // Centenas
    const c = Math.floor(num / 100);
    if (c > 0) {
      resultado += centenas[c];
      if (num % 100 > 0) resultado += ' ';
    }

    // Decenas y unidades
    const resto = num % 100;
    if (resto > 0) {
      if (resto < 10) {
        resultado += unidades[resto];
      } else if (resto < 20) {
        resultado += decenasEspeciales[resto - 10];
      } else {
        const d = Math.floor(resto / 10);
        const u = resto % 10;
        if (d === 2 && u > 0) {
          resultado += `VEINTI${unidades[u]}`;
        } else {
          resultado += decenas[d];
          if (u > 0) {
            resultado += ` Y ${unidades[u]}`;
          }
        }
      }
    }

    return resultado.trim();
  }

  // Convertir enteros
  let letras = '';
  if (enteros === 0) {
    letras = 'CERO';
  } else if (enteros < 1000) {
    letras = convertirGrupo(enteros);
  } else if (enteros < 1000000) {
    const milesPart = Math.floor(enteros / 1000);
    const restoPart = enteros % 1000;

    if (milesPart === 1) {
      letras = 'MIL';
    } else {
      letras = convertirGrupo(milesPart) + ' MIL';
    }

    if (restoPart > 0) {
      letras += ' ' + convertirGrupo(restoPart);
    }
  } else {
    // Millones (simplificado, no maneja billones)
    const millonesPart = Math.floor(enteros / 1000000);
    const restoPart = enteros % 1000000;

    if (millonesPart === 1) {
      letras = 'UN MILLÓN';
    } else {
      letras = convertirGrupo(millonesPart) + ' MILLONES';
    }

    if (restoPart > 0) {
      if (restoPart < 1000) {
        letras += ' ' + convertirGrupo(restoPart);
      } else {
        const milesPart = Math.floor(restoPart / 1000);
        const restoMiles = restoPart % 1000;
        if (milesPart === 1) {
          letras += ' MIL';
        } else {
          letras += ' ' + convertirGrupo(milesPart) + ' MIL';
        }
        if (restoMiles > 0) {
          letras += ' ' + convertirGrupo(restoMiles);
        }
      }
    }
  }

  // Agregar "PESOS" y decimales
  let resultado = letras + ' PESOS';
  if (decimales > 0) {
    resultado += ` ${decimales.toString().padStart(2, '0')}/100`;
  } else {
    resultado += ' 00/100';
  }
  resultado += ' M.N.';

  return resultado;
}

/**
 * Genera el código QR en base64 para el CFDI
 * @param uuid UUID del CFDI
 * @param rfcEmisor RFC del emisor
 * @param rfcReceptor RFC del receptor
 * @param total Total del comprobante
 * @param selloDigital Sello digital del comprobante (se tomarán los últimos 8 caracteres)
 */
export async function generateQRCodeBase64(
  uuid: string,
  rfcEmisor: string,
  rfcReceptor: string,
  total: string,
  selloDigital: string
): Promise<string | null> {
  try {
    // URL base del SAT para verificación
    const satUrl = 'https://verificacfdi.facturaelectronica.sat.gob.mx/default.aspx';

    // Últimos 8 caracteres del sello digital
    const selloSufijo = selloDigital ? selloDigital.slice(-8) : '';

    // Construir URL del QR
    const qrUrl = `${satUrl}?&id=${uuid}&re=${rfcEmisor}&rr=${rfcReceptor}&tt=${total}&fe=${selloSufijo}`;

    // Generar QR en base64
    const qrBase64 = await QRCode.toDataURL(qrUrl, {
      errorCorrectionLevel: 'M',
      type: 'image/png',
      width: 200,
      margin: 1,
    });

    // Extraer solo la parte base64 (sin el prefijo data:image/png;base64,)
    const base64Data = qrBase64.split(',')[1] || qrBase64;

    return base64Data;
  } catch (error) {
    console.error('Error generando QR code:', error);
    return null;
  }
}

/**
 * Extrae un atributo de una cadena XML
 */
function extractAttribute(xml: string, attrName: string): string | null {
  const regex = new RegExp(`${attrName}="([^"]*)"`, 'i');
  const match = xml.match(regex);
  return match && match[1] ? match[1] : null;
}

/**
 * Recrea la cadena original del CFDI desde el XML parseado
 * Esta es una aproximación fiel cuando no se puede usar el XSLT oficial del SAT
 * Sigue el formato: ||atributo1|valor1||atributo2|valor2||...
 * 
 * @param xmlString XML del CFDI
 * @returns Cadena original recreada o null si hay error
 */
function recreateCadenaOriginalFromXml(xmlString: string): string | null {
  try {
    // Formato de cadena original del SAT: ||atributo|valor||atributo|valor||...
    const cadenaParts: string[] = [];

    // Normalizar el XML para trabajar con o sin namespaces
    const normalizedXml = xmlString.replace(/cfdi:/g, '').replace(/tfd:/g, '');

    // 1. Atributos del Comprobante (en el orden específico del SAT)
    const comprobanteMatch = normalizedXml.match(/<Comprobante[^>]*>/i);
    if (comprobanteMatch) {
      const comprobanteAttrs = comprobanteMatch[0];

      // Orden exacto según Anexo 20 del SAT
      const comprobanteOrder = [
        'Version', 'Serie', 'Folio', 'Fecha', 'FormaPago', 'NoCertificado',
        'SubTotal', 'Moneda', 'TipoCambio', 'Total', 'TipoDeComprobante',
        'Exportacion', 'MetodoPago', 'LugarExpedicion', 'Confirmacion'
      ];

      for (const attr of comprobanteOrder) {
        const value = extractAttribute(comprobanteAttrs, attr);
        if (value !== null && value !== '') {
          cadenaParts.push(`${attr}|${value}`);
        }
      }
    }

    // 2. Emisor
    const emisorMatch = normalizedXml.match(/<Emisor[^>]*\/?>/i);
    if (emisorMatch) {
      const emisorAttrs = emisorMatch[0];
      const emisorOrder = ['Rfc', 'Nombre', 'RegimenFiscal'];

      for (const attr of emisorOrder) {
        const value = extractAttribute(emisorAttrs, attr);
        if (value !== null && value !== '') {
          cadenaParts.push(`${attr}|${value}`);
        }
      }
    }

    // 3. Receptor
    const receptorMatch = normalizedXml.match(/<Receptor[^>]*\/?>/i);
    if (receptorMatch) {
      const receptorAttrs = receptorMatch[0];
      const receptorOrder = ['Rfc', 'Nombre', 'DomicilioFiscalReceptor', 'RegimenFiscalReceptor', 'UsoCFDI'];

      for (const attr of receptorOrder) {
        const value = extractAttribute(receptorAttrs, attr);
        if (value !== null && value !== '') {
          cadenaParts.push(`${attr}|${value}`);
        }
      }
    }

    // 4. Conceptos
    const conceptosMatch = normalizedXml.match(/<Conceptos[^>]*>([\s\S]*?)<\/Conceptos>/i);
    if (conceptosMatch) {
      const conceptosContent = conceptosMatch[1];
      // Extraer cada concepto (puede ser self-closing o con contenido)
      const conceptoRegex = /<Concepto[^>]*>[\s\S]*?<\/Concepto>|<Concepto[^>]*\/>/gi;
      const conceptos = conceptosContent.match(conceptoRegex) || [];

      for (const concepto of conceptos) {
        const conceptoTag = concepto.match(/<Concepto[^>]*>/)?.[0] || concepto;
        const conceptoOrder = [
          'ClaveProdServ', 'NoIdentificacion', 'Cantidad', 'ClaveUnidad',
          'Unidad', 'Descripcion', 'ValorUnitario', 'Importe', 'Descuento'
        ];

        for (const attr of conceptoOrder) {
          const value = extractAttribute(conceptoTag, attr);
          if (value !== null && value !== '') {
            cadenaParts.push(`${attr}|${value}`);
          }
        }

        // Impuestos del concepto
        const impuestosMatch = concepto.match(/<Impuestos[^>]*>([\s\S]*?)<\/Impuestos>/i);
        if (impuestosMatch) {
          // Traslados
          const trasladosMatch = impuestosMatch[1].match(/<Traslados[^>]*>([\s\S]*?)<\/Traslados>/i);
          if (trasladosMatch) {
            const trasladoRegex = /<Traslado[^>]*\/?>/gi;
            const traslados = trasladosMatch[1].match(trasladoRegex) || [];

            for (const traslado of traslados) {
              const trasladoOrder = ['Base', 'Impuesto', 'TipoFactor', 'TasaOCuota', 'Importe'];
              for (const attr of trasladoOrder) {
                const value = extractAttribute(traslado, attr);
                if (value !== null && value !== '') {
                  cadenaParts.push(`${attr}|${value}`);
                }
              }
            }
          }

          // Retenciones
          const retencionesMatch = impuestosMatch[1].match(/<Retenciones[^>]*>([\s\S]*?)<\/Retenciones>/i);
          if (retencionesMatch) {
            const retencionRegex = /<Retencion[^>]*\/?>/gi;
            const retenciones = retencionesMatch[1].match(retencionRegex) || [];

            for (const retencion of retenciones) {
              const retencionOrder = ['Base', 'Impuesto', 'TipoFactor', 'TasaOCuota', 'Importe'];
              for (const attr of retencionOrder) {
                const value = extractAttribute(retencion, attr);
                if (value !== null && value !== '') {
                  cadenaParts.push(`${attr}|${value}`);
                }
              }
            }
          }
        }
      }
    }

    // 5. Impuestos del Comprobante (si no están en conceptos)
    if (!conceptosMatch) {
      const comprobanteImpuestosMatch = normalizedXml.match(/<Impuestos[^>]*>([\s\S]*?)<\/Impuestos>/i);
      if (comprobanteImpuestosMatch) {
        const impuestosContent = comprobanteImpuestosMatch[1];

        // TotalImpuestosTrasladados y TotalImpuestosRetenidos
        const totalTraslados = extractAttribute(impuestosContent, 'TotalImpuestosTrasladados');
        const totalRetenidos = extractAttribute(impuestosContent, 'TotalImpuestosRetenidos');

        if (totalTraslados !== null && totalTraslados !== '') {
          cadenaParts.push(`TotalImpuestosTrasladados|${totalTraslados}`);
        }
        if (totalRetenidos !== null && totalRetenidos !== '') {
          cadenaParts.push(`TotalImpuestosRetenidos|${totalRetenidos}`);
        }
      }
    }

    // Construir la cadena final en formato SAT: ||atributo|valor||atributo|valor||
    if (cadenaParts.length > 0) {
      return '||' + cadenaParts.join('||') + '||';
    }

    return null;
  } catch (error) {
    console.error('Error recreando cadena original:', error);
    return null;
  }
}

/**
 * Genera la cadena original del CFDI usando @nodecfdi/cfdiutils-core
 * Si falla, intenta recrearla desde el XML parseado
 * 
 * REQUISITOS EXTERNOS:
 * 1. Java JDK instalado y en PATH
 * 2. Saxon-HE (JAR) descargado y disponible
 *    - Descargar desde: https://www.saxonica.com/html/download/download_page.html
 *    - Colocar en: C:\saxon\saxon-he.jar (o configurar la ruta)
 *    - O agregar Saxon al PATH del sistema
 * 
 * @param xmlString XML del CFDI (puede ser timbrado o no)
 * @returns Cadena original del CFDI (generada con XSLT o recreada desde XML)
 */
export async function generateCadenaOriginal(xmlString: string): Promise<string | null> {
  try {
    if (!xmlString || !xmlString.trim()) {
      return null;
    }

    // Asegurar que el DOM esté configurado ANTES de usar @nodecfdi
    ensureDomConfigured();

    // Detectar la ruta de Saxon-HE
    const saxonPath = detectSaxonPath();
    if (!saxonPath) {
      console.warn(
        'Saxon-HE no encontrado. Recreando cadena original desde XML...'
      );
      return recreateCadenaOriginalFromXml(xmlString);
    }

    // Determinar la versión del CFDI desde el XML
    // Por defecto usamos 4.0, pero podemos detectarlo del XML
    let version = '4.0';
    const versionMatch = xmlString.match(/Version="([^"]+)"/);
    if (versionMatch) {
      version = versionMatch[1];
    }

    // NOTA: @nodecfdi puede no tener soporte completo para CFDI 4.0
    // Si la versión es 4.0, intentamos usar '3.3' como fallback ya que
    // la estructura de la cadena original es similar
    let versionToUse = version;
    if (version === '4.0') {
      // Intentar primero con 4.0, si falla usaremos 3.3
      versionToUse = '4.0';
    }

    // Crear el resolvedor de XML con repositorio local opcional
    // El repositorio local ayuda a cachear los XSLT descargados
    const localResourcePath = path.join(os.tmpdir(), 'cfdi-xslts');

    // Crear el directorio si no existe
    try {
      if (!fs.existsSync(localResourcePath)) {
        fs.mkdirSync(localResourcePath, { recursive: true });
      }
    } catch {
      // Si no se puede crear, continuar sin repositorio local
    }

    let resolver: XmlResolver;
    try {
      resolver = new XmlResolver(localResourcePath);
    } catch {
      // Si falla con repositorio local, intentar sin él
      resolver = new XmlResolver();
    }

    // Obtener la ubicación del archivo XSLT correspondiente
    // El resolvedor descarga automáticamente el XSLT si no está en caché
    // NOTA: resolveCadenaOrigenLocation retorna un string directamente (síncrono)
    let xsltLocation: string | null = null;
    try {
      const resolvedLocation = resolver.resolveCadenaOrigenLocation(versionToUse);

      // Validar que sea un string válido
      if (typeof resolvedLocation === 'string' && resolvedLocation.trim() !== '') {
        xsltLocation = resolvedLocation;
      } else {
        // Si no se encuentra para 4.0, intentar con 3.3 como fallback
        if (version === '4.0') {
          console.warn('XSLT para CFDI 4.0 no encontrado, intentando con 3.3 como fallback');
          versionToUse = '3.3';
          const fallbackLocation = resolver.resolveCadenaOrigenLocation(versionToUse);
          if (typeof fallbackLocation === 'string' && fallbackLocation.trim() !== '') {
            xsltLocation = fallbackLocation;
          }
        }
      }

      // Validar que la ubicación no sea null o vacía
      if (!xsltLocation || xsltLocation.trim() === '') {
        console.warn(`No se pudo resolver la ubicación del XSLT para CFDI ${versionToUse}. Recreando desde XML...`);
        return recreateCadenaOriginalFromXml(xmlString);
      }
    } catch (error) {
      console.error('Error resolviendo ubicación del XSLT:', error);
      // Intentar con 3.3 si falla con 4.0
      if (version === '4.0') {
        try {
          versionToUse = '3.3';
          const fallbackLocation = resolver.resolveCadenaOrigenLocation(versionToUse);
          if (typeof fallbackLocation === 'string' && fallbackLocation.trim() !== '') {
            xsltLocation = fallbackLocation;
          } else {
            console.warn('No se pudo resolver XSLT. Recreando desde XML...');
            return recreateCadenaOriginalFromXml(xmlString);
          }
        } catch {
          console.warn('Error al intentar fallback 3.3. Recreando desde XML...');
          return recreateCadenaOriginalFromXml(xmlString);
        }
      } else {
        console.warn('Error resolviendo XSLT. Recreando desde XML...');
        return recreateCadenaOriginalFromXml(xmlString);
      }
    }

    // Crear el builder de Saxon
    const builder = new SaxonbCliBuilder(saxonPath);

    // Generar la cadena original
    const cadenaOriginal = await builder.build(xmlString, xsltLocation);

    if (cadenaOriginal && cadenaOriginal.trim() !== '') {
      return cadenaOriginal;
    }

    // Si no se pudo generar, intentar recrearla
    console.warn('No se pudo generar cadena original con XSLT, intentando recreación desde XML');
    return recreateCadenaOriginalFromXml(xmlString);
  } catch (error) {
    console.error('Error generando cadena original con @nodecfdi:', error);
    // Intentar recrearla desde el XML como fallback
    console.warn('Intentando recrear cadena original desde XML como fallback');
    return recreateCadenaOriginalFromXml(xmlString);
  }
}
