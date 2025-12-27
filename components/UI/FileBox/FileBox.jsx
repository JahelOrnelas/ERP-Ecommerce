import React, { useState, useRef } from 'react';
import { Upload, X, FileIcon, Eye, Info } from 'lucide-react';
import styles from './FileBox.module.css';

/**
 * FileBox - Componente reutilizable para subir archivos
 * @param {Object} props
 * @param {string} props.label - Etiqueta del campo
 * @param {File|string} props.value - Archivo actual o URL del archivo
 * @param {function} props.onChange - Función callback cuando se selecciona un archivo
 * @param {function} props.onDelete - Función callback cuando se elimina un archivo
 * @param {boolean} props.required - Si el campo es requerido
 * @param {string} props.error - Mensaje de error
 * @param {string} props.helperText - Texto de ayuda
 * @param {boolean} props.disabled - Si el campo está deshabilitado
 * @param {string} props.accept - Tipos de archivo aceptados
 * @param {number} props.maxSize - Tamaño máximo en MB
 * @param {boolean} props.showPreview - Mostrar preview del archivo
 * @param {string} props.recommendation - Recomendación de medidas (texto opcional)
 */
const FileBox = ({
  label,
  value,
  onChange,
  onDelete,
  required = false,
  error,
  helperText,
  disabled = false,
  accept = "image/*,application/pdf",
  maxSize = 5, // MB
  showPreview = true,
  placeholder = "Haz clic para seleccionar un archivo o arrastra aquí",
  recommendation,
  ...props
}) => {
  const [isDragOver, setIsDragOver] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [previewUrl, setPreviewUrl] = useState(null);
  const fileInputRef = useRef(null);

  // Determinar si hay un archivo
  const hasFile = value && (value instanceof File || typeof value === 'string');
  const fileName = value instanceof File ? value.name : (typeof value === 'string' ? value.split('/').pop() : '');
  const isImage = hasFile && (
    (value instanceof File && value.type.startsWith('image/')) ||
    (typeof value === 'string' && /\.(jpg|jpeg|png|gif|webp)$/i.test(value))
  );

  // Generar URL de preview
  React.useEffect(() => {
    if (value instanceof File && showPreview) {
      const url = URL.createObjectURL(value);
      setPreviewUrl(url);
      return () => URL.revokeObjectURL(url);
    } else if (typeof value === 'string' && showPreview) {
      setPreviewUrl(value);
    } else {
      setPreviewUrl(null);
    }
  }, [value, showPreview]);

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);

    if (disabled) return;

    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      handleFileSelect(files[0]);
    }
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
    const file = e.target.files[0];
    if (file) {
      handleFileSelect(file);
    }
  };

  const handleFileSelect = (file) => {
    // Validar tamaño
    if (maxSize && file.size > maxSize * 1024 * 1024) {
      alert(`El archivo debe ser menor a ${maxSize}MB`);
      return;
    }

    // Validar tipo
    if (accept && !isFileTypeAllowed(file, accept)) {
      alert('Tipo de archivo no permitido');
      return;
    }

    if (onChange) {
      onChange(file);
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

  const handleBoxClick = () => {
    if (!disabled && fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  const handleDeleteFile = (e) => {
    e.stopPropagation();
    if (onDelete) {
      onDelete();
    }
    if (onChange) {
      onChange(null);
    }
    // Limpiar input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handlePreview = (e) => {
    e.stopPropagation();
    if (previewUrl) {
      window.open(previewUrl, '_blank');
    }
  };

  const containerClasses = [
    styles.container,
    error && styles.containerError,
    disabled && styles.containerDisabled
  ].filter(Boolean).join(' ');

  const fileBoxClasses = [
    styles.fileBox,
    isDragOver && styles.dragOver,
    isFocused && styles.focused,
    hasFile && styles.hasFile,
    error && styles.error,
    disabled && styles.disabled
  ].filter(Boolean).join(' ');

  const labelClasses = [
    styles.label,
    hasFile && styles.labelWithFile,
    error && styles.labelError,
    disabled && styles.labelDisabled
  ].filter(Boolean).join(' ');

  return (
    <div className={containerClasses}>
      <div className={labelClasses}>
        {label} {required && <span className={styles.required}>*</span>}
      </div>

      <div
        className={fileBoxClasses}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onClick={handleBoxClick}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        tabIndex={disabled ? -1 : 0}
        role="button"
        aria-label={label}
      >
        <input
          ref={fileInputRef}
          type="file"
          onChange={handleFileInputChange}
          accept={accept}
          disabled={disabled}
          className={styles.hiddenInput}
          {...props}
        />

        {hasFile ? (
          <div className={styles.fileContent}>
            {/* Preview del archivo */}
            {showPreview && isImage && previewUrl && (
              <div className={styles.imagePreview}>
                <img
                  src={previewUrl}
                  alt={fileName}
                  className={styles.previewImage}
                />
              </div>
            )}

            {/* Información del archivo */}
            <div className={styles.fileInfo}>
              <div className={styles.fileHeader}>
                <FileIcon size={20} className={styles.fileIcon} />
                <span className={styles.fileName}>{fileName}</span>
              </div>

              {value instanceof File && (
                <div className={styles.fileSize}>
                  {(value.size / 1024 / 1024).toFixed(2)} MB
                </div>
              )}
            </div>

            {/* Acciones */}
            <div className={styles.fileActions}>
              {showPreview && previewUrl && (
                <button
                  type="button"
                  onClick={handlePreview}
                  className={styles.actionButton}
                  title="Ver archivo"
                >
                  <Eye size={16} />
                </button>
              )}

              {!disabled && (
                <button
                  type="button"
                  onClick={handleDeleteFile}
                  className={`${styles.actionButton} ${styles.deleteButton}`}
                  title="Eliminar archivo"
                >
                  <X size={16} />
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className={styles.emptyContent}>
            <Upload size={32} className={styles.uploadIcon} />
            <div className={styles.uploadText}>
              <span className={styles.primaryText}>{placeholder}</span>
              <span className={styles.secondaryText}>
                {accept.includes('image') && 'Imágenes'}
                {accept.includes('image') && accept.includes('pdf') && ' o '}
                {accept.includes('pdf') && 'PDF'}
                {maxSize && ` - Máximo ${maxSize}MB`}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Recomendación de medidas */}
      {recommendation && !hasFile && (
        <div className={styles.recommendationBox}>
          <Info size={14} className={styles.recommendationIcon} />
          <span className={styles.recommendationText}>{recommendation}</span>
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

export default FileBox;


