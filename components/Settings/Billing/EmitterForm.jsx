'use client';

import React, { useState, useEffect } from 'react';
import { X, Upload, FileText, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { useBilling } from '../../../hooks/useBilling';
import RfcInput from './RfcInput';
import RegimenFiscalSelect from './RegimenFiscalSelect';
import CertificateStatus from './CertificateStatus';
import TextInput from '../../UI/TextInput/TextInput';
import Button from '../../UI/Button/Button';
import styles from './EmitterForm.module.css';

/**
 * Modal/Formulario para crear o editar un emisor
 */
const EmitterForm = ({ emitter, onClose, onSave }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [validating, setValidating] = useState(false);
  const [certificateInfo, setCertificateInfo] = useState(null);

  const [formData, setFormData] = useState({
    rfc: '',
    razonSocial: '',
    regimenFiscal: '',
    domicilioFiscal: '',
    isActive: false,
  });

  const [certificates, setCertificates] = useState({
    cerFile: null,
    keyFile: null,
    password: '',
  });

  const { 
    createEmitter, 
    updateEmitter, 
    uploadCertificates, 
    validateCertificates,
    deleteCertificates 
  } = useBilling();

  const isEditing = !!emitter;

  useEffect(() => {
    if (emitter) {
      setFormData({
        rfc: emitter.rfc || '',
        razonSocial: emitter.razonSocial || '',
        regimenFiscal: emitter.regimenFiscal || '',
        domicilioFiscal: emitter.domicilioFiscal || '',
        isActive: emitter.isActive || false,
      });
    }
  }, [emitter]);

  const handleFieldChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    setError(null);
  };

  const handleFileChange = (field, file) => {
    setCertificates(prev => ({ ...prev, [field]: file }));
    setError(null);
    setCertificateInfo(null);
  };

  const handleValidateCertificates = async () => {
    if (!certificates.cerFile || !certificates.keyFile || !certificates.password) {
      setError('Por favor selecciona ambos archivos y proporciona la contraseña');
      return;
    }

    // Si estamos editando, usar el ID del emisor
    // Si estamos creando, necesitamos crear el emisor primero
    if (!isEditing) {
      setError('Primero debes guardar el emisor antes de validar certificados');
      return;
    }

    try {
      setValidating(true);
      setError(null);
      
      const result = await validateCertificates(
        certificates.cerFile,
        certificates.keyFile,
        certificates.password,
        emitter.id
      );

      if (result.isValid) {
        setCertificateInfo(result.certificateInfo);
        setSuccess('Certificados válidos y coinciden correctamente');
      } else {
        setError(result.error || 'Los certificados no son válidos');
        setCertificateInfo(null);
      }
    } catch (err) {
      setError(err.message || 'Error al validar los certificados');
      setCertificateInfo(null);
    } finally {
      setValidating(false);
    }
  };

  const handleSave = async () => {
    // Validaciones
    if (!formData.rfc || !formData.razonSocial || !formData.regimenFiscal || !formData.domicilioFiscal) {
      setError('Por favor completa todos los campos requeridos');
      return;
    }

    const rfcRegex = /^[A-ZÑ&]{3,4}[0-9]{6}[A-Z0-9]{3}$/;
    if (!rfcRegex.test(formData.rfc.toUpperCase())) {
      setError('El RFC no tiene un formato válido');
      return;
    }

    if (!/^[0-9]{5}$/.test(formData.domicilioFiscal)) {
      setError('El código postal debe ser de 5 dígitos');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      setSuccess(null);

      let savedEmitter;

      if (isEditing) {
        savedEmitter = await updateEmitter(emitter.id, {
          ...formData,
          rfc: formData.rfc.toUpperCase(),
        });
      } else {
        savedEmitter = await createEmitter({
          ...formData,
          rfc: formData.rfc.toUpperCase(),
          isActive: formData.isActive,
        });
      }

      // Si hay certificados, validar (si no están validados) y subirlos
      if (certificates.cerFile && certificates.keyFile && certificates.password) {
        let validatedInfo = certificateInfo;

        // Validar certificados si aún no se validaron en esta sesión
        if (!validatedInfo || !validatedInfo.isValid) {
          const validation = await validateCertificates(
            certificates.cerFile,
            certificates.keyFile,
            certificates.password,
            savedEmitter.id
          );

          if (!validation.isValid) {
            setError(validation.error || 'Los certificados no son válidos');
            setLoading(false);
            return;
          }

          validatedInfo = validation;
          setCertificateInfo(validation.certificateInfo || validation);
        }

        await uploadCertificates(
          savedEmitter.id,
          certificates.cerFile,
          certificates.keyFile,
          certificates.password
        );
      }

      setSuccess(isEditing ? 'Emisor actualizado correctamente' : 'Emisor creado correctamente');
      
      setTimeout(() => {
        if (onSave) {
          onSave();
        }
      }, 500);
    } catch (err) {
      setError(err.message || 'Error al guardar el emisor');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteCertificates = async () => {
    if (!isEditing || !emitter.id) {
      return;
    }

    if (!confirm('¿Estás seguro de eliminar los certificados? Esta acción no se puede deshacer.')) {
      return;
    }

    try {
      setLoading(true);
      setError(null);
      await deleteCertificates(emitter.id);
      setCertificates({ cerFile: null, keyFile: null, password: '' });
      setCertificateInfo(null);
      setSuccess('Certificados eliminados correctamente');
      if (onSave) {
        onSave();
      }
    } catch (err) {
      setError(err.message || 'Error al eliminar los certificados');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.modalOverlay} onClick={onClose}>
      <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
        <div className={styles.modalHeader}>
          <h2 className={styles.modalTitle}>
            {isEditing ? 'Editar Emisor' : 'Nuevo Emisor'}
          </h2>
          <button className={styles.closeButton} onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className={styles.modalBody}>
          {error && (
            <div className={styles.alertError}>
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className={styles.alertSuccess}>
              <CheckCircle2 size={16} />
              <span>{success}</span>
            </div>
          )}

          <div className={styles.formSection}>
            <h3 className={styles.sectionTitle}>Datos Fiscales</h3>
            <div className={styles.formGrid}>
              <div className={styles.formField}>
                <RfcInput
                  value={formData.rfc}
                  onChange={(value) => handleFieldChange('rfc', value)}
                  required
                />
              </div>

              <div className={styles.formField}>
                <TextInput
                  label="Razón Social"
                  value={formData.razonSocial}
                  onChange={(value) => handleFieldChange('razonSocial', value)}
                  placeholder="Ej: Mi Empresa S.A. de C.V."
                  required
                  helperText="Nombre completo de la empresa o persona física"
                />
              </div>

              <div className={`${styles.formField} ${styles.fullWidth}`}>
                <RegimenFiscalSelect
                  value={formData.regimenFiscal}
                  onChange={(value) => handleFieldChange('regimenFiscal', value)}
                  required
                  // RFC: moral = 12 caracteres, física = 13
                  tipoPersona={formData.rfc && formData.rfc.length === 12 ? 'moral' : 'fisica'}
                />
              </div>

              <div className={styles.formField}>
                <TextInput
                  label="Código Postal"
                  value={formData.domicilioFiscal}
                  onChange={(value) => handleFieldChange('domicilioFiscal', value.replace(/\D/g, '').slice(0, 5))}
                  placeholder="Ej: 12345"
                  required
                  helperText="Código postal de 5 dígitos donde se expiden los comprobantes"
                  maxLength={5}
                />
              </div>

              {isEditing && (
                <div className={`${styles.formField} ${styles.fullWidth}`}>
                  <label className={styles.checkboxLabel}>
                    <input
                      type="checkbox"
                      checked={formData.isActive}
                      onChange={(e) => handleFieldChange('isActive', e.target.checked)}
                    />
                    <span>Marcar como emisor activo</span>
                  </label>
                  <span className={styles.helperText}>
                    Solo un emisor puede estar activo a la vez
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className={styles.formSection}>
            <h3 className={styles.sectionTitle}>Certificados CSD</h3>
            <p className={styles.sectionDescription}>
              {isEditing && emitter.hasCertificates
                ? 'Puedes actualizar los certificados subiendo nuevos archivos'
                : 'Sube tus archivos .cer y .key obtenidos del SAT'}
            </p>

            {isEditing && emitter.hasCertificates && (
              <div className={styles.currentCertificates}>
                <CertificateStatus
                  hasCertificates={emitter.hasCertificates}
                  validFrom={emitter.certValidFrom}
                  validTo={emitter.certValidTo}
                  noCertificado={emitter.noCertificado}
                  showDetails={true}
                />
                <Button
                  onClick={handleDeleteCertificates}
                  variant="secondary"
                  size="small"
                >
                  Eliminar Certificados
                </Button>
              </div>
            )}

            <div className={styles.certificatesForm}>
              <div className={styles.fileUpload}>
                <label className={styles.label}>
                  Archivo .cer (Certificado) <span className={styles.required}>*</span>
                </label>
                <input
                  type="file"
                  accept=".cer"
                  onChange={(e) => handleFileChange('cerFile', e.target.files[0])}
                  className={styles.fileInput}
                />
                {certificates.cerFile && (
                  <div className={styles.filePreview}>
                    <FileText size={16} />
                    <span>{certificates.cerFile.name}</span>
                  </div>
                )}
              </div>

              <div className={styles.fileUpload}>
                <label className={styles.label}>
                  Archivo .key (Llave Privada) <span className={styles.required}>*</span>
                </label>
                <input
                  type="file"
                  accept=".key"
                  onChange={(e) => handleFileChange('keyFile', e.target.files[0])}
                  className={styles.fileInput}
                />
                {certificates.keyFile && (
                  <div className={styles.filePreview}>
                    <FileText size={16} />
                    <span>{certificates.keyFile.name}</span>
                  </div>
                )}
              </div>

              <div className={styles.formField}>
                <TextInput
                  label="Contraseña del archivo .key"
                  type="password"
                  value={certificates.password}
                  onChange={(value) => setCertificates(prev => ({ ...prev, password: value }))}
                  placeholder="Ingresa la contraseña que configuraste al generar el .key"
                  required
                  helperText="La contraseña que configuraste al generar el archivo .key"
                />
              </div>

              {isEditing && certificates.cerFile && certificates.keyFile && certificates.password && (
                <div className={styles.validateSection}>
                  <Button
                    onClick={handleValidateCertificates}
                    variant="secondary"
                    disabled={validating}
                  >
                    {validating ? (
                      <>
                        <Loader2 size={16} className={styles.spinner} />
                        Validando...
                      </>
                    ) : (
                      <>
                        <Upload size={16} />
                        Validar Certificados
                      </>
                    )}
                  </Button>
                </div>
              )}

              {certificateInfo && certificateInfo.isValid && (
                <div className={styles.certificateInfo}>
                  <CheckCircle2 size={20} className={styles.successIcon} />
                  <div>
                    <strong>Certificados válidos</strong>
                    <p>Número de certificado: {certificateInfo.noCertificado}</p>
                    <p>
                      Válido desde: {new Date(certificateInfo.validFrom).toLocaleDateString('es-MX')} hasta:{' '}
                      {new Date(certificateInfo.validTo).toLocaleDateString('es-MX')}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className={styles.modalFooter}>
          <Button onClick={onClose} variant="secondary">
            Cancelar
          </Button>
          <Button onClick={handleSave} variant="primary" disabled={loading}>
            {loading ? 'Guardando...' : isEditing ? 'Guardar Cambios' : 'Crear Emisor'}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default EmitterForm;

