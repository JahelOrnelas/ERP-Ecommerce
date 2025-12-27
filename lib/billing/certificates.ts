/**
 * Módulo para manejo de certificados CSD (CER/KEY) del SAT
 * Adaptado de invoice-api/src/utils/certs.js
 * 
 * NOTA: Requiere OpenSSL instalado en el sistema
 */

import { execFileSync } from 'child_process';
import { writeFileSync, unlinkSync, existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';
import { X509Certificate, createPrivateKey } from 'crypto';
import type { CertificateInfo, CertificateValidationResult, CertificateErrorCode } from './types';

/**
 * Genera un nombre de archivo temporal único
 */
function getTempFilePath(prefix: string, extension: string): string {
  const timestamp = Date.now();
  const random = Math.random().toString(36).slice(2, 10);
  return join(tmpdir(), `${prefix}-${timestamp}-${random}.${extension}`);
}

/**
 * Elimina un archivo temporal de forma segura
 */
function cleanupTempFile(filePath: string): void {
  try {
    if (existsSync(filePath)) {
      unlinkSync(filePath);
    }
  } catch {
    // Ignorar errores de limpieza
  }
}

/**
 * Sanitiza el passphrase para evitar inyección de comandos
 * Escapa caracteres especiales que podrían ser interpretados por OpenSSL
 * @param passphrase Contraseña a sanitizar
 * @returns Passphrase sanitizado
 */
function sanitizePassphrase(passphrase: string): string {
  if (!passphrase) return '';

  // Validar que el passphrase no contenga caracteres peligrosos
  // OpenSSL acepta la mayoría de caracteres, pero debemos prevenir inyección
  // Los caracteres problemáticos son: ; | & $ ` \ " '
  // Sin embargo, OpenSSL con -passin pass:xxx maneja bien la mayoría de caracteres
  // Solo necesitamos validar que no sea excesivamente largo o contenga caracteres de control

  // Eliminar caracteres de control (excepto espacios)
  const sanitized = passphrase.replace(/[\x00-\x1F\x7F]/g, '');

  // Validar longitud razonable (máximo 1000 caracteres)
  if (sanitized.length > 1000) {
    throw new Error('La contraseña es demasiado larga (máximo 1000 caracteres)');
  }

  return sanitized;
}

/**
 * Convierte un certificado .cer (formato DER) a PEM usando OpenSSL
 * @param cerBuffer Buffer con el contenido del archivo .cer
 * @returns String PEM del certificado
 */
export function convertCertToPem(cerBuffer: Buffer): string {
  // Si ya es PEM, retornarlo directamente
  const text = cerBuffer.toString('utf8');
  if (text.includes('-----BEGIN CERTIFICATE-----')) {
    return text;
  }

  const tmpIn = getTempFilePath('cer', 'cer');
  const tmpOut = getTempFilePath('cer', 'pem');

  try {
    writeFileSync(tmpIn, cerBuffer);
    execFileSync('openssl', [
      'x509',
      '-inform', 'DER',
      '-outform', 'PEM',
      '-in', tmpIn,
      '-out', tmpOut,
    ], {
      stdio: 'pipe',
      maxBuffer: 10 * 1024 * 1024, // 10MB buffer para archivos grandes
      timeout: 30000, // 30 segundos timeout
    });

    const pem = readFileSync(tmpOut, 'utf8');
    if (!pem || typeof pem !== 'string' || !pem.includes('-----BEGIN CERTIFICATE-----')) {
      throw new Error('No se pudo convertir el certificado a PEM');
    }
    return pem;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Error desconocido al convertir certificado';
    throw new Error(`Error convirtiendo certificado: ${errorMessage}`);
  } finally {
    cleanupTempFile(tmpIn);
    cleanupTempFile(tmpOut);
  }
}

/**
 * Convierte una llave privada .key a formato PEM PKCS8 usando OpenSSL
 * Prueba múltiples formatos de entrada (DER, base64, hex)
 * @param keyBuffer Buffer con el contenido del archivo .key
 * @param passphrase Contraseña de la llave privada
 * @returns String PEM de la llave privada (sin cifrar)
 */
export function convertKeyToPkcs8Pem(keyBuffer: Buffer, passphrase: string): string {
  // Sanitizar el passphrase antes de usarlo
  const sanitizedPassphrase = sanitizePassphrase(passphrase);

  const text = keyBuffer.toString('utf8');

  // Si ya es PEM, validar que podemos leerla con la contraseña
  if (text.includes('-----BEGIN')) {
    // Intentar verificar la llave con la contraseña
    try {
      createPrivateKey({
        key: text,
        passphrase: sanitizedPassphrase,
      });
      return text;
    } catch {
      // Si falla, puede ser que necesite desencriptar
    }
  }

  // Preparar candidatos (binario original, base64 decodificado, hex decodificado)
  const candidates: Buffer[] = [keyBuffer];

  // Intentar decodificar base64
  const base64Clean = text.replace(/[^A-Za-z0-9+/=]/g, '');
  if (!text.includes('-----BEGIN') && base64Clean.length > 0 && base64Clean.length % 4 === 0) {
    try {
      const decoded = Buffer.from(base64Clean, 'base64');
      if (decoded.length > 0) candidates.push(decoded);
    } catch {
      // Ignorar
    }
  }

  // Intentar decodificar hex
  const hexClean = text.replace(/[^0-9a-fA-F]/g, '');
  if (hexClean.length > 100 && hexClean.length % 2 === 0) {
    try {
      const decoded = Buffer.from(hexClean, 'hex');
      if (decoded.length > 0) candidates.push(decoded);
    } catch {
      // Ignorar
    }
  }

  let lastError: Error | null = null;

  // Intentar cada candidato como DER
  for (const candidate of candidates) {
    const tmpIn = getTempFilePath('key', 'key');

    try {
      writeFileSync(tmpIn, candidate);

      // Lista de intentos con diferentes herramientas y configuraciones
      // Usar passphrase sanitizado
      const attempts = [
        // Con contraseña
        ['pkcs8', '-inform', 'DER', '-passin', `pass:${sanitizedPassphrase}`, '-in', tmpIn, '-outform', 'PEM', '-nocrypt'],
        ['rsa', '-inform', 'DER', '-passin', `pass:${sanitizedPassphrase}`, '-in', tmpIn, '-outform', 'PEM'],
        ['pkey', '-inform', 'DER', '-passin', `pass:${sanitizedPassphrase}`, '-in', tmpIn, '-outform', 'PEM'],
        // Sin contraseña (por si ya está descifrada)
        ['pkcs8', '-inform', 'DER', '-in', tmpIn, '-outform', 'PEM', '-nocrypt'],
        ['rsa', '-inform', 'DER', '-in', tmpIn, '-outform', 'PEM'],
        ['pkey', '-inform', 'DER', '-in', tmpIn, '-outform', 'PEM'],
      ];

      for (const args of attempts) {
        try {
          const pem = execFileSync('openssl', args, {
            encoding: 'utf8',
            stdio: 'pipe',
            maxBuffer: 10 * 1024 * 1024, // 10MB buffer para archivos grandes
            timeout: 30000, // 30 segundos timeout
          });
          if (pem && typeof pem === 'string' && pem.includes('-----BEGIN') && pem.includes('PRIVATE KEY')) {
            return pem;
          }
        } catch (e) {
          // Guardar el error pero continuar con otros intentos
          if (e instanceof Error) {
            lastError = e;
          } else {
            lastError = new Error(String(e));
          }
        }
      }
    } finally {
      cleanupTempFile(tmpIn);
    }
  }

  // Intentar envolviendo como PEM manualmente
  const wrapAndTry = (rawBuf: Buffer, header: string, withPass: boolean): string | undefined => {
    const b64Lines = rawBuf.toString('base64').match(/.{1,64}/g);
    if (!b64Lines) return undefined;

    const pemIn = `-----BEGIN ${header}-----\n${b64Lines.join('\n')}\n-----END ${header}-----\n`;

    const combos: [string, boolean, string?][] = [
      ['pkcs8', withPass, '-nocrypt'],
      ['rsa', withPass],
      ['pkey', withPass],
    ];

    for (const [tool, usePass, extra] of combos) {
      try {
        const args = [tool, '-inform', 'PEM'];
        if (usePass && sanitizedPassphrase) {
          args.push('-passin', `pass:${sanitizedPassphrase}`);
        }
        args.push('-outform', 'PEM');
        if (tool === 'pkcs8' && extra) {
          args.push(extra);
        }

        const pem = execFileSync('openssl', args, {
          input: pemIn,
          encoding: 'utf8',
          stdio: 'pipe',
          maxBuffer: 10 * 1024 * 1024, // 10MB buffer para archivos grandes
          timeout: 30000, // 30 segundos timeout
        });

        if (pem && typeof pem === 'string' && pem.includes('-----BEGIN') && pem.includes('PRIVATE KEY')) {
          return pem;
        }
      } catch (e) {
        // Guardar el error pero continuar con otros intentos
        if (e instanceof Error) {
          lastError = e;
        } else {
          lastError = new Error(String(e));
        }
      }
    }
    return undefined;
  };

  for (const candidate of candidates) {
    const result =
      wrapAndTry(candidate, 'ENCRYPTED PRIVATE KEY', true) ||
      wrapAndTry(candidate, 'PRIVATE KEY', true) ||
      wrapAndTry(candidate, 'RSA PRIVATE KEY', true) ||
      wrapAndTry(candidate, 'PRIVATE KEY', false) ||
      wrapAndTry(candidate, 'RSA PRIVATE KEY', false);

    if (result) return result;
  }

  const detail = lastError?.message || 'Unknown error';
  throw new Error(`No se pudo convertir la llave privada a PEM. Verifica que la contraseña sea correcta. Detalle: ${detail}`);
}

/**
 * Verifica que la llave privada y el certificado correspondan entre sí
 * comparando sus módulos
 * @param keyPem Llave privada en formato PEM
 * @param cerPem Certificado en formato PEM
 * @returns true si coinciden, false si no
 */
export function verifyKeyCertMatch(keyPem: string, cerPem: string): boolean {
  try {
    if (!keyPem || !cerPem || typeof keyPem !== 'string' || typeof cerPem !== 'string') {
      return false;
    }

    const keyModulus = execFileSync('openssl', ['rsa', '-noout', '-modulus'], {
      input: keyPem,
      encoding: 'utf8',
      stdio: 'pipe',
      maxBuffer: 10 * 1024 * 1024,
      timeout: 30000,
    });

    const certModulus = execFileSync('openssl', ['x509', '-noout', '-modulus'], {
      input: cerPem,
      encoding: 'utf8',
      stdio: 'pipe',
      maxBuffer: 10 * 1024 * 1024,
      timeout: 30000,
    });

    if (typeof keyModulus !== 'string' || typeof certModulus !== 'string') {
      return false;
    }

    return keyModulus.trim() === certModulus.trim();
  } catch (error) {
    console.error('Error verificando coincidencia de llave y certificado:', error);
    return false;
  }
}

/**
 * Extrae el número de certificado (20 dígitos) del certificado
 * @param cerPem Certificado en formato PEM
 * @returns Número de certificado o undefined si no se puede extraer
 */
export function getNoCertificado(cerPem: string): string | undefined {
  try {
    const cert = new X509Certificate(cerPem);
    const hex = cert.serialNumber.replace(/:/g, '').toUpperCase();

    // El serial number del SAT tiene 40 caracteres hex que representan 20 dígitos ASCII
    if (hex.length !== 40) return undefined;

    let noCertificado = '';
    for (let i = 0; i < hex.length; i += 2) {
      noCertificado += String.fromCharCode(parseInt(hex.substring(i, i + 2), 16));
    }

    return /^[0-9]{20}$/.test(noCertificado) ? noCertificado : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Obtiene información de validez del certificado
 * @param cerPem Certificado en formato PEM
 * @returns Información de validez o undefined si no se puede leer
 */
export function getCertValidity(cerPem: string): Omit<CertificateInfo, 'rfc'> | undefined {
  try {
    const cert = new X509Certificate(cerPem);
    const validFrom = new Date(cert.validFrom);
    const validTo = new Date(cert.validTo);
    const now = new Date();

    const noCertificado = getNoCertificado(cerPem);

    return {
      noCertificado: noCertificado || '',
      validFrom,
      validTo,
      isValidNow: now >= validFrom && now <= validTo,
    };
  } catch {
    return undefined;
  }
}

/**
 * Extrae el RFC del subject del certificado
 * @param cerPem Certificado en formato PEM
 * @returns RFC o undefined si no se puede extraer
 */
export function getRfcFromCert(cerPem: string): string | undefined {
  try {
    const cert = new X509Certificate(cerPem);
    const subject = cert.subject;

    // El RFC está en el campo x500UniqueIdentifier o en el serialNumber del subject
    // También puede estar en el OU (Organizational Unit)
    const rfcMatch = subject.match(/(?:x500UniqueIdentifier|serialNumber|2\.5\.4\.45)\s*=\s*\/?\s*([A-ZÑ&]{3,4}[0-9]{6}[A-Z0-9]{3})/i);
    if (rfcMatch) {
      return rfcMatch[1].toUpperCase();
    }

    // Buscar en formato alternativo
    const altMatch = subject.match(/([A-ZÑ&]{3,4}[0-9]{6}[A-Z0-9]{3})/);
    if (altMatch) {
      return altMatch[1].toUpperCase();
    }

    return undefined;
  } catch {
    return undefined;
  }
}

/**
 * Valida un par de certificados CER/KEY completo
 * @param cerBuffer Buffer del archivo .cer
 * @param keyBuffer Buffer del archivo .key
 * @param password Contraseña del .key
 * @returns Resultado de validación con PEMs si es exitoso
 */
export function validateCertificates(
  cerBuffer: Buffer,
  keyBuffer: Buffer,
  password: string
): CertificateValidationResult {
  // Validar inputs
  if (!cerBuffer || !Buffer.isBuffer(cerBuffer) || cerBuffer.length === 0) {
    return {
      isValid: false,
      error: 'El archivo .cer está vacío o es inválido',
      errorCode: 'CERT_INVALID',
    };
  }

  if (!keyBuffer || !Buffer.isBuffer(keyBuffer) || keyBuffer.length === 0) {
    return {
      isValid: false,
      error: 'El archivo .key está vacío o es inválido',
      errorCode: 'KEY_INVALID',
    };
  }

  if (!password || typeof password !== 'string') {
    return {
      isValid: false,
      error: 'La contraseña es requerida',
      errorCode: 'KEY_PASSWORD_WRONG',
    };
  }

  let cerPem: string;
  let keyPem: string;

  // Paso 1: Convertir certificado
  try {
    cerPem = convertCertToPem(cerBuffer);
    if (!cerPem || typeof cerPem !== 'string') {
      throw new Error('No se pudo convertir el certificado');
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
    return {
      isValid: false,
      error: `El certificado .cer no es válido o está corrupto: ${errorMessage}`,
      errorCode: 'CERT_INVALID',
    };
  }

  // Paso 2: Validar vigencia del certificado
  const validity = getCertValidity(cerPem);
  if (!validity) {
    return {
      isValid: false,
      error: 'No se pudo leer la información del certificado',
      errorCode: 'CERT_INVALID',
    };
  }

  if (!validity.isValidNow) {
    return {
      isValid: false,
      error: `El certificado no está vigente. Válido de ${validity.validFrom.toISOString()} a ${validity.validTo.toISOString()}`,
      errorCode: 'CERT_EXPIRED',
    };
  }

  // Paso 3: Convertir llave privada
  try {
    keyPem = convertKeyToPkcs8Pem(keyBuffer, password);
    if (!keyPem || typeof keyPem !== 'string') {
      throw new Error('No se pudo convertir la llave privada');
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Error desconocido';
    const isPasswordError = message.toLowerCase().includes('password') ||
      message.toLowerCase().includes('decrypt') ||
      message.toLowerCase().includes('bad') ||
      message.toLowerCase().includes('mac verify failure') ||
      message.toLowerCase().includes('wrong pass phrase');
    return {
      isValid: false,
      error: isPasswordError
        ? 'La contraseña del archivo .key es incorrecta'
        : `El archivo .key no es válido o está corrupto: ${message}`,
      errorCode: isPasswordError ? 'KEY_PASSWORD_WRONG' : 'KEY_INVALID',
    };
  }

  // Paso 4: Verificar que coincidan
  if (!verifyKeyCertMatch(keyPem, cerPem)) {
    return {
      isValid: false,
      error: 'El certificado y la llave no corresponden entre sí',
      errorCode: 'CERT_KEY_MISMATCH',
    };
  }

  // Paso 5: Extraer información adicional
  const noCertificado = getNoCertificado(cerPem);
  const rfc = getRfcFromCert(cerPem);

  return {
    isValid: true,
    cerPem,
    keyPem,
    certificateInfo: {
      noCertificado: noCertificado || '',
      validFrom: validity.validFrom,
      validTo: validity.validTo,
      isValidNow: validity.isValidNow,
      rfc,
    },
  };
}

/**
 * Verifica si OpenSSL está disponible en el sistema
 * @returns true si OpenSSL está disponible
 */
export function isOpenSSLAvailable(): boolean {
  try {
    const result = execFileSync('openssl', ['version'], {
      stdio: 'pipe',
      timeout: 5000, // 5 segundos timeout
    });
    return result !== null && result !== undefined;
  } catch (error) {
    console.error('OpenSSL no está disponible:', error);
    return false;
  }
}

/**
 * Obtiene la versión de OpenSSL instalada
 * @returns Versión de OpenSSL o undefined si no está disponible
 */
export function getOpenSSLVersion(): string | undefined {
  try {
    const version = execFileSync('openssl', ['version'], {
      encoding: 'utf8',
      stdio: 'pipe',
      timeout: 5000, // 5 segundos timeout
    });
    if (version && typeof version === 'string') {
      return version.trim();
    }
    return undefined;
  } catch (error) {
    console.error('Error obteniendo versión de OpenSSL:', error);
    return undefined;
  }
}

