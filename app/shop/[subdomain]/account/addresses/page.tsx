'use client';

import React, { useState, useEffect, useRef } from 'react';
import { MapPin, Plus, Edit, Trash2, Star, X, AlertCircle } from 'lucide-react';
import PhoneInput from '@/components/OnlineCatalog/PhoneInput/PhoneInput';
import styles from './addresses.module.css';

interface Address {
  id: string;
  label: string;
  recipientName: string;
  phone: string | null;
  street: string;
  numberExterior: string | null;
  numberInterior: string | null;
  colony: string | null;
  city: string;
  state: string;
  postalCode: string;
  references: string | null;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

interface AddressResponse {
  ok: boolean;
  addresses: Address[];
  error?: string;
}

export default function AddressesPage() {
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [editingAddress, setEditingAddress] = useState<Address | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const [formData, setFormData] = useState({
    label: '',
    recipientName: '',
    phone: '',
    street: '',
    numberExterior: '',
    numberInterior: '',
    colony: '',
    city: '',
    state: '',
    postalCode: '',
    references: '',
    isDefault: false,
  });

  useEffect(() => {
    loadAddresses();
  }, []);

  const loadAddresses = async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/catalog/customer/addresses');
      const data: AddressResponse = await response.json();

      if (data.ok) {
        setAddresses(data.addresses);
      } else {
        setError(data.error || 'Error al cargar las direcciones');
      }
    } catch (err) {
      console.error('Error loading addresses:', err);
      setError('Error de conexión');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenModal = (address?: Address) => {
    if (address) {
      setEditingAddress(address);
      setFormData({
        label: address.label,
        recipientName: address.recipientName,
        phone: address.phone || '',
        street: address.street,
        numberExterior: address.numberExterior || '',
        numberInterior: address.numberInterior || '',
        colony: address.colony || '',
        city: address.city,
        state: address.state,
        postalCode: address.postalCode,
        references: address.references || '',
        isDefault: address.isDefault,
      });
    } else {
      setEditingAddress(null);
      setFormData({
        label: '',
        recipientName: '',
        phone: '',
        street: '',
        numberExterior: '',
        numberInterior: '',
        colony: '',
        city: '',
        state: '',
        postalCode: '',
        references: '',
        isDefault: addresses.length === 0, // Primera dirección es default por defecto
      });
    }
    setShowModal(true);
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setEditingAddress(null);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);

    try {
      const url = editingAddress
        ? `/api/catalog/customer/addresses/${editingAddress.id}`
        : '/api/catalog/customer/addresses';
      
      const method = editingAddress ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });

      const data = await response.json();

      if (data.ok) {
        setSuccess(
          editingAddress
            ? 'Dirección actualizada exitosamente'
            : 'Dirección creada exitosamente'
        );
        await loadAddresses();
        setTimeout(() => {
          handleCloseModal();
          setSuccess(null);
        }, 1500);
      } else {
        setError(data.error || 'Error al guardar la dirección');
      }
    } catch (err) {
      console.error('Error saving address:', err);
      setError('Error de conexión');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('¿Estás seguro de que deseas eliminar esta dirección?')) {
      return;
    }

    setDeletingId(id);
    setError(null);

    try {
      const response = await fetch(`/api/catalog/customer/addresses/${id}`, {
        method: 'DELETE',
      });

      const data = await response.json();

      if (data.ok) {
        setSuccess('Dirección eliminada exitosamente');
        await loadAddresses();
        setTimeout(() => setSuccess(null), 3000);
      } else {
        setError(data.error || 'Error al eliminar la dirección');
      }
    } catch (err) {
      console.error('Error deleting address:', err);
      setError('Error de conexión');
    } finally {
      setDeletingId(null);
    }
  };

  const handleSetDefault = async (id: string) => {
    try {
      const response = await fetch(`/api/catalog/customer/addresses/${id}`, {
        method: 'PATCH',
      });

      const data = await response.json();

      if (data.ok) {
        setSuccess('Dirección marcada como predeterminada');
        await loadAddresses();
        setTimeout(() => setSuccess(null), 3000);
      } else {
        setError(data.error || 'Error al actualizar la dirección');
      }
    } catch (err) {
      console.error('Error setting default address:', err);
      setError('Error de conexión');
    }
  };

  const formatAddress = (address: Address) => {
    const parts = [
      address.street,
      address.numberExterior && `#${address.numberExterior}`,
      address.numberInterior && `Int. ${address.numberInterior}`,
      address.colony && `Col. ${address.colony}`,
      address.city,
      address.state,
      address.postalCode,
    ].filter(Boolean);

    return parts.join(', ');
  };

  if (loading) {
    return (
      <div className={styles.container}>
        <div className={styles.loading}>Cargando direcciones...</div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div>
          <h1>Mis Direcciones</h1>
          <p>Administra tus direcciones de envío</p>
        </div>
        <button
          className={styles.addButton}
          onClick={() => handleOpenModal()}
        >
          <Plus size={20} />
          Agregar Dirección
        </button>
      </div>

      {error && (
        <div className={styles.alertError}>
          <AlertCircle size={20} />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className={styles.alertSuccess}>
          <span>{success}</span>
        </div>
      )}

      {addresses.length === 0 ? (
        <div className={styles.empty}>
          <MapPin size={48} />
          <p>No tienes direcciones guardadas</p>
          <button
            className={styles.addButton}
            onClick={() => handleOpenModal()}
          >
            <Plus size={20} />
            Agregar Primera Dirección
          </button>
        </div>
      ) : (
        <div className={styles.addressesGrid}>
          {addresses.map((address) => (
            <div
              key={address.id}
              className={`${styles.addressCard} ${address.isDefault ? styles.default : ''}`}
            >
              {address.isDefault && (
                <div className={styles.defaultBadge}>
                  <Star size={16} />
                  <span>Predeterminada</span>
                </div>
              )}

              <div className={styles.addressHeader}>
                <h3>{address.label}</h3>
              </div>

              <div className={styles.addressContent}>
                <p className={styles.recipientName}>{address.recipientName}</p>
                {address.phone && (
                  <p className={styles.phone}>{address.phone}</p>
                )}
                <p className={styles.addressText}>{formatAddress(address)}</p>
                {address.references && (
                  <p className={styles.references}>
                    <strong>Referencias:</strong> {address.references}
                  </p>
                )}
              </div>

              <div className={styles.addressActions}>
                {!address.isDefault && (
                  <button
                    className={styles.setDefaultButton}
                    onClick={() => handleSetDefault(address.id)}
                  >
                    <Star size={16} />
                    Marcar como predeterminada
                  </button>
                )}
                <div className={styles.actionButtons}>
                  <button
                    className={styles.editButton}
                    onClick={() => handleOpenModal(address)}
                  >
                    <Edit size={16} />
                    Editar
                  </button>
                  <button
                    className={styles.deleteButton}
                    onClick={() => handleDelete(address.id)}
                    disabled={deletingId === address.id}
                  >
                    <Trash2 size={16} />
                    {deletingId === address.id ? 'Eliminando...' : 'Eliminar'}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className={styles.modalOverlay} onClick={handleCloseModal}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h2>
                {editingAddress ? 'Editar Dirección' : 'Nueva Dirección'}
              </h2>
              <button className={styles.closeButton} onClick={handleCloseModal}>
                <X size={24} />
              </button>
            </div>

            <div className={styles.modalBody}>
              <form ref={formRef} onSubmit={handleSubmit} className={styles.modalForm}>
              <div className={styles.formGroup}>
                <label htmlFor="label">Etiqueta *</label>
                <input
                  type="text"
                  id="label"
                  value={formData.label}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (value.length <= 50) {
                      setFormData({ ...formData, label: value });
                    }
                  }}
                  placeholder="Casa, Oficina, etc."
                  maxLength={50}
                  required
                />
                <p className={styles.helpText}>Máximo 50 caracteres</p>
              </div>

              <div className={styles.formGroup}>
                <label htmlFor="recipientName">Nombre del Destinatario *</label>
                <input
                  type="text"
                  id="recipientName"
                  value={formData.recipientName}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (value.length <= 100) {
                      setFormData({ ...formData, recipientName: value });
                    }
                  }}
                  maxLength={100}
                  required
                />
                <p className={styles.helpText}>Máximo 100 caracteres</p>
              </div>

              <PhoneInput
                label="Teléfono"
                value={formData.phone}
                onChange={(value: string) => setFormData({ ...formData, phone: value })}
                placeholder="Número de teléfono"
              />

              <div className={styles.formGroup}>
                <label htmlFor="street">Calle *</label>
                <input
                  type="text"
                  id="street"
                  value={formData.street}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (value.length <= 200) {
                      setFormData({ ...formData, street: value });
                    }
                  }}
                  maxLength={200}
                  required
                />
                <p className={styles.helpText}>Máximo 200 caracteres</p>
              </div>

              <div className={styles.formRow}>
                <div className={styles.formGroup}>
                  <label htmlFor="numberExterior">Número Exterior</label>
                  <input
                    type="text"
                    id="numberExterior"
                    value={formData.numberExterior}
                    onChange={(e) => {
                      const value = e.target.value;
                      if (value.length <= 20) {
                        setFormData({ ...formData, numberExterior: value });
                      }
                    }}
                    maxLength={20}
                  />
                  <p className={styles.helpText}>Máximo 20 caracteres</p>
                </div>
                <div className={styles.formGroup}>
                  <label htmlFor="numberInterior">Número Interior</label>
                  <input
                    type="text"
                    id="numberInterior"
                    value={formData.numberInterior}
                    onChange={(e) => {
                      const value = e.target.value;
                      if (value.length <= 20) {
                        setFormData({ ...formData, numberInterior: value });
                      }
                    }}
                    maxLength={20}
                  />
                  <p className={styles.helpText}>Máximo 20 caracteres</p>
                </div>
              </div>

              <div className={styles.formGroup}>
                <label htmlFor="colony">Colonia</label>
                <input
                  type="text"
                  id="colony"
                  value={formData.colony}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (value.length <= 100) {
                      setFormData({ ...formData, colony: value });
                    }
                  }}
                  maxLength={100}
                />
                <p className={styles.helpText}>Máximo 100 caracteres</p>
              </div>

              <div className={styles.formRow}>
                <div className={styles.formGroup}>
                  <label htmlFor="city">Ciudad *</label>
                  <input
                    type="text"
                    id="city"
                    value={formData.city}
                    onChange={(e) => {
                      const value = e.target.value;
                      if (value.length <= 100) {
                        setFormData({ ...formData, city: value });
                      }
                    }}
                    maxLength={100}
                    required
                  />
                  <p className={styles.helpText}>Máximo 100 caracteres</p>
                </div>
                <div className={styles.formGroup}>
                  <label htmlFor="state">Estado *</label>
                  <input
                    type="text"
                    id="state"
                    value={formData.state}
                    onChange={(e) => {
                      const value = e.target.value;
                      if (value.length <= 100) {
                        setFormData({ ...formData, state: value });
                      }
                    }}
                    maxLength={100}
                    required
                  />
                  <p className={styles.helpText}>Máximo 100 caracteres</p>
                </div>
                <div className={styles.formGroup}>
                  <label htmlFor="postalCode">Código Postal *</label>
                  <input
                    type="text"
                    id="postalCode"
                    value={formData.postalCode}
                    onChange={(e) => {
                      const value = e.target.value.replace(/\D/g, ''); // Solo números
                      if (value.length <= 10) {
                        setFormData({ ...formData, postalCode: value });
                      }
                    }}
                    maxLength={10}
                    required
                  />
                  <p className={styles.helpText}>Máximo 10 caracteres (solo números)</p>
                </div>
              </div>

              <div className={styles.formGroup}>
                <label htmlFor="references">Referencias</label>
                <textarea
                  id="references"
                  value={formData.references}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (value.length <= 500) {
                      setFormData({ ...formData, references: value });
                    }
                  }}
                  maxLength={500}
                  rows={3}
                />
                <p className={styles.helpText}>Máximo 500 caracteres</p>
              </div>

              <div className={styles.formGroup}>
                <label className={styles.checkboxLabel}>
                  <input
                    type="checkbox"
                    checked={formData.isDefault}
                    onChange={(e) => setFormData({ ...formData, isDefault: e.target.checked })}
                  />
                  <span>Marcar como dirección predeterminada</span>
                </label>
              </div>
              </form>
            </div>

            <div className={styles.modalFooter}>
              <button
                type="button"
                className={styles.cancelButton}
                onClick={handleCloseModal}
                disabled={saving}
              >
                Cancelar
              </button>
              <button
                type="button"
                className={styles.saveButton}
                onClick={() => {
                  if (formRef.current) {
                    formRef.current.requestSubmit();
                  }
                }}
                disabled={saving}
              >
                {saving ? 'Guardando...' : editingAddress ? 'Actualizar' : 'Crear'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

