'use client';

import React, { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useCustomerAuth } from '@/contexts/CustomerAuthContext';
import { Save, Trash2, AlertCircle, LogOut } from 'lucide-react';
import PhoneInput from '@/components/OnlineCatalog/PhoneInput/PhoneInput';
import regimenFiscalData from '@/lib/billing/json/c_RegimenFiscal.json';
import usoCFDIData from '@/lib/billing/json/c_UsoCFDI.json';
import styles from './profile.module.css';

interface CustomerData {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  taxId: string | null;
  street: string | null;
  numberExterior: string | null;
  numberInterior: string | null;
  colony: string | null;
  betweenStreets: string | null;
  references: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  regimenFiscal: string | null;
  usoCFDI: string | null;
}

export default function ProfilePage() {
  const router = useRouter();
  const params = useParams();
  const subdomain = params.subdomain as string;
  const { refreshCustomer, logout } = useCustomerAuth();

  const [customer, setCustomer] = useState<CustomerData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  
  const DELETE_CONFIRM_TEXT = 'Si quiero eliminar mi cuenta';

  const [formData, setFormData] = useState<Partial<CustomerData>>({});
  const [phoneError, setPhoneError] = useState<string | null>(null);
  
  // Filtrar opciones vigentes (sin fechaFinDeVigencia o fechaFinDeVigencia vacía)
  const regimenFiscalOptions = regimenFiscalData.filter(
    (item: any) => !item.fechaDeFinDeVigencia || item.fechaDeFinDeVigencia === ''
  );
  
  const usoCFDIOptions = usoCFDIData.filter(
    (item: any) => !item.fechaFinDeVigencia || item.fechaFinDeVigencia === ''
  );

  useEffect(() => {
    loadCustomer();
  }, []);

  const loadCustomer = async () => {
    try {
      const response = await fetch('/api/catalog/customer');
      const data = await response.json();

      if (data.ok && data.customer) {
        setCustomer(data.customer);
        setFormData({
          name: data.customer.name || '',
          phone: data.customer.phone || '',
          taxId: data.customer.taxId || '',
          regimenFiscal: data.customer.regimenFiscal || '',
          usoCFDI: data.customer.usoCFDI || '',
        });
      } else {
        setError(data.error || 'Error al cargar los datos');
      }
    } catch (err) {
      console.error('Error loading customer:', err);
      setError('Error de conexión');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setPhoneError(null);

    // Validaciones
    if (!formData.name || formData.name.trim().length === 0) {
      setError('El nombre es requerido');
      return;
    }

    if (formData.name.length > 200) {
      setError('El nombre no puede exceder 200 caracteres');
      return;
    }

    if (formData.phone && formData.phone.length > 20) {
      setPhoneError('El teléfono no puede exceder 20 caracteres');
      return;
    }

    if (formData.taxId && formData.taxId.length > 20) {
      setError('El RFC/Tax ID no puede exceder 20 caracteres');
      return;
    }

    setSaving(true);

    try {
      const response = await fetch('/api/catalog/customer', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });

      const data = await response.json();

      if (data.ok) {
        setSuccess(data.message || 'Perfil actualizado exitosamente');
        setCustomer(data.customer);
        await refreshCustomer();
        // Limpiar mensaje después de 3 segundos
        setTimeout(() => setSuccess(null), 3000);
      } else {
        setError(data.error || 'Error al actualizar el perfil');
      }
    } catch (err) {
      console.error('Error updating customer:', err);
      setError('Error de conexión');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
      router.push(`/shop/${subdomain}/login`);
    } catch (err) {
      console.error('Error logging out:', err);
      setError('Error al cerrar sesión');
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmText !== DELETE_CONFIRM_TEXT) {
      setError('Debes escribir exactamente: "Si quiero eliminar mi cuenta"');
      return;
    }

    setDeleting(true);
    setError(null);

    try {
      const response = await fetch('/api/catalog/customer', {
        method: 'DELETE',
      });

      const data = await response.json();

      if (data.ok) {
        // Cerrar sesión y redirigir
        await logout();
        router.push(`/shop/${subdomain}`);
      } else {
        setError(data.error || 'Error al eliminar la cuenta');
        setDeleting(false);
        setShowDeleteConfirm(false);
        setDeleteConfirmText('');
      }
    } catch (err) {
      console.error('Error deleting account:', err);
      setError('Error de conexión');
      setDeleting(false);
      setShowDeleteConfirm(false);
      setDeleteConfirmText('');
    }
  };

  const handleCloseDeleteConfirm = () => {
    setShowDeleteConfirm(false);
    setDeleteConfirmText('');
    setError(null);
  };

  if (loading) {
    return (
      <div className={styles.container}>
        <div className={styles.loading}>Cargando...</div>
      </div>
    );
  }

  if (!customer) {
    return (
      <div className={styles.container}>
        <div className={styles.error}>No se pudieron cargar los datos del usuario</div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1>Mi Perfil</h1>
        <p>Administra tu información personal</p>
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

      <form onSubmit={handleSubmit} className={styles.form}>
        <div className={styles.section}>
          <h2>Información Personal</h2>
          
          <div className={styles.formGroup}>
            <label htmlFor="name">Nombre Completo *</label>
            <input
              type="text"
              id="name"
              value={formData.name || ''}
              onChange={(e) => {
                const value = e.target.value;
                if (value.length <= 200) {
                  setFormData({ ...formData, name: value });
                }
              }}
              maxLength={200}
              required
            />
            <p className={styles.helpText}>{formData.name?.length || 0}/200 caracteres</p>
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="email">Correo Electrónico</label>
            <input
              type="email"
              id="email"
              value={customer.email || ''}
              disabled
              className={styles.disabledInput}
            />
            <p className={styles.helpText}>El correo electrónico no puede ser modificado</p>
          </div>

          <div className={styles.formGroup}>
            <PhoneInput
              label="Teléfono"
              value={formData.phone || ''}
              onChange={(value) => {
                setFormData({ ...formData, phone: value });
                setPhoneError(null);
              }}
              placeholder="123 456 7890"
              error={phoneError || undefined}
            />
          </div>
        </div>

        <div className={styles.section}>
          <h2>Datos Fiscales (Opcional)</h2>
          
          <div className={styles.formGroup}>
            <label htmlFor="taxId">RFC / Tax ID</label>
            <input
              type="text"
              id="taxId"
              value={formData.taxId || ''}
              onChange={(e) => {
                const value = e.target.value;
                if (value.length <= 20) {
                  setFormData({ ...formData, taxId: value });
                }
              }}
              maxLength={20}
            />
            <p className={styles.helpText}>Máximo 20 caracteres</p>
          </div>

          <div className={styles.formRow}>
            <div className={styles.formGroup}>
              <label htmlFor="regimenFiscal">Régimen Fiscal</label>
              <select
                id="regimenFiscal"
                value={formData.regimenFiscal || ''}
                onChange={(e) => setFormData({ ...formData, regimenFiscal: e.target.value })}
              >
                <option value="">Seleccionar régimen fiscal</option>
                {regimenFiscalOptions.map((regimen: any) => (
                  <option key={regimen.id} value={regimen.id}>
                    {regimen.id} - {regimen.descripcion}
                  </option>
                ))}
              </select>
            </div>

            <div className={styles.formGroup}>
              <label htmlFor="usoCFDI">Uso de CFDI</label>
              <select
                id="usoCFDI"
                value={formData.usoCFDI || ''}
                onChange={(e) => setFormData({ ...formData, usoCFDI: e.target.value })}
              >
                <option value="">Seleccionar uso de CFDI</option>
                {usoCFDIOptions.map((uso: any) => (
                  <option key={uso.id} value={uso.id}>
                    {uso.id} - {uso.descripcion}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className={styles.formActions}>
          <button
            type="button"
            className={styles.logoutButton}
            onClick={handleLogout}
          >
            <LogOut size={18} />
            Cerrar Sesión
          </button>
          <button
            type="submit"
            className={styles.saveButton}
            disabled={saving}
          >
            <Save size={18} />
            {saving ? 'Guardando...' : 'Guardar Cambios'}
          </button>
        </div>
      </form>

      <div className={styles.dangerSection}>
        <h2>Zona de Peligro</h2>
        <p>Una vez que elimines tu cuenta, no podrás recuperar tus datos.</p>
        
        {!showDeleteConfirm ? (
          <button
            type="button"
            className={styles.deleteButton}
            onClick={() => setShowDeleteConfirm(true)}
          >
            <Trash2 size={18} />
            Eliminar Mi Cuenta
          </button>
        ) : (
          <div className={styles.deleteConfirm}>
            <p>¿Estás seguro de que deseas eliminar tu cuenta? Esta acción no se puede deshacer.</p>
            <p className={styles.deleteConfirmWarning}>
              Para confirmar, escribe exactamente: <strong>"{DELETE_CONFIRM_TEXT}"</strong>
            </p>
            <div className={styles.deleteConfirmInputWrapper}>
              <input
                type="text"
                className={styles.deleteConfirmInput}
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                onPaste={(e) => {
                  e.preventDefault();
                  return false;
                }}
                placeholder='Escribe "Si quiero eliminar mi cuenta"'
                disabled={deleting}
                autoFocus
              />
            </div>
            <div className={styles.deleteConfirmActions}>
              <button
                type="button"
                className={styles.cancelButton}
                onClick={handleCloseDeleteConfirm}
                disabled={deleting}
              >
                Cancelar
              </button>
              <button
                type="button"
                className={styles.confirmDeleteButton}
                onClick={handleDeleteAccount}
                disabled={deleting || deleteConfirmText !== DELETE_CONFIRM_TEXT}
              >
                {deleting ? 'Eliminando...' : 'Sí, Eliminar Cuenta'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

