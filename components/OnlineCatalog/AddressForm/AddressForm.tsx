'use client';

import React, { useState } from 'react';
import { X } from 'lucide-react';
import { CreateAddressRequest, CustomerAddress } from '@/types/address';
import styles from './AddressForm.module.css';

interface AddressFormProps {
  address?: CustomerAddress;
  onSave: (address: CreateAddressRequest) => Promise<void>;
  onCancel: () => void;
  primaryColor?: string;
}

export function AddressForm({ address, onSave, onCancel, primaryColor }: AddressFormProps) {
  const [formData, setFormData] = useState<CreateAddressRequest>({
    label: address?.label || '',
    firstName: address?.firstName || '',
    lastName: address?.lastName || '',
    phone: address?.phone || '',
    street: address?.street || '',
    numberExterior: address?.numberExterior || '',
    numberInterior: address?.numberInterior || '',
    colony: address?.colony || '',
    city: address?.city || '',
    state: address?.state || '',
    postalCode: address?.postalCode || '',
    references: address?.references || '',
    isDefault: address?.isDefault || false,
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target;
    const checked = (e.target as HTMLInputElement).checked;

    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Validar campos requeridos
    if (!formData.label || !formData.firstName || !formData.lastName || !formData.street || 
        !formData.city || !formData.state || !formData.postalCode) {
      setError('Por favor completa todos los campos obligatorios');
      return;
    }

    setIsSubmitting(true);

    try {
      await onSave(formData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar la dirección');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={styles.overlay}>
      <div className={styles.modal}>
        <div className={styles.header}>
          <h2 className={styles.title}>
            {address ? 'Editar Dirección' : 'Nueva Dirección'}
          </h2>
          <button onClick={onCancel} className={styles.closeButton}>
            <X size={24} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className={styles.form}>
          <div className={styles.formContent}>
            {error && (
              <div className={styles.error}>
                {error}
              </div>
            )}

            <div className={styles.formGroup}>
            <label htmlFor="label" className={styles.label}>
              Etiqueta * <span className={styles.hint}>(Ej: Casa, Oficina, etc.)</span>
            </label>
            <input
              type="text"
              id="label"
              name="label"
              value={formData.label}
              onChange={handleChange}
              className={styles.input}
              placeholder="Casa"
              required
            />
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="firstName" className={styles.label}>
              Nombre del destinatario *
            </label>
            <input
              type="text"
              id="firstName"
              name="firstName"
              value={formData.firstName}
              onChange={handleChange}
              className={styles.input}
              placeholder="Juan"
              required
            />
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="lastName" className={styles.label}>
              Apellido del destinatario *
            </label>
            <input
              type="text"
              id="lastName"
              name="lastName"
              value={formData.lastName}
              onChange={handleChange}
              className={styles.input}
              placeholder="Pérez"
              required
            />
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="phone" className={styles.label}>
              Teléfono
            </label>
            <input
              type="tel"
              id="phone"
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              className={styles.input}
              placeholder="5512345678"
            />
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="street" className={styles.label}>
              Calle *
            </label>
            <input
              type="text"
              id="street"
              name="street"
              value={formData.street}
              onChange={handleChange}
              className={styles.input}
              placeholder="Av. Insurgentes"
              required
            />
          </div>

          <div className={styles.formRow}>
            <div className={styles.formGroup}>
              <label htmlFor="numberExterior" className={styles.label}>
                Número Exterior
              </label>
              <input
                type="text"
                id="numberExterior"
                name="numberExterior"
                value={formData.numberExterior}
                onChange={handleChange}
                className={styles.input}
                placeholder="123"
              />
            </div>

            <div className={styles.formGroup}>
              <label htmlFor="numberInterior" className={styles.label}>
                Número Interior
              </label>
              <input
                type="text"
                id="numberInterior"
                name="numberInterior"
                value={formData.numberInterior}
                onChange={handleChange}
                className={styles.input}
                placeholder="Depto 4"
              />
            </div>
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="colony" className={styles.label}>
              Colonia
            </label>
            <input
              type="text"
              id="colony"
              name="colony"
              value={formData.colony}
              onChange={handleChange}
              className={styles.input}
              placeholder="Roma Norte"
            />
          </div>

          <div className={styles.formRow}>
            <div className={styles.formGroup}>
              <label htmlFor="city" className={styles.label}>
                Ciudad *
              </label>
              <input
                type="text"
                id="city"
                name="city"
                value={formData.city}
                onChange={handleChange}
                className={styles.input}
                placeholder="Ciudad de México"
                required
              />
            </div>

            <div className={styles.formGroup}>
              <label htmlFor="state" className={styles.label}>
                Estado *
              </label>
              <input
                type="text"
                id="state"
                name="state"
                value={formData.state}
                onChange={handleChange}
                className={styles.input}
                placeholder="CDMX"
                required
              />
            </div>
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="postalCode" className={styles.label}>
              Código Postal *
            </label>
            <input
              type="text"
              id="postalCode"
              name="postalCode"
              value={formData.postalCode}
              onChange={handleChange}
              className={styles.input}
              placeholder="06700"
              required
              maxLength={5}
            />
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="references" className={styles.label}>
              Referencias
            </label>
            <textarea
              id="references"
              name="references"
              value={formData.references}
              onChange={handleChange}
              className={styles.textarea}
              placeholder="Entre calles, puntos de referencia, etc."
              rows={3}
            />
          </div>

            <div className={styles.checkboxGroup}>
              <input
                type="checkbox"
                id="isDefault"
                name="isDefault"
                checked={formData.isDefault}
                onChange={handleChange}
                className={styles.checkbox}
              />
              <label htmlFor="isDefault" className={styles.checkboxLabel}>
                Establecer como dirección predeterminada
              </label>
            </div>
          </div>

          <div className={styles.actions}>
            <button
              type="button"
              onClick={onCancel}
              className={styles.cancelButton}
              disabled={isSubmitting}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className={styles.submitButton}
              style={{ backgroundColor: primaryColor || '#007bff' }}
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Guardando...' : 'Guardar Dirección'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

