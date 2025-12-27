'use client';

import React, { useState, useEffect } from 'react';
import { ArrowLeft, Loader2, AlertCircle } from 'lucide-react';
import { useInvoiceTemplates } from '../../../../hooks/useInvoiceTemplates';
import InvoiceTemplateConfig from './InvoiceTemplateConfig';
import InvoiceTemplatePreview from './InvoiceTemplatePreview';
import Button from '../../../UI/Button/Button';
import { useGlobalToast } from '../../../../contexts/ToastContext';
import styles from './InvoiceTemplatesSettings.module.css';

/**
 * Componente principal de configuración de plantillas de factura
 * Layout de 2 columnas: configuración a la izquierda, preview a la derecha
 */
const InvoiceTemplatesSettings = ({ onBack }) => {
  const { showSuccess, showError: showErrorToast } = useGlobalToast();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [template, setTemplate] = useState(null);
  const [config, setConfig] = useState({
    primaryColor: '#000000',
    logoUrl: null,
    fontFamily: 'Arial, sans-serif',
    fontSizeHeader: 14,
    fontSizeBody: 10,
    textAlignment: 'left',
    lineHeight: 1.4,
    layoutVariant: 'classic-vertical',
    marginTop: 0.5,
    marginRight: 0.5,
    marginBottom: 0.5,
    marginLeft: 0.5,
    watermarkUrl: null,
    watermarkOpacity: 0.3,
    watermarkPosition: 'center'
  });

  const { getDefaultTemplate, createTemplate, updateTemplate } = useInvoiceTemplates();

  useEffect(() => {
    loadTemplate();
  }, []);

  const loadTemplate = async () => {
    try {
      setLoading(true);
      setError(null);
      const defaultTemplate = await getDefaultTemplate();
      
      if (defaultTemplate) {
        setTemplate(defaultTemplate);
        setConfig({
          primaryColor: defaultTemplate.primaryColor || '#000000',
          logoUrl: defaultTemplate.logoUrl || null,
          fontFamily: defaultTemplate.fontFamily || 'Arial, sans-serif',
          fontSizeHeader: defaultTemplate.fontSizeHeader || 14,
          fontSizeBody: defaultTemplate.fontSizeBody || 10,
          textAlignment: defaultTemplate.textAlignment || 'left',
          lineHeight: defaultTemplate.config?.lineHeight ?? 1.4,
          layoutVariant: defaultTemplate.layoutVariant || 'classic-vertical',
          marginTop: defaultTemplate.config?.marginTop ?? 0.5,
          marginRight: defaultTemplate.config?.marginRight ?? 0.5,
          marginBottom: defaultTemplate.config?.marginBottom ?? 0.5,
          marginLeft: defaultTemplate.config?.marginLeft ?? 0.5,
          watermarkUrl: defaultTemplate.config?.watermarkUrl || null,
          watermarkOpacity: defaultTemplate.config?.watermarkOpacity ?? 0.3,
          watermarkPosition: defaultTemplate.config?.watermarkPosition || 'center'
        });
      } else {
        // Si no hay plantilla, usar valores por defecto
        setConfig({
          primaryColor: '#000000',
          logoUrl: null,
          fontFamily: 'Arial, sans-serif',
          fontSizeHeader: 14,
          fontSizeBody: 10,
          textAlignment: 'left',
          lineHeight: 1.4,
          layoutVariant: 'classic-vertical',
          marginTop: 0.5,
          marginRight: 0.5,
          marginBottom: 0.5,
          marginLeft: 0.5,
          watermarkUrl: null,
          watermarkOpacity: 0.3,
          watermarkPosition: 'center'
        });
      }
    } catch (err) {
      console.error('Error cargando plantilla:', err);
      setError(err.message || 'Error al cargar la plantilla');
      // Aún así, mostrar valores por defecto para que el usuario pueda configurar
      setConfig({
        primaryColor: '#000000',
        logoUrl: null,
        fontFamily: 'Arial, sans-serif',
        fontSizeHeader: 14,
        fontSizeBody: 10,
        textAlignment: 'left',
        layoutVariant: 'classic-vertical',
        marginTop: 0.5,
        marginRight: 0.5,
        marginBottom: 0.5,
        marginLeft: 0.5
      });
    } finally {
      setLoading(false);
    }
  };

  const handleConfigChange = (newConfig) => {
    setConfig(prev => ({ ...prev, ...newConfig }));
  };

  const handleSave = async () => {
    try {
      setLoading(true);
      setError(null);

      if (template) {
        await updateTemplate(template.id, {
          primaryColor: config.primaryColor,
          logoUrl: config.logoUrl,
          fontFamily: config.fontFamily,
          fontSizeHeader: config.fontSizeHeader || 14,
          fontSizeBody: config.fontSizeBody || 10,
          textAlignment: config.textAlignment,
          layoutVariant: config.layoutVariant,
          name: template.name || 'Plantilla Principal',
          config: {
            watermarkUrl: config.watermarkUrl || null,
            watermarkOpacity: config.watermarkOpacity ?? 0.3,
            watermarkPosition: config.watermarkPosition || 'center',
            lineHeight: config.lineHeight ?? 1.4,
            marginTop: config.marginTop ?? 0.2,
            marginRight: config.marginRight ?? 0.2,
            marginBottom: config.marginBottom ?? 0.2,
            marginLeft: config.marginLeft ?? 0.2
          }
        });
      } else {
        const newTemplate = await createTemplate({
          primaryColor: config.primaryColor,
          logoUrl: config.logoUrl,
          fontFamily: config.fontFamily,
          fontSizeHeader: config.fontSizeHeader || 14,
          fontSizeBody: config.fontSizeBody || 10,
          textAlignment: config.textAlignment,
          layoutVariant: config.layoutVariant,
          name: 'Plantilla Principal',
          isDefault: true,
          config: {
            watermarkUrl: config.watermarkUrl || null,
            watermarkOpacity: config.watermarkOpacity ?? 0.3,
            watermarkPosition: config.watermarkPosition || 'center',
            lineHeight: config.lineHeight ?? 1.4,
            marginTop: config.marginTop ?? 0.2,
            marginRight: config.marginRight ?? 0.2,
            marginBottom: config.marginBottom ?? 0.2,
            marginLeft: config.marginLeft ?? 0.2
          }
        });
        setTemplate(newTemplate);
      }

      // Mostrar mensaje de éxito con Toast
      showSuccess('Plantilla Guardada', 'La plantilla se ha guardado correctamente');
    } catch (err) {
      console.error('Error guardando plantilla:', err);
      const errorMessage = err.message || 'Error al guardar la plantilla';
      setError(errorMessage);
      showErrorToast('Error al Guardar', errorMessage);
    } finally {
      setLoading(false);
    }
  };

  if (loading && !template) {
    return (
      <div className={styles.loadingContainer}>
        <Loader2 size={32} className={styles.spinner} />
        <p>Cargando plantilla...</p>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          {onBack && (
            <button onClick={onBack} className={styles.backButton}>
              <ArrowLeft size={20} />
            </button>
          )}
          <div>
            <h2 className={styles.title}>Plantillas de Factura</h2>
            <p className={styles.subtitle}>
              Personaliza el diseño de tus facturas PDF
            </p>
          </div>
        </div>
        <Button onClick={handleSave} variant="primary" disabled={loading}>
          Guardar Cambios
        </Button>
      </div>

      {error && (
        <div className={styles.alertError}>
          <AlertCircle size={20} />
          <span>{error}</span>
        </div>
      )}

      <div className={styles.content}>
        <div className={styles.configColumn}>
          <InvoiceTemplateConfig
            config={config}
            onConfigChange={handleConfigChange}
            loading={loading}
          />
        </div>
        <div className={styles.previewColumn}>
          <InvoiceTemplatePreview
            config={config}
            template={template}
          />
        </div>
      </div>
    </div>
  );
};

export default InvoiceTemplatesSettings;

