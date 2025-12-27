'use client';

import React, { useState, useEffect } from 'react';
import { 
  FileText, 
  User, 
  Upload, 
  Settings, 
  CheckCircle2, 
  ArrowRight, 
  ArrowLeft,
  ExternalLink,
  Info,
  AlertCircle
} from 'lucide-react';
import { useBilling } from '../../../hooks/useBilling';
import RfcInput from './RfcInput';
import RegimenFiscalSelect from './RegimenFiscalSelect';
import TextInput from '../../UI/TextInput/TextInput';
import styles from './BillingOnboardingWizard.module.css';
import Button from '../../UI/Button/Button';

/**
 * Wizard de onboarding para configuración inicial de facturación
 */
const BillingOnboardingWizard = ({ onComplete, initialBillingStatus }) => {
  const [currentStep, setCurrentStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  // Estado del wizard
  const [emitterData, setEmitterData] = useState({
    rfc: '',
    razonSocial: '',
    regimenFiscal: '',
    domicilioFiscal: '',
  });
  const [certificates, setCertificates] = useState({
    cerFile: null,
    keyFile: null,
    password: '',
  });
  const [pacConfig, setPacConfig] = useState({
    isEnabled: false,
  });
  const [createdEmitterId, setCreatedEmitterId] = useState(null);
  const [certificateInfo, setCertificateInfo] = useState(null);
  const [existingEmitter, setExistingEmitter] = useState(null);

  const { createEmitter, updateEmitter, uploadCertificates, validateCertificates, updateBillingConfig, getEmitters, getBillingConfig } = useBilling();

  // Detectar si ya existe un emisor cuando se carga el paso 2
  useEffect(() => {
    if (currentStep === 2 && !createdEmitterId && !existingEmitter) {
      loadExistingEmitter();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStep]);

  // Cargar configuración existente al iniciar
  useEffect(() => {
    const loadConfig = async () => {
      try {
        const config = await getBillingConfig();
        if (config) {
          setPacConfig({ isEnabled: config.isEnabled || false });
        }
      } catch (err) {
        // Silenciar errores
      }
    };
    loadConfig();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadExistingEmitter = async () => {
    try {
      const emitters = await getEmitters();
      if (emitters && emitters.length > 0) {
        // Usar el emisor activo o el primero disponible
        const emitter = emitters.find(e => e.isActive) || emitters[0];
        if (emitter) {
          setExistingEmitter(emitter);
          setCreatedEmitterId(emitter.id);
          // Cargar datos del emisor existente
          setEmitterData({
            rfc: emitter.rfc || '',
            razonSocial: emitter.razonSocial || '',
            regimenFiscal: emitter.regimenFiscal || '',
            domicilioFiscal: emitter.domicilioFiscal || '',
          });
          // Si ya tiene certificados, verificar su estado
          if (emitter.hasCertificates || (emitter.cerPem && emitter.keyPem)) {
            setCertificateInfo({
              isValid: true,
              certificateInfo: {
                noCertificado: emitter.noCertificado,
                validFrom: emitter.certValidFrom,
                validTo: emitter.certValidTo,
              },
              noCertificado: emitter.noCertificado,
              validFrom: emitter.certValidFrom,
              validTo: emitter.certValidTo,
            });
          }
        }
      }
    } catch (err) {
      // Silenciar errores al cargar emisores existentes
      console.log('No se encontraron emisores existentes');
    }
  };

  const totalSteps = 4; // Eliminado paso 4 (configuración PAC)

  const handleNext = () => {
    if (currentStep < totalSteps) {
      setCurrentStep(currentStep + 1);
      setError(null);
      setSuccess(null);
    }
  };

  const handlePrevious = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
      setError(null);
      setSuccess(null);
    }
  };

  const handleStep1Next = () => {
    handleNext();
  };

  const handleStep2Next = async () => {
    // Validar datos del emisor
    if (!emitterData.rfc || !emitterData.razonSocial || !emitterData.regimenFiscal || !emitterData.domicilioFiscal) {
      setError('Por favor completa todos los campos requeridos');
      return;
    }

    // Validar RFC
    const rfcRegex = /^[A-ZÑ&]{3,4}[0-9]{6}[A-Z0-9]{3}$/;
    if (!rfcRegex.test(emitterData.rfc.toUpperCase())) {
      setError('El RFC no tiene un formato válido');
      return;
    }

    // Validar código postal
    if (!/^[0-9]{5}$/.test(emitterData.domicilioFiscal)) {
      setError('El código postal debe ser de 5 dígitos');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      
      // Si ya existe un emisor, actualizarlo con los datos editados y continuar
      if (existingEmitter && createdEmitterId) {
        const updated = await updateEmitter(createdEmitterId, {
          ...emitterData,
          rfc: emitterData.rfc.toUpperCase(),
          isActive: true,
        });

        setExistingEmitter(updated);
        setSuccess('Emisor actualizado correctamente');
        setTimeout(() => {
          handleNext();
        }, 500);
        return;
      }

      // Si no existe, crear el emisor
      const emitter = await createEmitter({
        ...emitterData,
        rfc: emitterData.rfc.toUpperCase(),
        isActive: true,
      });

      setCreatedEmitterId(emitter.id);
      setExistingEmitter(emitter);
      setSuccess('Emisor creado correctamente');
      setTimeout(() => {
        handleNext();
      }, 500);
    } catch (err) {
      // Si el error es que ya existe un emisor, intentar cargarlo
      if (err.message && err.message.includes('Ya existe un emisor')) {
        await loadExistingEmitter();
        if (existingEmitter || createdEmitterId) {
          setSuccess('Emisor encontrado, continuando...');
          setTimeout(() => {
            handleNext();
          }, 500);
        } else {
          setError(err.message || 'Error al crear el emisor');
        }
      } else {
        setError(err.message || 'Error al crear el emisor');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleStep3Validate = async () => {
    if (!certificates.cerFile || !certificates.keyFile || !certificates.password) {
      setError('Por favor selecciona ambos archivos y proporciona la contraseña');
      return;
    }

    const emitterId = createdEmitterId || (existingEmitter?.id);
    if (!emitterId) {
      setError('Primero debes crear el emisor en el paso anterior');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      
      const result = await validateCertificates(
        certificates.cerFile,
        certificates.keyFile,
        certificates.password,
        emitterId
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
      setLoading(false);
    }
  };

  const handleStep3Next = async () => {
    const emitterId = createdEmitterId || (existingEmitter?.id);
    if (!emitterId) {
      setError('No se encontró el emisor. Por favor regresa al paso anterior.');
      return;
    }

    // Si ya tiene certificados válidos guardados, permitir continuar sin subir archivos
    if (existingEmitter?.hasCertificates && certificateInfo?.isValid) {
      setSuccess('Certificados ya configurados y válidos, continuando...');
      setTimeout(() => {
        handleNext();
      }, 500);
      return;
    }

    // Si no hay archivos nuevos pero ya tiene certificados, continuar
    if (!certificates.cerFile && !certificates.keyFile && (existingEmitter?.hasCertificates || existingEmitter?.cerPem)) {
      setSuccess('Certificados ya configurados, continuando...');
      setTimeout(() => {
        handleNext();
      }, 500);
      return;
    }

    // Validar que todos los campos estén completos si se van a subir nuevos archivos
    if (!certificates.cerFile || !certificates.keyFile || !certificates.password) {
      setError('Por favor selecciona ambos archivos y proporciona la contraseña');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      setSuccess(null);
      
      // Primero validar los certificados automáticamente
      setSuccess('Validando certificados...');
      
      const validationResult = await validateCertificates(
        certificates.cerFile,
        certificates.keyFile,
        certificates.password,
        emitterId
      );

      if (!validationResult.isValid) {
        setError(validationResult.error || 'Los certificados no son válidos. Verifica que los archivos y la contraseña sean correctos.');
        setCertificateInfo(null);
        setLoading(false);
        return;
      }

      // Si la validación es exitosa, guardar los certificados
      setSuccess('Certificados válidos. Guardando...');
      setCertificateInfo(validationResult.certificateInfo);

      await uploadCertificates(
        emitterId,
        certificates.cerFile,
        certificates.keyFile,
        certificates.password
      );

      setSuccess('Certificados guardados correctamente');
      
      // Activar facturación automáticamente después de guardar certificados
      try {
        await updateBillingConfig({
          isEnabled: true,
        });
      } catch (err) {
        // Si falla activar, continuar de todas formas
        console.log('No se pudo activar facturación automáticamente:', err);
      }
      
      setTimeout(() => {
        handleNext();
      }, 500);
    } catch (err) {
      setError(err.message || 'Error al procesar los certificados');
      setCertificateInfo(null);
    } finally {
      setLoading(false);
    }
  };

  // Paso 4 eliminado - la API Key es global del entorno
  // Ahora el paso 3 va directo al paso 4 (confirmación)

  const handleComplete = () => {
    if (onComplete) {
      onComplete();
    }
  };

  const renderStepIndicator = () => {
    return (
      <div className={styles.stepIndicator}>
        {[1, 2, 3, 4].map((step) => (
          <div key={step} className={styles.stepIndicatorItem}>
            <div
              className={`${styles.stepCircle} ${
                step === currentStep
                  ? styles.active
                  : step < currentStep
                  ? styles.completed
                  : ''
              }`}
            >
              {step < currentStep ? <CheckCircle2 size={20} /> : step}
            </div>
            {step < totalSteps && <div className={styles.stepLine} />}
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className={styles.wizardContainer}>
      <div className={styles.wizardHeader}>
        <h2 className={styles.wizardTitle}>Configuración de Facturación Electrónica</h2>
        <p className={styles.wizardSubtitle}>
          Te guiaremos paso a paso para configurar tu facturación CFDI 4.0
        </p>
      </div>

      {renderStepIndicator()}
      
      {/* Cargar configuración existente al iniciar */}
      {useEffect(() => {
        const loadConfig = async () => {
          try {
            const config = await getBillingConfig();
            if (config) {
              setPacConfig({ isEnabled: config.isEnabled || false });
            }
          } catch (err) {
            // Silenciar errores
          }
        };
        loadConfig();
      }, [])}

      <div className={styles.wizardContent}>
        {error && (
          <div className={styles.alertError}>
            <AlertCircle size={20} />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className={styles.alertSuccess}>
            <CheckCircle2 size={20} />
            <span>{success}</span>
          </div>
        )}

        {/* Paso 1: Introducción */}
        {currentStep === 1 && (
          <Step1Introduction onNext={handleStep1Next} />
        )}

        {/* Paso 2: Datos del Emisor */}
        {currentStep === 2 && (
          <Step2EmitterData
            emitterData={emitterData}
            setEmitterData={setEmitterData}
            onNext={handleStep2Next}
            onPrevious={handlePrevious}
            loading={loading}
            existingEmitter={existingEmitter}
          />
        )}

        {/* Paso 3: Certificados */}
        {currentStep === 3 && (
          <Step3Certificates
            certificates={certificates}
            setCertificates={setCertificates}
            certificateInfo={certificateInfo}
            existingEmitter={existingEmitter}
            onNext={handleStep3Next}
            onPrevious={handlePrevious}
            loading={loading}
          />
        )}

        {/* Paso 4: Confirmación */}
        {currentStep === 4 && (
          <Step4Confirmation
            emitterData={emitterData}
            certificateInfo={certificateInfo}
            pacConfig={pacConfig}
            onComplete={handleComplete}
            onPrevious={handlePrevious}
          />
        )}
      </div>
    </div>
  );
};

// Paso 1: Introducción
const Step1Introduction = ({ onNext }) => {
  return (
    <div className={styles.stepContent}>
      <div className={styles.stepIcon}>
        <FileText size={48} />
      </div>
      <h3 className={styles.stepTitle}>Bienvenido a la Facturación Electrónica</h3>
      <div className={styles.stepDescription}>
        <p>
          La facturación electrónica CFDI 4.0 es obligatoria en México para la mayoría de las empresas.
          Te ayudaremos a configurarla paso a paso.
        </p>
        <div className={styles.infoBox}>
          <Info size={20} />
          <div>
            <strong>¿Qué necesitas?</strong>
            <ul>
              <li>Certificados CSD (archivos .cer y .key) del SAT</li>
              <li>Datos fiscales de tu empresa (RFC, razón social, régimen fiscal)</li>
            </ul>
          </div>
        </div>
        <div className={styles.infoBox}>
          <AlertCircle size={20} />
          <div>
            <strong>¿No tienes certificados?</strong>
            <p>
              Puedes obtenerlos en el portal del SAT. Te recomendamos tramitarlos con anticipación
              ya que el proceso puede tardar varios días.
            </p>
            <a
              href="https://www.sat.gob.mx/tramites/obtener-tu-certificado-de-sello-digital"
              target="_blank"
              rel="noopener noreferrer"
              className={styles.externalLink}
            >
              Obtener certificados en el SAT <ExternalLink size={14} />
            </a>
          </div>
        </div>
      </div>
      <div className={styles.stepActions}>
        <Button onClick={onNext} variant="primary">
          Tengo mis certificados
          <ArrowRight size={16} />
        </Button>
      </div>
    </div>
  );
};

// Paso 2: Datos del Emisor
const Step2EmitterData = ({ emitterData, setEmitterData, onNext, onPrevious, loading, existingEmitter }) => {
  const [errors, setErrors] = useState({});

  const handleFieldChange = (field, value) => {
    setEmitterData(prev => ({ ...prev, [field]: value }));
    // Limpiar error del campo
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: null }));
    }
  };

  const validateAndNext = () => {
    const newErrors = {};
    
    if (!emitterData.rfc) newErrors.rfc = 'El RFC es requerido';
    if (!emitterData.razonSocial) newErrors.razonSocial = 'La razón social es requerida';
    if (!emitterData.regimenFiscal) newErrors.regimenFiscal = 'El régimen fiscal es requerido';
    if (!emitterData.domicilioFiscal) newErrors.domicilioFiscal = 'El código postal es requerido';
    
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    onNext();
  };

  return (
    <div className={styles.stepContent}>
      <div className={styles.stepIcon}>
        <User size={48} />
      </div>
      <h3 className={styles.stepTitle}>Datos del Emisor</h3>
      <p className={styles.stepSubtitle}>
        Ingresa los datos fiscales de tu empresa o persona física
      </p>

      {existingEmitter && (
        <div className={styles.alertSuccess}>
          <CheckCircle2 size={20} />
          <div>
            <strong>Emisor existente detectado</strong>
            <p>Se encontró un emisor con RFC {existingEmitter.rfc}. Puedes continuar o modificar los datos.</p>
          </div>
        </div>
      )}

      <div className={styles.formGrid}>
        <div className={styles.formField}>
          <RfcInput
            value={emitterData.rfc}
            onChange={(value) => handleFieldChange('rfc', value)}
            error={errors.rfc}
            required
          />
        </div>

        <div className={styles.formField}>
          <TextInput
            label="Razón Social"
            value={emitterData.razonSocial}
            onChange={(value) => handleFieldChange('razonSocial', value)}
            placeholder="Ej: Mi Empresa S.A. de C.V."
            required
            error={errors.razonSocial}
            helperText="Nombre completo de la empresa o persona física"
          />
        </div>

        <div className={`${styles.formField} ${styles.formFieldFullWidth}`}>
          <RegimenFiscalSelect
            value={emitterData.regimenFiscal}
            onChange={(value) => handleFieldChange('regimenFiscal', value)}
            error={errors.regimenFiscal}
            required
            // RFC: moral = 12 caracteres, física = 13
            tipoPersona={emitterData.rfc && emitterData.rfc.length === 12 ? 'moral' : 'fisica'}
          />
        </div>

        <div className={styles.formField}>
          <TextInput
            label="Código Postal"
            value={emitterData.domicilioFiscal}
            onChange={(value) => handleFieldChange('domicilioFiscal', value.replace(/\D/g, '').slice(0, 5))}
            placeholder="Ej: 12345"
            required
            error={errors.domicilioFiscal}
            helperText="Código postal de 5 dígitos donde se expiden los comprobantes"
            maxLength={5}
          />
        </div>
      </div>

      <div className={styles.stepActions}>
        <Button onClick={onPrevious} variant="secondary">
          <ArrowLeft size={16} />
          Anterior
        </Button>
        <Button onClick={validateAndNext} variant="primary" disabled={loading}>
          {loading ? 'Guardando...' : 'Siguiente'}
          <ArrowRight size={16} />
        </Button>
      </div>
    </div>
  );
};

// Paso 3: Certificados
const Step3Certificates = ({ 
  certificates, 
  setCertificates, 
  certificateInfo,
  existingEmitter,
  onNext, 
  onPrevious, 
  loading 
}) => {
  const handleFileChange = (field, file) => {
    setCertificates(prev => ({ ...prev, [field]: file }));
  };

  const hasExistingValidCertificates = existingEmitter?.hasCertificates && certificateInfo?.isValid;
  const isFormComplete = certificates.cerFile && certificates.keyFile && certificates.password;
  const canContinue = hasExistingValidCertificates || isFormComplete;

  return (
    <div className={styles.stepContent}>
      <div className={styles.stepIcon}>
        <Upload size={48} />
      </div>
      <h3 className={styles.stepTitle}>Carga de Certificados CSD</h3>
      <p className={styles.stepSubtitle}>
        Sube tus archivos .cer y .key obtenidos del SAT
      </p>

      {hasExistingValidCertificates && (
        <div className={styles.alertSuccess}>
          <CheckCircle2 size={20} />
          <div>
            <strong>Certificados ya configurados</strong>
            <p>Ya tienes certificados válidos guardados. Puedes continuar o subir nuevos certificados para actualizarlos.</p>
          </div>
        </div>
      )}

      <div className={styles.certificatesForm}>
        <div className={styles.fileUpload}>
          <label className={styles.fileLabel}>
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
          <label className={styles.fileLabel}>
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

        {certificateInfo && certificateInfo.isValid && (
          <div className={styles.certificateInfo}>
            <CheckCircle2 size={20} className={styles.successIcon} />
            <div>
              <strong>Certificados válidos</strong>
              <p>Número de certificado: {certificateInfo.noCertificado || certificateInfo.certificateInfo?.noCertificado}</p>
              {(certificateInfo.validFrom || certificateInfo.certificateInfo?.validFrom) && (
                <p>
                  Válido desde: {new Date(certificateInfo.validFrom || certificateInfo.certificateInfo.validFrom).toLocaleDateString('es-MX')} hasta:{' '}
                  {new Date(certificateInfo.validTo || certificateInfo.certificateInfo.validTo).toLocaleDateString('es-MX')}
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      <div className={styles.stepActions}>
        <Button onClick={onPrevious} variant="secondary" disabled={loading}>
          <ArrowLeft size={16} />
          Anterior
        </Button>
        <Button 
          onClick={onNext} 
          variant="primary"
          disabled={loading || !canContinue}
        >
          {loading ? 'Procesando...' : hasExistingValidCertificates ? 'Continuar' : 'Guardar y Continuar'}
          <ArrowRight size={16} />
        </Button>
      </div>
    </div>
  );
};

// Paso 4: Confirmación (antes era paso 5)
const Step4Confirmation = ({ emitterData, certificateInfo, pacConfig, onComplete, onPrevious }) => {
  return (
    <div className={styles.stepContent}>
      <div className={styles.stepIcon}>
        <CheckCircle2 size={48} className={styles.successIcon} />
      </div>
      <h3 className={styles.stepTitle}>¡Configuración Completada!</h3>
      <p className={styles.stepSubtitle}>
        Tu facturación electrónica está lista para usar
      </p>

      <div className={styles.confirmationSummary}>
        <div className={styles.summarySection}>
          <h4>Datos del Emisor</h4>
          <div className={styles.summaryRow}>
            <span>RFC:</span>
            <strong>{emitterData.rfc}</strong>
          </div>
          <div className={styles.summaryRow}>
            <span>Razón Social:</span>
            <strong>{emitterData.razonSocial}</strong>
          </div>
          <div className={styles.summaryRow}>
            <span>Régimen Fiscal:</span>
            <strong>{emitterData.regimenFiscal}</strong>
          </div>
        </div>

        {certificateInfo && (
          <div className={styles.summarySection}>
            <h4>Certificados</h4>
            <div className={styles.summaryRow}>
              <span>Número de Certificado:</span>
              <strong>{certificateInfo.noCertificado || certificateInfo.certificateInfo?.noCertificado}</strong>
            </div>
            {(certificateInfo.validTo || certificateInfo.certificateInfo?.validTo) && (
              <div className={styles.summaryRow}>
                <span>Válido hasta:</span>
                <strong>{new Date(certificateInfo.validTo || certificateInfo.certificateInfo.validTo).toLocaleDateString('es-MX')}</strong>
              </div>
            )}
          </div>
        )}

        <div className={styles.summarySection}>
          <h4>Estado</h4>
          <div className={styles.summaryRow}>
            <span>Facturación:</span>
            <strong className={styles.enabled}>
              Configurada y lista
            </strong>
          </div>
          <div className={styles.summaryRow}>
            <span>PAC:</span>
            <strong>FacturaloPlus (configurado globalmente)</strong>
          </div>
        </div>
      </div>

      <div className={styles.stepActions}>
        <Button onClick={onPrevious} variant="secondary">
          <ArrowLeft size={16} />
          Anterior
        </Button>
        <Button onClick={onComplete} variant="primary">
          Ir a Gestión de Facturación
          <ArrowRight size={16} />
        </Button>
      </div>
    </div>
  );
};

export default BillingOnboardingWizard;

