'use client';

import React, { useRef } from 'react';
import { Upload, X, Palette, Type, AlignLeft, AlignCenter, AlignRight, Layout, Maximize2, Droplets, Image } from 'lucide-react';
import { useGlobalToast } from '../../../../contexts/ToastContext';
import styles from './InvoiceTemplateConfig.module.css';

/**
 * Componente de configuración de plantilla
 * Columna izquierda con todos los controles
 */
const InvoiceTemplateConfig = ({ config, onConfigChange, loading }) => {
  const { showError: showErrorToast } = useGlobalToast();
  const fileInputRef = useRef(null);
  const watermarkInputRef = useRef(null);

  const handleColorChange = (e) => {
    onConfigChange({ primaryColor: e.target.value });
  };

  const handleLogoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Validar tipo de archivo
    if (!file.type.startsWith('image/')) {
      showErrorToast('Archivo Inválido', 'Por favor selecciona un archivo de imagen');
      return;
    }

    // Validar tamaño (max 2MB)
    if (file.size > 2 * 1024 * 1024) {
      showErrorToast('Archivo Demasiado Grande', 'El archivo es demasiado grande. Máximo 2MB');
      return;
    }

    try {
      // Subir archivo al servidor
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/billing/invoice-templates/upload-logo', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Error al subir el logo');
      }

      const data = await response.json();
      
      // Guardar la URL relativa en lugar de base64
      onConfigChange({ logoUrl: data.url });
    } catch (error) {
      console.error('Error subiendo logo:', error);
      showErrorToast('Error al Subir Logo', error.message || 'Error al subir el logo. Por favor intenta de nuevo.');
    }
  };

  const handleRemoveLogo = () => {
    onConfigChange({ logoUrl: null });
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleFontFamilyChange = (e) => {
    onConfigChange({ fontFamily: e.target.value });
  };

  const handleAlignmentChange = (alignment) => {
    onConfigChange({ textAlignment: alignment });
  };

  const handleWatermarkUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showErrorToast('Archivo Inválido', 'Por favor selecciona un archivo de imagen');
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      showErrorToast('Archivo Demasiado Grande', 'El archivo es demasiado grande. Máximo 2MB');
      return;
    }

    try {
      // Subir archivo al servidor
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/billing/invoice-templates/upload-watermark', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Error al subir la marca de agua');
      }

      const data = await response.json();
      
      // Guardar la URL relativa en lugar de base64
      onConfigChange({ watermarkUrl: data.url });
    } catch (error) {
      console.error('Error subiendo marca de agua:', error);
      showErrorToast('Error al Subir Marca de Agua', error.message || 'Error al subir la marca de agua. Por favor intenta de nuevo.');
    }
  };

  const handleRemoveWatermark = () => {
    onConfigChange({ watermarkUrl: null });
    if (watermarkInputRef.current) {
      watermarkInputRef.current.value = '';
    }
  };

  const handleWatermarkOpacityChange = (e) => {
    onConfigChange({ watermarkOpacity: parseFloat(e.target.value) / 100 });
  };

  const handleWatermarkPositionChange = (e) => {
    onConfigChange({ watermarkPosition: e.target.value });
  };

  const handleLayoutVariantChange = (variant) => {
    onConfigChange({ layoutVariant: variant });
  };

  const layoutVariants = [
    {
      id: 'classic-vertical',
      name: 'Clásica vertical',
      description: 'Diseño tradicional con logo arriba, bloques apilados de emisor y receptor, tabla de conceptos y totales al pie'
    },
    {
      id: 'corporate-color',
      name: 'Encabezado corporativo a color',
      description: 'Banda superior a color estilo profesional, recuadros destacados para folio y totales'
    },
    {
      id: 'two-columns',
      name: 'Dos columnas informativas',
      description: 'Información fiscal en columna izquierda (60%), resumen y totales en columna derecha (40%)'
    },
    {
      id: 'global-extended',
      name: 'Factura global / detalle extendido',
      description: 'Diseño optimizado para factura global con subtabla de traslados y descripción detallada de impuestos'
    }
  ];

  return (
    <div className={styles.container}>
      <div className={styles.section}>
        <label className={styles.label}>
          <Palette size={16} />
          Color Principal
        </label>
        <div className={styles.colorPickerContainer}>
          <input
            type="color"
            value={config.primaryColor}
            onChange={handleColorChange}
            className={styles.colorPicker}
            disabled={loading}
          />
          <input
            type="text"
            value={config.primaryColor}
            onChange={(e) => onConfigChange({ primaryColor: e.target.value })}
            className={styles.colorInput}
            disabled={loading}
            placeholder="#000000"
          />
        </div>
        <p className={styles.helperText}>
          Color que se usará para encabezados y elementos destacados
        </p>
      </div>

      <div className={styles.section}>
        <label className={styles.label}>
          <Upload size={16} />
          Logo de la Empresa
        </label>
        {config.logoUrl ? (
          <div className={styles.logoPreview}>
            <img src={config.logoUrl} alt="Logo preview" className={styles.logoImage} />
            <button
              onClick={handleRemoveLogo}
              className={styles.removeLogoButton}
              disabled={loading}
            >
              <X size={16} />
            </button>
          </div>
        ) : (
          <div className={styles.logoUploadArea}>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleLogoUpload}
              className={styles.fileInput}
              disabled={loading}
            />
            <Upload size={24} className={styles.uploadIcon} />
            <p className={styles.uploadText}>
              Haz clic para subir o arrastra una imagen
            </p>
            <p className={styles.uploadHint}>
              PNG, JPG (máx. 2MB)
            </p>
          </div>
        )}
      </div>

      <div className={styles.section}>
        <label className={styles.label}>
          <Type size={16} />
          Tipo de Fuente
        </label>
        <select
          value={config.fontFamily}
          onChange={handleFontFamilyChange}
          className={styles.select}
          disabled={loading}
        >
          <option value="Arial, sans-serif">Arial</option>
          <option value="Helvetica, sans-serif">Helvetica</option>
          <option value="'Times New Roman', serif">Times New Roman</option>
          <option value="Georgia, serif">Georgia</option>
          <option value="'Courier New', monospace">Courier New</option>
          <option value="Verdana, sans-serif">Verdana</option>
          <option value="'Trebuchet MS', sans-serif">Trebuchet MS</option>
          <option value="'Comic Sans MS', cursive">Comic Sans MS</option>
          <option value="Impact, sans-serif">Impact</option>
          <option value="'Lucida Console', monospace">Lucida Console</option>
          <option value="Tahoma, sans-serif">Tahoma</option>
          <option value="'Palatino Linotype', serif">Palatino Linotype</option>
        </select>
        <p className={styles.helperText}>
          Fuente que se usará en toda la factura
        </p>
      </div>


      <div className={styles.section}>
        <label className={styles.label}>
          Alineación de Textos
        </label>
        <div className={styles.alignmentButtons}>
          <button
            onClick={() => handleAlignmentChange('left')}
            className={`${styles.alignmentButton} ${config.textAlignment === 'left' ? styles.active : ''}`}
            disabled={loading}
            title="Izquierda"
          >
            <AlignLeft size={20} />
          </button>
          <button
            onClick={() => handleAlignmentChange('center')}
            className={`${styles.alignmentButton} ${config.textAlignment === 'center' ? styles.active : ''}`}
            disabled={loading}
            title="Centro"
          >
            <AlignCenter size={20} />
          </button>
          <button
            onClick={() => handleAlignmentChange('right')}
            className={`${styles.alignmentButton} ${config.textAlignment === 'right' ? styles.active : ''}`}
            disabled={loading}
            title="Derecha"
          >
            <AlignRight size={20} />
          </button>
        </div>
      </div>


      <div className={styles.section}>
        <label className={styles.label}>
          <Layout size={16} />
          Variante de Layout
        </label>
        <div className={styles.layoutVariants}>
          {layoutVariants.map((variant) => (
            <button
              key={variant.id}
              onClick={() => handleLayoutVariantChange(variant.id)}
              className={`${styles.layoutVariantCard} ${config.layoutVariant === variant.id ? styles.active : ''}`}
              disabled={loading}
            >
              <div className={styles.layoutVariantContent}>
                <h4 className={styles.layoutVariantName}>{variant.name}</h4>
                <p className={styles.layoutVariantDescription}>{variant.description}</p>
              </div>
            </button>
          ))}
        </div>
      </div>


      <div className={styles.section}>
        <label className={styles.label}>
          <Droplets size={16} />
          Marca de Agua
        </label>
        {config.watermarkUrl ? (
          <div className={styles.logoPreview}>
            <img src={config.watermarkUrl} alt="Watermark preview" className={styles.logoImage} />
            <button
              onClick={handleRemoveWatermark}
              className={styles.removeLogoButton}
              disabled={loading}
            >
              <X size={16} />
            </button>
          </div>
        ) : (
          <div className={styles.logoUploadArea}>
            <input
              ref={watermarkInputRef}
              type="file"
              accept="image/*"
              onChange={handleWatermarkUpload}
              className={styles.fileInput}
              disabled={loading}
            />
            <Image size={24} className={styles.uploadIcon} />
            <p className={styles.uploadText}>
              Haz clic para subir marca de agua
            </p>
            <p className={styles.uploadHint}>
              PNG, JPG (máx. 2MB) - Recomendado: PNG con transparencia
            </p>
          </div>
        )}
        
        {config.watermarkUrl && (
          <>
            <div className={styles.section} style={{ marginTop: '15px', paddingTop: '15px', borderTop: '1px solid #ddd' }}>
              <label className={styles.label}>
                Opacidad de Marca de Agua
              </label>
              <div className={styles.sliderContainer}>
              <input
                type="range"
                min="10"
                max="60"
                step="5"
                value={(config.watermarkOpacity || 0.3) * 100}
                onChange={handleWatermarkOpacityChange}
                className={styles.slider}
                disabled={loading}
              />
              <span className={styles.sliderValue}>{Math.round((config.watermarkOpacity || 0.3) * 100)}%</span>
              </div>
              <p className={styles.helperText}>
                Controla qué tan transparente será la marca de agua (recomendado: 20-40%, máximo 60%)
              </p>
            </div>

            <div className={styles.section} style={{ marginTop: '0', paddingTop: '15px' }}>
              <label className={styles.label}>
                Posición de Marca de Agua
              </label>
              <select
                value={config.watermarkPosition || 'center'}
                onChange={handleWatermarkPositionChange}
                className={styles.select}
                disabled={loading}
              >
                <option value="center">Centrada (una sola imagen al centro)</option>
                <option value="repeat">Mosaico (repetida en toda la hoja)</option>
              </select>
              <p className={styles.helperText}>
                Cómo se mostrará la marca de agua en el documento
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default InvoiceTemplateConfig;

