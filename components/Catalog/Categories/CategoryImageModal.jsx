'use client';

import React, { useState, useEffect } from 'react';
import { X, Image as ImageIcon, Save } from 'lucide-react';
import Button from '../../UI/Button/Button';
import FileBox from '../../UI/FileBox/FileBox';
import { useGlobalToast } from '../../../contexts/ToastContext';
import styles from './CategoryImageModal.module.css';

const CategoryImageModal = ({
  isOpen,
  onClose,
  category,
  onSave,
  loading = false,
}) => {
  const { showSuccess, showError } = useGlobalToast();
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState(null);

  // Inicializar con la imagen existente de la categoría
  useEffect(() => {
    if (isOpen && category) {
      if (category.imageUrl) {
        setPreviewUrl(category.imageUrl);
      } else {
        setPreviewUrl(null);
      }
      setSelectedFile(null);
    }
  }, [isOpen, category]);

  const handleFileSelect = (file) => {
    setSelectedFile(file);
    if (file) {
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);
    }
  };

  const handleDeleteFile = () => {
    setSelectedFile(null);
    // Si había una imagen existente, restaurar el preview
    if (category?.imageUrl) {
      setPreviewUrl(category.imageUrl);
    } else {
      setPreviewUrl(null);
    }
  };

  const handleSave = async () => {
    if (!category) return;

    try {
      setUploading(true);

      let imageUrl = category.imageUrl || null;

      // Si hay un archivo nuevo, subirlo
      if (selectedFile) {
        const formData = new FormData();
        formData.append('file', selectedFile);

        const uploadResponse = await fetch('/api/categories/upload-image', {
          method: 'POST',
          body: formData,
        });

        const uploadData = await uploadResponse.json();

        if (!uploadResponse.ok) {
          throw new Error(uploadData.error || 'Error al subir la imagen');
        }

        imageUrl = uploadData.url;
      }

      // Actualizar la categoría con la nueva URL (o null si se eliminó)
      const updateResponse = await fetch(`/api/categories/${category.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: category.name,
          imageUrl: imageUrl,
        }),
      });

      const updateData = await updateResponse.json();

      if (!updateResponse.ok) {
        throw new Error(updateData.error || 'Error al actualizar la categoría');
      }

      showSuccess('Imagen de categoría actualizada correctamente');
      
      // Llamar al callback para actualizar la categoría en el componente padre
      if (onSave) {
        onSave({
          ...category,
          imageUrl: imageUrl,
        });
      }

      onClose();
    } catch (error) {
      console.error('Error al guardar imagen:', error);
      showError(error.message || 'Error al guardar la imagen');
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveImage = async () => {
    if (!category) return;

    try {
      setUploading(true);

      // Actualizar la categoría con imageUrl null
      const updateResponse = await fetch(`/api/categories/${category.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: category.name,
          imageUrl: null,
        }),
      });

      const updateData = await updateResponse.json();

      if (!updateResponse.ok) {
        throw new Error(updateData.error || 'Error al eliminar la imagen');
      }

      showSuccess('Imagen eliminada correctamente');
      
      // Llamar al callback para actualizar la categoría en el componente padre
      if (onSave) {
        onSave({
          ...category,
          imageUrl: null,
        });
      }

      setPreviewUrl(null);
      setSelectedFile(null);
      onClose();
    } catch (error) {
      console.error('Error al eliminar imagen:', error);
      showError(error.message || 'Error al eliminar la imagen');
    } finally {
      setUploading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        {/* Header del modal */}
        <div className={styles.header}>
          <div className={styles.headerContent}>
            <div className={styles.titleSection}>
              <div className={styles.titleIcon}>
                <ImageIcon size={24} />
              </div>
              <div>
                <h2 className={styles.title}>Imagen de Categoría</h2>
                <p className={styles.subtitle}>
                  {category?.name || 'Cargar imagen'}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className={styles.closeButton}
              aria-label="Cerrar modal"
              disabled={uploading}
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Contenido del modal */}
        <div className={styles.content}>
          <FileBox
            label="Imagen de la categoría"
            value={selectedFile || (previewUrl ? previewUrl : null)}
            onChange={handleFileSelect}
            onDelete={handleDeleteFile}
            accept="image/jpeg,image/png,image/webp"
            maxSize={5}
            showPreview={true}
            recommendation="Recomendado: 200x200px o superior (se mostrará a 60x60px)"
            disabled={uploading}
          />
        </div>

        {/* Footer del modal */}
        <div className={styles.footer}>
          <div className={styles.footerActions}>
            {previewUrl && (
              <Button
                onClick={handleRemoveImage}
                variant="danger"
                disabled={uploading || loading}
              >
                Eliminar Imagen
              </Button>
            )}
            <div className={styles.rightActions}>
              <Button
                onClick={onClose}
                variant="secondary"
                disabled={uploading || loading}
              >
                Cancelar
              </Button>
              <Button
                onClick={handleSave}
                variant="primary"
                disabled={uploading || loading || (!selectedFile && !previewUrl)}
                icon={<Save size={16} />}
              >
                {uploading ? 'Guardando...' : 'Guardar'}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CategoryImageModal;

