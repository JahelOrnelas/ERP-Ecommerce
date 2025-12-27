'use client';

import { useState } from 'react';
import { User, Phone, Mail, Plus, X } from 'lucide-react';
import { useGlobalToast } from '../../../contexts/ToastContext';
import styles from './QuickCreateCustomer.module.css';

const QuickCreateCustomer = ({ onCustomerCreated, onCancel }) => {
  const { showSuccess, showError } = useGlobalToast();
  
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: ''
  });
  const [errors, setErrors] = useState({});
  const [isCreating, setIsCreating] = useState(false);

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    // Limpiar error del campo cuando el usuario empieza a escribir
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: null }));
    }
  };

  const validate = () => {
    const newErrors = {};
    
    if (!formData.name.trim()) {
      newErrors.name = 'El nombre es requerido';
    }
    
    if (formData.phone && !/^[0-9+\-\s()]+$/.test(formData.phone)) {
      newErrors.phone = 'Teléfono inválido';
    }
    
    if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = 'Email inválido';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!validate()) {
      return;
    }
    
    setIsCreating(true);
    
    try {
      const response = await fetch('/api/customers', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: formData.name.trim(),
          phone: formData.phone.trim() || null,
          email: formData.email.trim() || null,
        }),
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al crear el cliente');
      }
      
      const data = await response.json();
      
      // Mostrar toast de éxito
      showSuccess('Cliente Creado', 'El cliente se ha creado correctamente');
      
      if (onCustomerCreated) {
        onCustomerCreated(data.customer);
      }
    } catch (error) {
      console.error('Error creando cliente:', error);
      showError('Error al crear cliente', error.message || 'Ocurrió un error inesperado');
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h4>
          <Plus size={20} />
          Crear Nuevo Cliente
        </h4>
        {onCancel && (
          <button
            className={styles.closeButton}
            onClick={onCancel}
            type="button"
            title="Cancelar"
          >
            <X size={18} />
          </button>
        )}
      </div>
      
      <form onSubmit={handleSubmit} className={styles.form}>
        <div className={styles.field}>
          <label className={styles.label}>
            <User size={14} />
            Nombre <span className={styles.required}>*</span>
          </label>
          <input
            type="text"
            className={`${styles.input} ${errors.name ? styles.inputError : ''}`}
            value={formData.name}
            onChange={(e) => handleChange('name', e.target.value)}
            placeholder="Nombre completo del cliente"
            autoFocus
            disabled={isCreating}
          />
          {errors.name && <span className={styles.error}>{errors.name}</span>}
        </div>
        
        <div className={styles.field}>
          <label className={styles.label}>
            <Phone size={14} />
            Teléfono
          </label>
          <input
            type="tel"
            className={`${styles.input} ${errors.phone ? styles.inputError : ''}`}
            value={formData.phone}
            onChange={(e) => handleChange('phone', e.target.value)}
            placeholder="Número de teléfono (opcional)"
            disabled={isCreating}
          />
          {errors.phone && <span className={styles.error}>{errors.phone}</span>}
        </div>
        
        <div className={styles.field}>
          <label className={styles.label}>
            <Mail size={14} />
            Email
          </label>
          <input
            type="email"
            className={`${styles.input} ${errors.email ? styles.inputError : ''}`}
            value={formData.email}
            onChange={(e) => handleChange('email', e.target.value)}
            placeholder="Correo electrónico (opcional)"
            disabled={isCreating}
          />
          {errors.email && <span className={styles.error}>{errors.email}</span>}
        </div>
        
        <div className={styles.actions}>
          {onCancel && (
            <button
              type="button"
              className={styles.cancelButton}
              onClick={onCancel}
              disabled={isCreating}
            >
              Cancelar
            </button>
          )}
          <button
            type="submit"
            className={styles.submitButton}
            disabled={isCreating || !formData.name.trim()}
          >
            {isCreating ? (
              <>
                <div className={styles.spinner}></div>
                Creando...
              </>
            ) : (
              <>
                <Plus size={16} />
                Crear Cliente
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default QuickCreateCustomer;
