'use client';

import React, { useState, useEffect } from 'react';
import { Palette, Loader2, Check, X } from 'lucide-react';
import styles from './BrandingSettings.module.css';
import TextInput from '../../UI/TextInput/TextInput';
import ImageUploadWithPreview from '../../UI/ImageUploadWithPreview/ImageUploadWithPreview';
import ColorPresetCard from '../OnlineCatalog/ColorPresetCard';
import { COLOR_FAMILIES, COLOR_PRESETS, getPresetsByFamily, getFamilyName, findPresetByColors } from '../OnlineCatalog/colorPresets';
import Button from '../../UI/Button/Button';

const BrandingSettings = () => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [selectedColorFamily, setSelectedColorFamily] = useState(COLOR_FAMILIES.PASTEL);

  const [config, setConfig] = useState({
    pageTitle: '',
    faviconUrl: '',
    logoUrl: '',
    primaryColor: '#0ea5e9',
    secondaryColor: '#64748b'
  });

  useEffect(() => {
    loadBranding();
  }, []);

  const loadBranding = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch('/api/settings/branding');

      if (response.status === 404) {
        // No existe branding, usar valores por defecto
        setConfig({
          pageTitle: '',
          faviconUrl: '',
          logoUrl: '',
          primaryColor: '#0ea5e9',
          secondaryColor: '#64748b'
        });
      } else if (response.ok) {
        const data = await response.json();
        const branding = data.branding || {};
        setConfig({
          pageTitle: branding.pageTitle || '',
          faviconUrl: branding.faviconUrl || '',
          logoUrl: branding.logoUrl || '',
          primaryColor: branding.primaryColor || '#0ea5e9',
          secondaryColor: branding.secondaryColor || '#64748b'
        });
      } else {
        throw new Error('Error al cargar la configuración');
      }
    } catch (error) {
      console.error('Error cargando branding:', error);
      setError('Error al cargar la configuración del branding');
    } finally {
      setLoading(false);
    }
  };

  const handleImageUpload = async (file, field) => {
    if (!file) {
      setConfig(prev => ({ ...prev, [field]: '' }));
      return;
    }

    try {
      setError(null);
      const formData = new FormData();
      formData.append('file', file);

      const endpoint = field === 'logoUrl'
        ? '/api/settings/branding/upload-logo'
        : '/api/settings/branding/upload-favicon';

      const response = await fetch(endpoint, {
        method: 'POST',
        body: formData
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || `Error al subir ${field === 'logoUrl' ? 'el logo' : 'el favicon'}`);
      }

      setConfig(prev => ({ ...prev, [field]: data.url }));
      setSuccess(`${field === 'logoUrl' ? 'Logo' : 'Favicon'} subido exitosamente`);
      setTimeout(() => setSuccess(null), 3000);
    } catch (error) {
      console.error(`Error subiendo ${field}:`, error);
      setError(error.message || `Error al subir ${field === 'logoUrl' ? 'el logo' : 'el favicon'}`);
    }
  };

  const getSelectedPreset = () => {
    return findPresetByColors(config.primaryColor, config.secondaryColor);
  };

  const handlePresetSelect = (preset) => {
    setConfig(prev => ({
      ...prev,
      primaryColor: preset.primaryColor,
      secondaryColor: preset.secondaryColor,
    }));
  };

  // Detectar la familia del preset seleccionado
  useEffect(() => {
    const selectedPreset = findPresetByColors(config.primaryColor, config.secondaryColor);
    if (selectedPreset) {
      // Encontrar la familia del preset
      for (const family of Object.values(COLOR_FAMILIES)) {
        const presetInFamily = COLOR_PRESETS[family].find(p => p.id === selectedPreset.id);
        if (presetInFamily) {
          setSelectedColorFamily(family);
          break;
        }
      }
    }
  }, [config.primaryColor, config.secondaryColor]);

  const handleSave = async () => {
    try {
      setSaving(true);
      setError(null);

      // Validar colores
      if (config.primaryColor && !/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(config.primaryColor)) {
        setError('Color principal inválido. Debe ser un color HEX válido (ej: #0ea5e9)');
        return;
      }

      if (config.secondaryColor && !/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(config.secondaryColor)) {
        setError('Color secundario inválido. Debe ser un color HEX válido (ej: #64748b)');
        return;
      }

      const response = await fetch('/api/settings/branding', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pageTitle: config.pageTitle || null,
          faviconUrl: config.faviconUrl || null,
          logoUrl: config.logoUrl || null,
          primaryColor: config.primaryColor || null,
          secondaryColor: config.secondaryColor || null
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al guardar la configuración');
      }

      setSuccess('Configuración guardada exitosamente');
      setTimeout(() => setSuccess(null), 3000);

      // Recargar la página para aplicar cambios
      setTimeout(() => {
        window.location.reload();
      }, 1500);
    } catch (error) {
      console.error('Error guardando branding:', error);
      setError(error.message || 'Error al guardar la configuración');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className={styles.loadingContainer}>
        <Loader2 className={styles.spinner} />
        <p>Cargando configuración...</p>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.headerContent}>
          <Palette size={24} />
          <div>
            <h2>Branding</h2>
            <p>Personaliza la apariencia de tu POS</p>
          </div>
        </div>
      </div>

      {error && (
        <div className={styles.alertError}>
          <X size={18} />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className={styles.alertSuccess}>
          <Check size={18} />
          <span>{success}</span>
        </div>
      )}

      <div className={styles.content}>
        <div className={styles.section}>
          <h3>Información General</h3>

          <div className={styles.field}>
            <label htmlFor="pageTitle">Título de la Página</label>
            <TextInput
              id="pageTitle"
              value={config.pageTitle}
              onChange={(value) => setConfig(prev => ({ ...prev, pageTitle: value }))}
              placeholder="Ej: Mi Tienda - POS"
            />
            <p className={styles.helpText}>
              Este título se mostrará en la pestaña del navegador
            </p>
          </div>
        </div>

        <div className={styles.section}>
          <h3>Imágenes</h3>

          <div className={styles.field}>
            <ImageUploadWithPreview
              label="Logo"
              value={config.logoUrl}
              onChange={(file) => handleImageUpload(file, 'logoUrl')}
              recommendedDimensions="400×100"
              recommendedRatio="4:1"
              maxSize={5}
            />
            <p className={styles.helpText}>
              El logo se mostrará en el menú lateral del POS
            </p>
          </div>

          <div className={styles.field}>
            <ImageUploadWithPreview
              label="Favicon"
              value={config.faviconUrl}
              onChange={(file) => handleImageUpload(file, 'faviconUrl')}
              accept="image/*,.ico"
              recommendedDimensions="32×32"
              maxSize={1}
            />
            <p className={styles.helpText}>
              El favicon se mostrará en la pestaña del navegador (recomendado: 32x32px o formato .ico)
            </p>
          </div>
        </div>

        <div className={styles.section}>
          <h3>Colores</h3>
          <p className={styles.sectionDescription}>
            Selecciona una familia de colores y elige el preset que mejor represente tu marca. Los colores se aplicarán automáticamente con variaciones (50-900) en todo el POS.
          </p>

          {/* Selector de Familias */}
          <div className={styles.colorFamilySelector}>
            {Object.values(COLOR_FAMILIES).map((family) => (
              <button
                key={family}
                type="button"
                className={`${styles.familyButton} ${selectedColorFamily === family ? styles.familyButtonActive : ''}`}
                onClick={() => setSelectedColorFamily(family)}
              >
                {getFamilyName(family)}
              </button>
            ))}
          </div>

          {/* Grid de Presets */}
          <div className={styles.colorPresetsGrid}>
            {getPresetsByFamily(selectedColorFamily).map((preset) => {
              const selectedPreset = getSelectedPreset();
              const isSelected = selectedPreset?.id === preset.id;
              return (
                <ColorPresetCard
                  key={preset.id}
                  preset={preset}
                  isSelected={isSelected}
                  onClick={() => handlePresetSelect(preset)}
                />
              );
            })}
          </div>
        </div>

        <div className={styles.actions}>
          <Button
            onClick={handleSave}
            disabled={saving}
            variant="primary"
          >
            {saving ? (
              <>
                <Loader2 size={16} className={styles.spinner} />
                <span>Guardando...</span>
              </>
            ) : (
              <span>Guardar Cambios</span>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default BrandingSettings;

