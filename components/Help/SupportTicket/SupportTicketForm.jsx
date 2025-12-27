'use client';

import React, { useState, useRef } from 'react';
import { Upload, X, Loader2, CheckCircle, AlertCircle } from 'lucide-react';
import styles from './SupportTicketForm.module.css';

// Módulos del sistema
const MODULES = [
  { id: 'pos', name: 'POS y Ventas' },
  { id: 'facturacion', name: 'Facturación y Timbres' },
  { id: 'catalogo-linea', name: 'Catálogo en Línea' },
  { id: 'permisos', name: 'Permisos y Roles' },
  { id: 'cajas', name: 'Cajas Registradoras' },
  { id: 'productos', name: 'Productos y Catálogo' },
  { id: 'configuracion', name: 'Configuración General' },
  { id: 'otros', name: 'Otros' }
];

// Pantallas por módulo
const SCREENS_BY_MODULE = {
  pos: [
    { id: 'pos-main', name: 'Pantalla Principal del POS' },
    { id: 'pos-checkout', name: 'Panel de Checkout' },
    { id: 'pos-tickets', name: 'Gestión de Tickets' },
    { id: 'pos-productos', name: 'Búsqueda de Productos' }
  ],
  facturacion: [
    { id: 'fact-config', name: 'Configuración de Facturación' },
    { id: 'fact-emisores', name: 'Emisores' },
    { id: 'fact-timbres', name: 'Timbres y Paquetes' },
    { id: 'fact-invoices', name: 'Lista de Facturas' }
  ],
  'catalogo-linea': [
    { id: 'cat-config', name: 'Configuración del Catálogo' },
    { id: 'cat-preview', name: 'Vista Previa' }
  ],
  permisos: [
    { id: 'perm-roles', name: 'Roles' },
    { id: 'perm-usuarios', name: 'Usuarios' }
  ],
  cajas: [
    { id: 'caja-sesiones', name: 'Sesiones de Caja' },
    { id: 'caja-movimientos', name: 'Movimientos' }
  ],
  productos: [
    { id: 'prod-lista', name: 'Lista de Productos' },
    { id: 'prod-form', name: 'Formulario de Producto' },
    { id: 'prod-import', name: 'Importar Productos' },
    { id: 'prod-caracteristicas', name: 'Características' }
  ],
  configuracion: [
    { id: 'config-sucursales', name: 'Sucursales' },
    { id: 'config-impresoras', name: 'Impresoras' },
    { id: 'config-series', name: 'Series y Folios' },
    { id: 'config-branding', name: 'Branding' }
  ],
  otros: []
};

// Operaciones comunes
const OPERATIONS = [
  { id: 'ver', name: 'Ver' },
  { id: 'crear', name: 'Crear' },
  { id: 'editar', name: 'Editar' },
  { id: 'eliminar', name: 'Eliminar' },
  { id: 'configurar', name: 'Configurar' },
  { id: 'otra', name: 'Otra' }
];

const SupportTicketForm = ({ onSuccess }) => {
  const [formData, setFormData] = useState({
    module: '',
    screen: '',
    operation: '',
    subject: '',
    description: ''
  });
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);
  const fileInputRef = useRef(null);

  const availableScreens = formData.module ? (SCREENS_BY_MODULE[formData.module] || []) : [];

  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value,
      // Reset screen when module changes
      ...(field === 'module' ? { screen: '' } : {})
    }));
    setError(null);
  };

  const handleImageSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validar tipo
    if (!file.type.startsWith('image/')) {
      setError('Solo se permiten archivos de imagen');
      return;
    }

    // Validar tamaño (5MB)
    if (file.size > 5 * 1024 * 1024) {
      setError('La imagen no debe exceder 5MB');
      return;
    }

    setImageFile(file);
    setError(null);

    // Crear preview
    const reader = new FileReader();
    reader.onloadend = () => {
      setImagePreview(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const removeImage = () => {
    setImageFile(null);
    setImagePreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const uploadImage = async () => {
    if (!imageFile) return null;

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', imageFile);

      const response = await fetch('/api/support/upload-image', {
        method: 'POST',
        body: formData
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Error al subir la imagen');
      }

      const data = await response.json();
      return data.url;
    } catch (err) {
      console.error('Error uploading image:', err);
      throw err;
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    // Validaciones
    if (!formData.module) {
      setError('Por favor selecciona un módulo');
      return;
    }

    if (!formData.subject.trim()) {
      setError('Por favor ingresa un asunto');
      return;
    }

    if (!formData.description.trim()) {
      setError('Por favor describe el problema o duda');
      return;
    }

    setSubmitting(true);

    try {
      // Subir imagen si hay una
      let imageUrl = null;
      if (imageFile) {
        imageUrl = await uploadImage();
      }

      // Crear ticket
      const response = await fetch('/api/support/tickets', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          ...formData,
          imageUrl
        })
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Error al crear el ticket');
      }

      // Éxito
      setSuccess(true);

      // Reset form
      setFormData({
        module: '',
        screen: '',
        operation: '',
        subject: '',
        description: ''
      });
      removeImage();

      // Callback después de 2 segundos
      setTimeout(() => {
        if (onSuccess) {
          onSuccess();
        }
      }, 2000);

    } catch (err) {
      console.error('Error creating ticket:', err);
      setError(err.message || 'Error al crear el ticket. Por favor intenta de nuevo.');
    } finally {
      setSubmitting(false);
    }
  };

  if (success) {
    return (
      <div className={styles.successState}>
        <CheckCircle size={48} className={styles.successIcon} />
        <h3 className={styles.successTitle}>¡Ticket creado exitosamente!</h3>
        <p className={styles.successMessage}>
          Hemos recibido tu ticket de soporte. Te responderemos lo antes posible.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className={styles.form}>
      {/* Module */}
      <div className={styles.formGroup}>
        <label className={styles.label}>
          Módulo <span className={styles.required}>*</span>
        </label>
        <select
          value={formData.module}
          onChange={(e) => handleInputChange('module', e.target.value)}
          className={styles.select}
          required
        >
          <option value="">Selecciona un módulo</option>
          {MODULES.map(module => (
            <option key={module.id} value={module.id}>
              {module.name}
            </option>
          ))}
        </select>
      </div>

      {/* Screen */}
      {availableScreens.length > 0 && (
        <div className={styles.formGroup}>
          <label className={styles.label}>
            Pantalla
          </label>
          <select
            value={formData.screen}
            onChange={(e) => handleInputChange('screen', e.target.value)}
            className={styles.select}
          >
            <option value="">Selecciona una pantalla (opcional)</option>
            {availableScreens.map(screen => (
              <option key={screen.id} value={screen.id}>
                {screen.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Operation */}
      <div className={styles.formGroup}>
        <label className={styles.label}>
          Operación
        </label>
        <select
          value={formData.operation}
          onChange={(e) => handleInputChange('operation', e.target.value)}
          className={styles.select}
        >
          <option value="">Selecciona una operación (opcional)</option>
          {OPERATIONS.map(op => (
            <option key={op.id} value={op.id}>
              {op.name}
            </option>
          ))}
        </select>
      </div>

      {/* Subject */}
      <div className={styles.formGroup}>
        <label className={styles.label}>
          Asunto <span className={styles.required}>*</span>
        </label>
        <input
          type="text"
          value={formData.subject}
          onChange={(e) => handleInputChange('subject', e.target.value)}
          className={styles.input}
          placeholder="Resumen breve del problema o duda"
          required
          maxLength={200}
        />
      </div>

      {/* Description */}
      <div className={styles.formGroup}>
        <label className={styles.label}>
          Descripción <span className={styles.required}>*</span>
        </label>
        <textarea
          value={formData.description}
          onChange={(e) => handleInputChange('description', e.target.value)}
          className={styles.textarea}
          placeholder="Describe detalladamente el problema, duda o bug que encontraste..."
          rows={6}
          required
        />
        <p className={styles.helperText}>
          Sé lo más específico posible. Incluye pasos para reproducir el problema si aplica.
        </p>
      </div>

      {/* Image Upload */}
      <div className={styles.formGroup}>
        <label className={styles.label}>
          Imagen (opcional)
        </label>
        {!imagePreview ? (
          <div className={styles.uploadArea}>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleImageSelect}
              className={styles.fileInput}
              disabled={uploading}
            />
            <div className={styles.uploadContent}>
              <Upload size={24} className={styles.uploadIcon} />
              <p className={styles.uploadText}>
                Haz clic para seleccionar una imagen o arrastra aquí
              </p>
              <p className={styles.uploadHint}>
                Máximo 5MB. Formatos: JPG, PNG, WebP
              </p>
            </div>
          </div>
        ) : (
          <div className={styles.imagePreview}>
            <img src={imagePreview} alt="Preview" className={styles.previewImage} />
            <button
              type="button"
              onClick={removeImage}
              className={styles.removeImageButton}
              disabled={uploading}
            >
              <X size={18} />
            </button>
            {uploading && (
              <div className={styles.uploadingOverlay}>
                <Loader2 size={24} className={styles.uploadingSpinner} />
                <span>Subiendo...</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Error */}
      {error && (
        <div className={styles.errorMessage}>
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {/* Submit Button */}
      <div className={styles.actions}>
        <button
          type="submit"
          className={styles.submitButton}
          disabled={submitting || uploading}
        >
          {submitting ? (
            <>
              <Loader2 size={18} className={styles.buttonSpinner} />
              <span>Enviando...</span>
            </>
          ) : (
            <span>Enviar Ticket</span>
          )}
        </button>
      </div>
    </form>
  );
};

export default SupportTicketForm;
