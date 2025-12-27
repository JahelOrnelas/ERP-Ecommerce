'use client';

import React, { useState, useRef } from 'react';
import { Upload, X, Image as ImageIcon, Loader2, AlertCircle, CheckCircle, Edit2, Trash2 } from 'lucide-react';
import styles from './ImageUploadWithPreview.module.css';

const ImageUploadWithPreview = ({
  value,
  onChange,
  label,
  accept = 'image/*',
  maxSize = 5, // MB
  recommendedDimensions,
  recommendedRatio,
  required = false,
  error,
  disabled = false,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState(null);
  const [imageInfo, setImageInfo] = useState(null);
  const fileInputRef = useRef(null);

  const handleDragOver = (e) => {
    e.preventDefault();
    if (!disabled) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);

    if (disabled) return;

    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      handleFile(files[0]);
    }
  };

  const handleFileSelect = (e) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      handleFile(files[0]);
    }
  };

  const handleFile = async (file) => {
    setUploadError(null);

    // Validar tipo de archivo
    if (!file.type.startsWith('image/')) {
      setUploadError('El archivo debe ser una imagen');
      return;
    }

    // Validar tamaño
    const fileSizeMB = file.size / (1024 * 1024);
    if (fileSizeMB > maxSize) {
      setUploadError(`El archivo es muy grande. Máximo ${maxSize}MB`);
      return;
    }

    // Leer dimensiones de la imagen
    const img = new Image();
    const reader = new FileReader();

    reader.onload = (e) => {
      img.src = e.target.result;
      img.onload = () => {
        const width = img.width;
        const height = img.height;
        const ratio = (width / height).toFixed(2);

        setImageInfo({
          width,
          height,
          ratio,
          size: fileSizeMB.toFixed(2),
        });

        // Validar dimensiones recomendadas (advertencia, no error)
        if (recommendedDimensions) {
          const [recWidth, recHeight] = recommendedDimensions.split('×').map(d => parseInt(d));
          if (width < recWidth * 0.5 || height < recHeight * 0.5) {
            setUploadError(`Imagen muy pequeña. Recomendado: ${recommendedDimensions}px`);
          }
        }
      };
    };

    reader.readAsDataURL(file);

    // Llamar a onChange con el archivo
    if (onChange) {
      onChange(file);
    }
  };

  const handleRemove = () => {
    if (onChange) {
      onChange(null);
    }
    setImageInfo(null);
    setUploadError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleClick = () => {
    if (!disabled && fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  const hasImage = value && (typeof value === 'string' || value instanceof File);

  return (
    <div className={styles.container}>
      {label && (
        <label className={styles.label}>
          {label}
          {required && <span className={styles.required}>*</span>}
        </label>
      )}

      {/* Recomendaciones */}
      {(recommendedDimensions || recommendedRatio) && (
        <div className={styles.recommendations}>
          <AlertCircle size={14} className={styles.recIcon} />
          <div className={styles.recText}>
            {recommendedDimensions && <span>Dimensiones: {recommendedDimensions}px</span>}
            {recommendedRatio && <span>Ratio: {recommendedRatio}</span>}
            <span>Tamaño máximo: {maxSize}MB</span>
          </div>
        </div>
      )}

      {/* Input file siempre disponible */}
      <input
        ref={fileInputRef}
        type="file"
        accept={accept}
        onChange={handleFileSelect}
        className={styles.fileInput}
        disabled={disabled}
      />

      {/* Área de upload o preview */}
      {!hasImage ? (
        <div
          className={`${styles.uploadArea} ${isDragging ? styles.dragging : ''} ${disabled ? styles.disabled : ''}`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={handleClick}
        >
          {isUploading ? (
            <>
              <Loader2 size={40} className={styles.uploadingIcon} />
              <p className={styles.uploadingText}>Subiendo imagen...</p>
            </>
          ) : (
            <>
              <Upload size={40} className={styles.uploadIcon} />
              <div>
                <p className={styles.uploadText}>
                  <strong>Haz clic para seleccionar</strong>
                  <span style={{ display: 'block', marginTop: '4px', fontWeight: 400, fontSize: '0.875rem' }}>
                    o arrastra una imagen aquí
                  </span>
                </p>
                <p className={styles.uploadHint}>
                  {accept === 'image/*' ? 'PNG, JPG, SVG' : accept} • Máximo {maxSize}MB
                </p>
              </div>
            </>
          )}
        </div>
      ) : (
        <div className={styles.previewContainer}>
          <div className={styles.previewCard}>
            <div className={styles.previewImageWrapper}>
              <div className={styles.previewImage}>
                <img
                  src={typeof value === 'string' ? value : URL.createObjectURL(value)}
                  alt="Preview del logo"
                  className={styles.image}
                />
              </div>
              <div className={styles.previewOverlay}>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleClick();
                  }}
                  className={styles.changeButton}
                  disabled={disabled}
                  title="Cambiar imagen"
                >
                  <Edit2 size={18} />
                  <span>Cambiar</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRemove();
                  }}
                  className={styles.removeButton}
                  disabled={disabled}
                  title="Eliminar imagen"
                >
                  <Trash2 size={18} />
                </button>
              </div>
            </div>

            {imageInfo && (
              <div className={styles.imageInfo}>
                <div className={styles.infoItem}>
                  <CheckCircle size={16} className={styles.successIcon} />
                  <span className={styles.infoLabel}>Dimensiones:</span>
                  <span className={styles.infoValue}>{imageInfo.width} × {imageInfo.height}px</span>
                </div>
                <div className={styles.infoDivider} />
                <div className={styles.infoItem}>
                  <span className={styles.infoLabel}>Tamaño:</span>
                  <span className={styles.infoValue}>{imageInfo.size}MB</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Errores */}
      {(error || uploadError) && (
        <div className={styles.error}>
          <AlertCircle size={14} />
          <span>{error || uploadError}</span>
        </div>
      )}
    </div>
  );
};

export default ImageUploadWithPreview;
