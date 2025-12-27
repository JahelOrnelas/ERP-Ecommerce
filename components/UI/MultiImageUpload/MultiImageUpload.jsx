'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Upload, X, ChevronUp, ChevronDown, GripVertical, Info } from 'lucide-react';
import styles from './MultiImageUpload.module.css';

/**
 * MultiImageUpload - Componente para subir y gestionar múltiples imágenes
 * @param {Object} props
 * @param {string} props.label - Etiqueta del campo
 * @param {Array} props.value - Array de imágenes: [{id?: string, url: string, file?: File, position: number}]
 * @param {function} props.onChange - Función callback cuando cambian las imágenes
 * @param {boolean} props.required - Si el campo es requerido
 * @param {string} props.error - Mensaje de error
 * @param {string} props.helperText - Texto de ayuda
 * @param {boolean} props.disabled - Si el campo está deshabilitado
 * @param {string} props.accept - Tipos de archivo aceptados
 * @param {number} props.maxSize - Tamaño máximo en MB
 * @param {number} props.maxImages - Número máximo de imágenes (default: 8)
 */
const MultiImageUpload = ({
  label,
  value = [],
  onChange,
  required = false,
  error,
  helperText,
  disabled = false,
  accept = "image/jpeg,image/png,image/webp",
  maxSize = 5, // MB
  maxImages = 8,
  placeholder = "Haz clic para seleccionar imágenes o arrastra aquí",
  ...props
}) => {
  const [isDragOver, setIsDragOver] = useState(false);
  const [previewUrls, setPreviewUrls] = useState({});
  const fileInputRef = useRef(null);

  // Generar URLs de preview para archivos File
  useEffect(() => {
    const urls = {};
    value.forEach((img, index) => {
      if (img.file instanceof File) {
        const url = URL.createObjectURL(img.file);
        urls[index] = url;
      } else if (img.url) {
        urls[index] = img.url;
      }
    });
    setPreviewUrls(urls);

    // Cleanup URLs cuando se desmonte o cambien
    return () => {
      Object.values(urls).forEach(url => {
        if (url.startsWith('blob:')) {
          URL.revokeObjectURL(url);
        }
      });
    };
  }, [value]);

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);

    if (disabled) return;

    const files = Array.from(e.dataTransfer.files);
    handleFiles(files);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    if (!disabled) {
      setIsDragOver(true);
    }
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const handleFileInputChange = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) {
      handleFiles(files);
    }
    // Limpiar input para permitir seleccionar el mismo archivo de nuevo
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleFiles = (files) => {
    const imageFiles = files.filter(file => file.type.startsWith('image/'));
    
    if (imageFiles.length === 0) {
      alert('Solo se permiten archivos de imagen');
      return;
    }

    const currentCount = value.length;
    const remainingSlots = maxImages - currentCount;
    
    if (imageFiles.length > remainingSlots) {
      alert(`Solo puedes agregar ${remainingSlots} imagen${remainingSlots > 1 ? 'es' : ''} más (máximo ${maxImages})`);
      return;
    }

    const newImages = imageFiles.map((file, index) => {
      // Validar tamaño
      if (maxSize && file.size > maxSize * 1024 * 1024) {
        alert(`El archivo "${file.name}" es demasiado grande (máximo ${maxSize}MB)`);
        return null;
      }

      // Validar tipo
      if (accept && !isFileTypeAllowed(file, accept)) {
        alert(`El archivo "${file.name}" no es un tipo permitido`);
        return null;
      }

      return {
        file,
        url: '', // Se generará preview desde el file
        position: currentCount + index,
      };
    }).filter(Boolean);

    if (newImages.length > 0 && onChange) {
      onChange([...value, ...newImages]);
    }
  };

  const isFileTypeAllowed = (file, acceptedTypes) => {
    const types = acceptedTypes.split(',').map(t => t.trim());
    return types.some(type => {
      if (type.startsWith('.')) {
        return file.name.toLowerCase().endsWith(type.toLowerCase());
      } else if (type.includes('*')) {
        const [category] = type.split('/');
        return file.type.startsWith(category + '/');
      } else {
        return file.type === type;
      }
    });
  };

  const handleDelete = (index) => {
    if (disabled) return;
    
    const newImages = value
      .filter((_, i) => i !== index)
      .map((img, i) => ({
        ...img,
        position: i
      }));
    
    if (onChange) {
      onChange(newImages);
    }
  };

  const handleMoveUp = (index) => {
    if (disabled || index === 0) return;

    const newImages = [...value];
    [newImages[index - 1], newImages[index]] = [newImages[index], newImages[index - 1]];
    newImages[index - 1].position = index - 1;
    newImages[index].position = index;

    if (onChange) {
      onChange(newImages);
    }
  };

  const handleMoveDown = (index) => {
    if (disabled || index === value.length - 1) return;

    const newImages = [...value];
    [newImages[index], newImages[index + 1]] = [newImages[index + 1], newImages[index]];
    newImages[index].position = index;
    newImages[index + 1].position = index + 1;

    if (onChange) {
      onChange(newImages);
    }
  };

  const handleBoxClick = () => {
    if (!disabled && value.length < maxImages && fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  const handlePreview = (url) => {
    if (url) {
      window.open(url, '_blank');
    }
  };

  const canAddMore = value.length < maxImages;

  return (
    <div className={styles.container}>
      <div className={`${styles.label} ${error ? styles.labelError : ''} ${disabled ? styles.labelDisabled : ''}`}>
        {label} {required && <span className={styles.required}>*</span>}
        {value.length > 0 && (
          <span className={styles.counter}>
            ({value.length}/{maxImages})
          </span>
        )}
      </div>

      {/* Grid de imágenes */}
      {value.length > 0 && (
        <div className={styles.imagesGrid}>
          {value.map((img, index) => {
            const previewUrl = previewUrls[index] || img.url;
            return (
              <div key={index} className={styles.imageCard}>
                <div className={styles.imagePreview}>
                  {previewUrl && (
                    <img
                      src={previewUrl}
                      alt={`Imagen ${index + 1}`}
                      className={styles.previewImage}
                      onClick={() => handlePreview(previewUrl)}
                    />
                  )}
                  <div className={styles.imageOverlay}>
                    <div className={styles.imageActions}>
                      <button
                        type="button"
                        onClick={() => handleMoveUp(index)}
                        className={styles.actionButton}
                        title="Mover arriba"
                        disabled={disabled || index === 0}
                      >
                        <ChevronUp size={16} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveDown(index)}
                        className={styles.actionButton}
                        title="Mover abajo"
                        disabled={disabled || index === value.length - 1}
                      >
                        <ChevronDown size={16} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(index)}
                        className={`${styles.actionButton} ${styles.deleteButton}`}
                        title="Eliminar"
                        disabled={disabled}
                      >
                        <X size={16} />
                      </button>
                    </div>
                  </div>
                  <div className={styles.imagePosition}>
                    {index + 1}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Zona de drop/upload */}
      {canAddMore && (
        <div
          className={`${styles.uploadBox} ${isDragOver ? styles.dragOver : ''} ${error ? styles.error : ''} ${disabled ? styles.disabled : ''}`}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onClick={handleBoxClick}
          role="button"
          tabIndex={disabled ? -1 : 0}
          aria-label={label}
        >
          <input
            ref={fileInputRef}
            type="file"
            onChange={handleFileInputChange}
            accept={accept}
            disabled={disabled}
            multiple
            className={styles.hiddenInput}
            {...props}
          />

          <div className={styles.uploadContent}>
            <Upload size={32} className={styles.uploadIcon} />
            <div className={styles.uploadText}>
              <span className={styles.primaryText}>{placeholder}</span>
              <span className={styles.secondaryText}>
                {accept.includes('image') && 'Solo imágenes'}
                {maxSize && ` - Máximo ${maxSize}MB cada una`}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Recomendación de medidas - Después del FileBox */}
      {canAddMore && (
        <div className={styles.recommendationBox}>
          <Info size={14} className={styles.recommendationIcon} />
          <span className={styles.recommendationText}>
            Recomendación: Ratio 4:3 (ancho:alto) - Medidas sugeridas: <strong>800×600px</strong>, <strong>1000×750px</strong> o <strong>1200×900px</strong>
          </span>
        </div>
      )}

      {(error || helperText) && (
        <div className={`${styles.helperText} ${error ? styles.helperError : ''}`}>
          {error || helperText}
        </div>
      )}
    </div>
  );
};

export default MultiImageUpload;

