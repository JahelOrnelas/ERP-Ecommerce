'use client';

import React, { useState, useEffect } from 'react';
import { Plus, Edit2, Trash2, Package, AlertCircle, X, CheckCircle } from 'lucide-react';
import TextInput from '../../UI/TextInput/TextInput';
import Button from '../../UI/Button/Button';
import ConfirmDialog from '../../UI/ConfirmDialog/ConfirmDialog';
import { useGlobalToast } from '../../../contexts/ToastContext';
import styles from './OnlineCatalogAdvancedSettings.module.css';

export default function ShippingBoxesManager({ onBoxesChange }) {
  const { showSuccess, showError } = useGlobalToast();
  const [boxes, setBoxes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingBox, setEditingBox] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleteDialog, setDeleteDialog] = useState({ open: false, box: null });

  // Form state
  const [formData, setFormData] = useState({
    name: '',
    weight: '',
    length: '',
    height: '',
    width: '',
    isActive: true,
  });

  useEffect(() => {
    loadBoxes();
  }, []);

  const loadBoxes = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/shipping/boxes');
      if (response.ok) {
        const data = await response.json();
        const boxesData = data.boxes || [];
        setBoxes(boxesData);
        // Notificar cambio en el número de cajas activas
        if (onBoxesChange) {
          const activeCount = boxesData.filter(box => box.isActive).length;
          onBoxesChange(activeCount);
        }
      }
    } catch (error) {
      console.error('Error cargando cajas:', error);
      showError('Error al cargar las cajas de envío');
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    setFormData({
      name: '',
      weight: '',
      length: '',
      height: '',
      width: '',
      isActive: true,
    });
    setEditingBox(null);
    setShowForm(true);
  };

  const handleEdit = (box) => {
    setFormData({
      name: box.name,
      weight: parseFloat(box.weight).toString(),
      length: parseFloat(box.length).toString(),
      height: parseFloat(box.height).toString(),
      width: parseFloat(box.width).toString(),
      isActive: box.isActive,
    });
    setEditingBox(box);
    setShowForm(true);
  };

  const handleCancel = () => {
    setShowForm(false);
    setEditingBox(null);
    setFormData({
      name: '',
      weight: '',
      length: '',
      height: '',
      width: '',
      isActive: true,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);

    try {
      const data = {
        name: formData.name.trim(),
        weight: parseFloat(formData.weight),
        length: parseFloat(formData.length),
        height: parseFloat(formData.height),
        width: parseFloat(formData.width),
        isActive: formData.isActive,
      };

      // Validaciones
      if (!data.name) {
        showError('El nombre de la caja es requerido');
        setSaving(false);
        return;
      }

      if (!data.weight || data.weight <= 0) {
        showError('El peso máximo debe ser mayor a 0');
        setSaving(false);
        return;
      }

      if (!data.length || data.length <= 0 || !data.height || data.height <= 0 || !data.width || data.width <= 0) {
        showError('Las dimensiones deben ser mayores a 0');
        setSaving(false);
        return;
      }

      const url = editingBox ? `/api/shipping/boxes/${editingBox.id}` : '/api/shipping/boxes';
      const method = editingBox ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      if (response.ok) {
        showSuccess(editingBox ? 'Caja actualizada correctamente' : 'Caja creada correctamente');
        await loadBoxes(); // loadBoxes ya notifica el cambio
        handleCancel();
      } else {
        const errorData = await response.json();
        showError(errorData.error || 'Error al guardar la caja');
      }
    } catch (error) {
      console.error('Error:', error);
      showError('Error de conexión');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteClick = (box) => {
    setDeleteDialog({ open: true, box });
  };

  const handleDeleteConfirm = async () => {
    if (!deleteDialog.box) return;

    try {
      const response = await fetch(`/api/shipping/boxes/${deleteDialog.box.id}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        showSuccess('Caja eliminada correctamente');
        await loadBoxes(); // loadBoxes ya notifica el cambio
        setDeleteDialog({ open: false, box: null });
      } else {
        const errorData = await response.json();
        showError(errorData.error || 'Error al eliminar la caja');
      }
    } catch (error) {
      console.error('Error:', error);
      showError('Error de conexión');
    }
  };

  const activeBoxesCount = boxes.filter(b => b.isActive).length;

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '40px', color: '#666' }}>
        Cargando cajas...
      </div>
    );
  }

  return (
    <div>
      {!showForm && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '24px' }}>
          <Button
            onClick={handleAdd}
            variant="primary"
            icon={<Plus size={18} />}
          >
            Agregar Caja
          </Button>
        </div>
      )}

      {showForm && (
        <div style={{ 
          background: 'var(--md-card-background)', 
          border: '1px solid var(--md-divider)', 
          borderRadius: 'var(--md-radius-lg)', 
          padding: '24px', 
          marginBottom: '24px' 
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
            <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 600 }}>
              {editingBox ? 'Editar Caja' : 'Nueva Caja'}
            </h4>
            <button
              type="button"
              onClick={handleCancel}
              style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px', display: 'flex', alignItems: 'center' }}
            >
              <X size={20} />
            </button>
          </div>

          <form onSubmit={handleSubmit}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', marginBottom: '24px' }}>
              <TextInput
                label="Nombre de la Caja"
                value={formData.name}
                onChange={(value) => setFormData({ ...formData, name: value })}
                placeholder="Ej: Caja Pequeña"
                required
              />

              <TextInput
                label="Peso Máximo (kg)"
                type="number"
                value={formData.weight}
                onChange={(value) => setFormData({ ...formData, weight: value })}
                placeholder="Ej: 5.5"
                step="0.001"
                min="0.001"
                required
              />

              <TextInput
                label="Largo (cm)"
                type="number"
                value={formData.length}
                onChange={(value) => setFormData({ ...formData, length: value })}
                placeholder="Ej: 30.5"
                step="0.01"
                min="0.01"
                required
              />

              <TextInput
                label="Alto (cm)"
                type="number"
                value={formData.height}
                onChange={(value) => setFormData({ ...formData, height: value })}
                placeholder="Ej: 20.0"
                step="0.01"
                min="0.01"
                required
              />

              <TextInput
                label="Ancho (cm)"
                type="number"
                value={formData.width}
                onChange={(value) => setFormData({ ...formData, width: value })}
                placeholder="Ej: 15.0"
                step="0.01"
                min="0.01"
                required
              />

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', paddingTop: '24px' }}>
                <input
                  type="checkbox"
                  id="isActive"
                  checked={formData.isActive}
                  onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                  style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                />
                <label htmlFor="isActive" style={{ fontSize: '0.875rem', cursor: 'pointer' }}>
                  Caja activa
                </label>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', paddingTop: '16px', borderTop: '1px solid var(--md-divider)' }}>
              <Button
                type="button"
                onClick={handleCancel}
                variant="secondary"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={saving}
                variant="primary"
              >
                {saving ? 'Guardando...' : editingBox ? 'Actualizar' : 'Crear Caja'}
              </Button>
            </div>
          </form>
        </div>
      )}

      {boxes.length === 0 && !showForm && (
        <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--md-text-secondary)' }}>
          <Package size={48} style={{ marginBottom: '16px', opacity: 0.5 }} />
          <p style={{ margin: '8px 0', fontSize: '16px' }}>No hay cajas configuradas</p>
          <p style={{ margin: '8px 0', fontSize: '14px', color: 'var(--md-text-tertiary)' }}>
            Necesitas al menos 3 cajas activas para habilitar los envíos
          </p>
        </div>
      )}

      {boxes.length > 0 && !showForm && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '16px' }}>
          {boxes.map((box) => {
            const volume = (parseFloat(box.length) * parseFloat(box.height) * parseFloat(box.width)).toFixed(2);
            return (
              <div
                key={box.id}
                style={{
                  background: 'var(--md-card-background)',
                  border: '1px solid var(--md-divider)',
                  borderRadius: 'var(--md-radius-md)',
                  padding: '16px',
                  opacity: box.isActive ? 1 : 0.7,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px', paddingBottom: '12px', borderBottom: '1px solid var(--md-divider)' }}>
                  <div>
                    <h4 style={{ margin: 0, fontSize: '16px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px' }}>
                      {box.name}
                      {!box.isActive && (
                        <span style={{ display: 'inline-block', padding: '2px 8px', background: 'var(--md-warning-50)', color: 'var(--md-warning-800)', borderRadius: '4px', fontSize: '12px', fontWeight: 500 }}>
                          Inactiva
                        </span>
                      )}
                    </h4>
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      onClick={() => handleEdit(box)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '6px', borderRadius: '4px', color: 'var(--md-primary-600)', display: 'flex', alignItems: 'center' }}
                      title="Editar"
                    >
                      <Edit2 size={16} />
                    </button>
                    <button
                      onClick={() => handleDeleteClick(box)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '6px', borderRadius: '4px', color: 'var(--md-error-600)', display: 'flex', alignItems: 'center' }}
                      title="Eliminar"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px' }}>
                    <span style={{ color: 'var(--md-text-secondary)', fontWeight: 500 }}>Peso máximo:</span>
                    <span>{parseFloat(box.weight)} kg</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px' }}>
                    <span style={{ color: 'var(--md-text-secondary)', fontWeight: 500 }}>Dimensiones:</span>
                    <span>
                      {parseFloat(box.length)} × {parseFloat(box.height)} × {parseFloat(box.width)} cm
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px' }}>
                    <span style={{ color: 'var(--md-text-secondary)', fontWeight: 500 }}>Volumen:</span>
                    <span>{volume} cm³</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {boxes.length > 0 && boxes.length < 3 && (
        <div style={{ 
          display: 'flex', 
          alignItems: 'center', 
          gap: '12px', 
          padding: '16px', 
          background: 'var(--md-warning-50)', 
          color: 'var(--md-warning-800)', 
          border: '1px solid var(--md-warning-200)',
          borderRadius: 'var(--md-radius-md)', 
          marginTop: '20px', 
          fontSize: '14px' 
        }}>
          <AlertCircle size={20} style={{ color: 'var(--md-warning-600)' }} />
          <span>
            Necesitas al menos 3 cajas activas para habilitar los envíos. Tienes {activeBoxesCount} de 3.
          </span>
        </div>
      )}

      {activeBoxesCount >= 3 && (
        <div style={{ 
          display: 'flex', 
          alignItems: 'center', 
          gap: '12px', 
          padding: '16px', 
          background: 'var(--md-success-50)', 
          color: 'var(--md-success-800)', 
          border: '1px solid var(--md-success-200)',
          borderRadius: 'var(--md-radius-md)', 
          marginTop: '20px', 
          fontSize: '14px' 
        }}>
          <CheckCircle size={20} style={{ color: 'var(--md-success-600)' }} />
          <span>
            Tienes {activeBoxesCount} cajas activas. Los envíos se habilitarán automáticamente cuando completes la dirección de recolección.
          </span>
        </div>
      )}

      <ConfirmDialog
        isOpen={deleteDialog.open}
        onClose={() => setDeleteDialog({ open: false, box: null })}
        onConfirm={handleDeleteConfirm}
        title="Eliminar Caja"
        message={`¿Estás seguro de eliminar la caja "${deleteDialog.box?.name}"? Esta acción no se puede deshacer.`}
        confirmText="Eliminar"
        variant="danger"
      />
    </div>
  );
}
