'use client';

import React from 'react';
import { MapPin, Phone, Edit2, Trash2, Check } from 'lucide-react';
import { CustomerAddress } from '@/types/address';
import styles from './AddressCard.module.css';

interface AddressCardProps {
  address: CustomerAddress;
  isSelected: boolean;
  onSelect: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  primaryColor?: string;
}

export function AddressCard({
  address,
  isSelected,
  onSelect,
  onEdit,
  onDelete,
  primaryColor,
}: AddressCardProps) {
  const formatAddress = () => {
    const parts = [
      address.street,
      address.numberExterior,
      address.numberInterior,
    ].filter(Boolean);

    const line1 = parts.join(' ');
    const line2 = [address.colony, address.city, address.state].filter(Boolean).join(', ');
    const line3 = `C.P. ${address.postalCode}`;

    return { line1, line2, line3 };
  };

  const formattedAddress = formatAddress();

  return (
    <div
      className={`${styles.card} ${isSelected ? styles.selected : ''}`}
      onClick={onSelect}
      style={isSelected ? { borderColor: primaryColor || '#007bff' } : undefined}
    >
      {isSelected && (
        <div
          className={styles.selectedBadge}
          style={{ backgroundColor: primaryColor || '#007bff' }}
        >
          <Check size={16} />
          Seleccionada
        </div>
      )}

      {address.isDefault && !isSelected && (
        <div className={styles.defaultBadge}>
          Por defecto
        </div>
      )}

      <div className={styles.header}>
        <h3 className={styles.label}>{address.label}</h3>
        <div className={styles.actions}>
          {onEdit && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onEdit();
              }}
              className={styles.actionButton}
              title="Editar"
            >
              <Edit2 size={16} />
            </button>
          )}
          {onDelete && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDelete();
              }}
              className={styles.actionButton}
              title="Eliminar"
            >
              <Trash2 size={16} />
            </button>
          )}
        </div>
      </div>

      <div className={styles.content}>
        <div className={styles.recipient}>
          <strong>{address.firstName} {address.lastName}</strong>
        </div>

        <div className={styles.addressInfo}>
          <MapPin size={16} className={styles.icon} />
          <div>
            <div>{formattedAddress.line1}</div>
            <div>{formattedAddress.line2}</div>
            <div>{formattedAddress.line3}</div>
            {address.references && (
              <div className={styles.references}>
                Ref: {address.references}
              </div>
            )}
          </div>
        </div>

        {address.phone && (
          <div className={styles.phoneInfo}>
            <Phone size={16} className={styles.icon} />
            <span>{address.phone}</span>
          </div>
        )}
      </div>
    </div>
  );
}

