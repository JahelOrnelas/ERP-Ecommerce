'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Plus, MapPin } from 'lucide-react';
import { CustomerAddress, CreateAddressRequest } from '@/types/address';
import { AddressCard } from '../AddressCard';
import { AddressForm } from '../AddressForm';
import styles from './AddressSelector.module.css';

interface AddressSelectorProps {
  customerId: string;
  onAddressSelected: (address: CustomerAddress) => void;
  primaryColor?: string;
  hideHeader?: boolean;
  hideDescription?: boolean;
  autoSelectDefault?: boolean;
}

export function AddressSelector({ customerId, onAddressSelected, primaryColor, hideHeader = false, hideDescription = false, autoSelectDefault = true }: AddressSelectorProps) {
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingAddress, setEditingAddress] = useState<CustomerAddress | undefined>(undefined);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const hasAutoSelectedRef = useRef(false);
  const onAddressSelectedRef = useRef(onAddressSelected);

  // Mantener la referencia más reciente de onAddressSelected
  useEffect(() => {
    onAddressSelectedRef.current = onAddressSelected;
  }, [onAddressSelected]);

  // Cargar direcciones del customer
  const fetchAddresses = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const response = await fetch('/api/customers/me/addresses');
      
      if (!response.ok) {
        throw new Error('Error al cargar las direcciones');
      }

      const data = await response.json();
      setAddresses(data.addresses || []);

      // Seleccionar automáticamente la dirección por defecto solo si autoSelectDefault es true
      // y solo una vez (evitar múltiples llamadas)
      if (autoSelectDefault && !hasAutoSelectedRef.current) {
        const defaultAddress = data.addresses?.find((addr: CustomerAddress) => addr.isDefault);
        if (defaultAddress) {
          setSelectedId(defaultAddress.id);
          onAddressSelectedRef.current(defaultAddress);
          hasAutoSelectedRef.current = true;
        }
      } else if (!autoSelectDefault) {
        // Si no hay auto-selección, solo marcar la dirección por defecto visualmente
        const defaultAddress = data.addresses?.find((addr: CustomerAddress) => addr.isDefault);
        if (defaultAddress) {
          setSelectedId(defaultAddress.id);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar las direcciones');
    } finally {
      setIsLoading(false);
    }
  }, [customerId, autoSelectDefault]);

  useEffect(() => {
    hasAutoSelectedRef.current = false; // Reset al cambiar customerId o autoSelectDefault
    fetchAddresses();
  }, [fetchAddresses]);

  const handleSelectAddress = (address: CustomerAddress) => {
    setSelectedId(address.id);
    onAddressSelected(address);
  };

  const handleSaveAddress = async (addressData: CreateAddressRequest) => {
    try {
      const url = editingAddress
        ? `/api/customers/me/addresses/${editingAddress.id}`
        : '/api/customers/me/addresses';
      
      const method = editingAddress ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(addressData),
      });

      if (!response.ok) {
        throw new Error('Error al guardar la dirección');
      }

      const data = await response.json();
      
      // Actualizar lista de direcciones
      await fetchAddresses();

      // Seleccionar la dirección recién creada/editada
      if (data.address) {
        setSelectedId(data.address.id);
        // Solo llamar a onAddressSelected si autoSelectDefault es true
        if (autoSelectDefault) {
          onAddressSelected(data.address);
        }
      }

      // Cerrar formulario
      setShowAddForm(false);
      setEditingAddress(undefined);
    } catch (err) {
      throw err; // El formulario manejará el error
    }
  };

  const handleEditAddress = (address: CustomerAddress) => {
    setEditingAddress(address);
    setShowAddForm(true);
  };

  const handleDeleteAddress = async (addressId: string) => {
    if (!confirm('¿Estás seguro de que deseas eliminar esta dirección?')) {
      return;
    }

    try {
      const response = await fetch(`/api/customers/me/addresses/${addressId}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        throw new Error('Error al eliminar la dirección');
      }

      // Recargar direcciones
      await fetchAddresses();

      // Si se eliminó la dirección seleccionada, limpiar selección
      if (selectedId === addressId) {
        setSelectedId(null);
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Error al eliminar la dirección');
    }
  };

  const handleAddNew = () => {
    setEditingAddress(undefined);
    setShowAddForm(true);
  };

  const handleCancelForm = () => {
    setShowAddForm(false);
    setEditingAddress(undefined);
  };

  if (isLoading) {
    return (
      <div className={styles.container}>
        <div className={styles.header}>
          <MapPin size={24} style={{ color: primaryColor || '#007bff' }} />
          <h2 className={styles.title}>Dirección de Envío</h2>
        </div>
        <div className={styles.loading}>Cargando direcciones...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.container}>
        <div className={styles.header}>
          <MapPin size={24} style={{ color: primaryColor || '#007bff' }} />
          <h2 className={styles.title}>Dirección de Envío</h2>
        </div>
        <div className={styles.error}>{error}</div>
        <button onClick={fetchAddresses} className={styles.retryButton}>
          Reintentar
        </button>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      {!hideHeader && (
        <div className={styles.header}>
          <MapPin size={24} style={{ color: primaryColor || '#007bff' }} />
          <h2 className={styles.title}>Dirección de Envío</h2>
        </div>
      )}

      {!hideDescription && (
        <p className={styles.description}>
          Selecciona la dirección donde deseas recibir tu pedido
        </p>
      )}

      <div className={styles.addressList}>
        {addresses.length === 0 ? (
          <div className={styles.emptyState}>
            <MapPin size={48} className={styles.emptyIcon} />
            <p>No tienes direcciones guardadas</p>
            <p className={styles.emptyHint}>Agrega una dirección para continuar</p>
          </div>
        ) : (
          addresses.map((address) => (
            <AddressCard
              key={address.id}
              address={address}
              isSelected={selectedId === address.id}
              onSelect={() => handleSelectAddress(address)}
              onEdit={() => handleEditAddress(address)}
              onDelete={() => handleDeleteAddress(address.id)}
              primaryColor={primaryColor}
            />
          ))
        )}
      </div>

      <button
        onClick={handleAddNew}
        className={styles.addButton}
        style={{ borderColor: primaryColor || '#007bff', color: primaryColor || '#007bff' }}
      >
        <Plus size={20} />
        Agregar Nueva Dirección
      </button>

      {showAddForm && (
        <AddressForm
          address={editingAddress}
          onSave={handleSaveAddress}
          onCancel={handleCancelForm}
          primaryColor={primaryColor}
        />
      )}
    </div>
  );
}

