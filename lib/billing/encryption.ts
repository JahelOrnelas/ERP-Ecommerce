/**
 * Módulo de encriptación para datos sensibles de facturación
 * Usa AES-256-GCM para encriptar certificados y API keys
 */

import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const SALT_LENGTH = 32;
const TAG_LENGTH = 16;
const KEY_LENGTH = 32;

/**
 * Obtiene la clave de encriptación del entorno
 * @throws Error si la variable de entorno no está configurada
 */
function getEncryptionKey(): string {
  const key = process.env.BILLING_ENCRYPTION_KEY;
  if (!key) {
    throw new Error(
      'BILLING_ENCRYPTION_KEY no está configurada. ' +
      'Genera una clave con: openssl rand -hex 32'
    );
  }
  return key;
}

/**
 * Deriva una clave a partir de la clave maestra y un salt
 */
function deriveKey(masterKey: string, salt: Buffer): Buffer {
  return scryptSync(masterKey, salt, KEY_LENGTH);
}

/**
 * Encripta un texto plano usando AES-256-GCM
 * @param plaintext Texto a encriptar
 * @returns String encriptado en formato: salt:iv:authTag:ciphertext (todo en hex)
 */
export function encrypt(plaintext: string): string {
  if (!plaintext) {
    return '';
  }

  const masterKey = getEncryptionKey();
  const salt = randomBytes(SALT_LENGTH);
  const key = deriveKey(masterKey, salt);
  const iv = randomBytes(IV_LENGTH);

  const cipher = createCipheriv(ALGORITHM, key, iv);
  
  let encrypted = cipher.update(plaintext, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  
  const authTag = cipher.getAuthTag();

  // Formato: salt:iv:authTag:ciphertext
  return [
    salt.toString('hex'),
    iv.toString('hex'),
    authTag.toString('hex'),
    encrypted,
  ].join(':');
}

/**
 * Desencripta un texto encriptado con encrypt()
 * @param encryptedText Texto encriptado en formato salt:iv:authTag:ciphertext
 * @returns Texto plano original
 */
export function decrypt(encryptedText: string): string {
  if (!encryptedText) {
    return '';
  }

  const masterKey = getEncryptionKey();
  const parts = encryptedText.split(':');
  
  if (parts.length !== 4) {
    throw new Error('Formato de texto encriptado inválido');
  }

  const [saltHex, ivHex, authTagHex, ciphertext] = parts;
  
  const salt = Buffer.from(saltHex, 'hex');
  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(authTagHex, 'hex');
  const key = deriveKey(masterKey, salt);

  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  let decrypted = decipher.update(ciphertext, 'hex', 'utf8');
  decrypted += decipher.final('utf8');

  return decrypted;
}

/**
 * Verifica si un texto parece estar encriptado con nuestro formato
 */
export function isEncrypted(text: string): boolean {
  if (!text) return false;
  const parts = text.split(':');
  if (parts.length !== 4) return false;
  
  const [salt, iv, tag] = parts;
  // Verificar que salt, iv y tag tienen las longitudes esperadas en hex
  return (
    salt.length === SALT_LENGTH * 2 &&
    iv.length === IV_LENGTH * 2 &&
    tag.length === TAG_LENGTH * 2
  );
}

/**
 * Encripta un campo solo si no está ya encriptado
 */
export function encryptIfNeeded(text: string): string {
  if (!text) return '';
  if (isEncrypted(text)) return text;
  return encrypt(text);
}

/**
 * Desencripta un campo solo si está encriptado
 */
export function decryptIfNeeded(text: string): string {
  if (!text) return '';
  if (!isEncrypted(text)) return text;
  return decrypt(text);
}

/**
 * Helper para generar una clave de encriptación segura
 * Solo para uso en desarrollo/configuración
 */
export function generateEncryptionKey(): string {
  return randomBytes(32).toString('hex');
}

/**
 * Enmascara un texto para mostrar solo los últimos N caracteres
 * Útil para mostrar API keys parcialmente
 */
export function maskSensitiveData(text: string, visibleChars: number = 4): string {
  if (!text || text.length <= visibleChars) {
    return '****';
  }
  const masked = '*'.repeat(Math.min(text.length - visibleChars, 20));
  return masked + text.slice(-visibleChars);
}

