'use client';

import React, { useState } from 'react';
import {
  Edit,
  Trash2,
  FileText,
  ShoppingCart,
  Building,
  XCircle,
  CheckCircle,
  Package,
  ExternalLink,
  Save,
  X
} from 'lucide-react';
import Button from '../UI/Button/Button';
import ConfirmDialog from '../UI/ConfirmDialog/ConfirmDialog';
import { usePermissions } from '@/hooks/usePermissions';
import styles from './OrderActionsBar.module.css';

const OrderActionsBar = ({
  order,
  onStatusChange,
  onNotesEdit,
  onCancel,
  onAssignBranch,
  onCreateSale,
  loading = false
}) => {
  const { hasPermission } = usePermissions();
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [showNotesModal, setShowNotesModal] = useState(false);
  const [showBranchModal, setShowBranchModal] = useState(false);
  const [notes, setNotes] = useState(order?.notes || '');
  const [isSavingNotes, setIsSavingNotes] = useState(false);

  if (!order) return null;

  const canEdit = hasPermission('ORDERS_EDIT');
  const canDelete = hasPermission('ORDERS_DELETE');
  const canCreateSale = hasPermission('SALES_CREATE');
  const isCancelled = order.status === 'CANCELLED';
  const isDelivered = order.status === 'DELIVERED';
  const hasSale = !!order.saleId;
  
  // Verificar si hay algún shipment que ya fue recolectado o está en tránsito
  const hasActiveShipment = order.shipments && order.shipments.length > 0 && order.shipments.some((shipment) => {
    const status = shipment.status;
    // Estados que indican que el shipment ya fue recolectado o está en tránsito
    return (
      status === 'IN_TRANSIT' ||
      status === 'OUT_FOR_DELIVERY' ||
      status === 'DELIVERED'
    );
  });
  
  const canCancel = !isDelivered && !isCancelled && !hasActiveShipment && canEdit;

  // Manejar edición de notas
  const handleOpenNotesModal = () => {
    setNotes(order.notes || '');
    setShowNotesModal(true);
  };

  const handleSaveNotes = async () => {
    if (!onNotesEdit) return;
    
    setIsSavingNotes(true);
    try {
      await onNotesEdit(notes);
      setShowNotesModal(false);
    } catch (error) {
      console.error('Error saving notes:', error);
    } finally {
      setIsSavingNotes(false);
    }
  };

  // Manejar cancelación
  const handleCancelClick = () => {
    setShowCancelDialog(true);
  };

  const handleConfirmCancel = async () => {
    if (onCancel) {
      await onCancel();
    }
    setShowCancelDialog(false);
  };

  // Manejar crear venta
  const handleCreateSale = () => {
    if (onCreateSale) {
      onCreateSale();
    }
  };


  return (
    <>
      <div className={styles.actionsBar}>
        <div className={styles.actionsGroup}>
          {/* Acciones principales */}
          {canEdit && !isCancelled && (
            <>
              <Button
                variant="outline"
                size="medium"
                onClick={handleOpenNotesModal}
                icon={<FileText size={18} />}
                disabled={loading}
              >
                Editar Notas
              </Button>
            </>
          )}

          {canCancel && (
            <Button
              variant="outline"
              size="medium"
              onClick={handleCancelClick}
              icon={<XCircle size={18} />}
              disabled={loading}
              style={{
                borderColor: 'var(--md-error-300)',
                color: 'var(--md-error-600)'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = 'var(--md-error-50)';
                e.currentTarget.style.borderColor = 'var(--md-error-500)';
                e.currentTarget.style.color = 'var(--md-error-700)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = '';
                e.currentTarget.style.borderColor = 'var(--md-error-300)';
                e.currentTarget.style.color = 'var(--md-error-600)';
              }}
            >
              Cancelar Pedido
            </Button>
          )}

          {canCreateSale && !hasSale && (order.status === 'READY' || order.status === 'DELIVERED') && (
            <Button
              variant="primary"
              size="medium"
              onClick={handleCreateSale}
              icon={<ShoppingCart size={18} />}
              disabled={loading}
            >
              Crear Venta
            </Button>
          )}

          {hasSale && order.sale && (
            <Button
              variant="outline"
              size="medium"
              onClick={() => {
                // Navegar a la vista de detalle de venta usando el evento custom
                const event = new CustomEvent('navigateToOption', {
                  detail: {
                    optionId: 'movements',
                    screenId: 'sale-details',
                    props: { 
                      saleId: order.saleId
                    }
                  }
                });
                window.dispatchEvent(event);
              }}
              icon={<ExternalLink size={18} />}
              disabled={loading}
            >
              Ver Venta
            </Button>
          )}
        </div>

      </div>

      {/* Modal de Edición de Notas */}
      {showNotesModal && (
        <div className={styles.modalOverlay} onClick={() => setShowNotesModal(false)}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>
                <FileText size={20} />
                Editar Notas del Pedido
              </h3>
              <button
                className={styles.modalClose}
                onClick={() => setShowNotesModal(false)}
                disabled={isSavingNotes}
              >
                <X size={20} />
              </button>
            </div>
            <div className={styles.modalBody}>
              <textarea
                className={styles.notesTextarea}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Agrega notas internas sobre este pedido..."
                rows={6}
                disabled={isSavingNotes}
              />
            </div>
            <div className={styles.modalFooter}>
              <Button
                variant="outline"
                onClick={() => setShowNotesModal(false)}
                disabled={isSavingNotes}
              >
                Cancelar
              </Button>
              <Button
                variant="primary"
                onClick={handleSaveNotes}
                icon={<Save size={18} />}
                loading={isSavingNotes}
              >
                Guardar
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Dialog de Confirmación de Cancelación */}
      <ConfirmDialog
        open={showCancelDialog}
        title="Cancelar Pedido"
        message={`¿Estás seguro de cancelar el pedido ${order.orderNumber}? Esta acción no se puede deshacer y liberará los productos apartados.`}
        onConfirm={handleConfirmCancel}
        onCancel={() => setShowCancelDialog(false)}
        variant="danger"
        loading={loading}
      />
    </>
  );
};

export default OrderActionsBar;

