'use client';

import React, { useState } from 'react';
import {
  Clock,
  CheckCircle,
  Package,
  Truck,
  XCircle,
  AlertCircle,
  RotateCcw
} from 'lucide-react';
import ConfirmDialog from '../UI/ConfirmDialog/ConfirmDialog';
import styles from './OrderStatusProgress.module.css';

const ORDER_STATUSES = [
  { value: 'PENDING', label: 'Pendiente', icon: Clock, order: 0 },
  { value: 'CONFIRMED', label: 'Confirmado', icon: CheckCircle, order: 1 },
  { value: 'PREPARING', label: 'Preparando', icon: Package, order: 2 },
  { value: 'READY', label: 'Listo', icon: Truck, order: 3 },
  { value: 'DELIVERED', label: 'Entregado', icon: CheckCircle, order: 4 },
];

const CANCELLED_STATUS = { value: 'CANCELLED', label: 'Cancelado', icon: XCircle };

const OrderStatusProgress = ({ 
  currentStatus, 
  onStatusChange, 
  history = [],
  canChangeStatus = true 
}) => {
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [targetStatus, setTargetStatus] = useState(null);
  const [isChanging, setIsChanging] = useState(false);

  // Si está cancelado, mostrar estado especial
  if (currentStatus === 'CANCELLED') {
    return (
      <div className={styles.container}>
        <div className={styles.cancelledContainer}>
          <div className={styles.cancelledIcon}>
            <CANCELLED_STATUS.icon size={24} />
          </div>
          <div className={styles.cancelledContent}>
            <div className={styles.cancelledLabel}>Pedido Cancelado</div>
            <div className={styles.cancelledSubtext}>
              Este pedido ha sido cancelado y no puede continuar con el flujo normal
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Encontrar el índice del estado actual
  const currentStatusIndex = ORDER_STATUSES.findIndex(s => s.value === currentStatus);
  const currentStatusOrder = currentStatusIndex >= 0 ? ORDER_STATUSES[currentStatusIndex].order : -1;

  // Obtener fecha cuando se alcanzó cada estado desde el historial
  const getStatusDate = (status) => {
    if (!history || history.length === 0) return null;
    
    // Para PENDING, buscar la creación del pedido
    if (status === 'PENDING') {
      const createEntry = history.find(h => h.action === 'CREAR_PEDIDO');
      if (createEntry) {
        return new Date(createEntry.timestamp);
      }
    }
    
    // Para otros estados, buscar cuando se cambió a ese estado
    const statusEntry = history.find(h => {
      if (h.action === 'CAMBIAR_ESTADO') {
        const newStatus = h.meta?.newData?.status || h.meta?.changes?.status?.new;
        return newStatus === status;
      }
      return false;
    });
    
    return statusEntry ? new Date(statusEntry.timestamp) : null;
  };

  // Determinar si un estado está completado
  const isStatusCompleted = (statusOrder) => {
    return statusOrder < currentStatusOrder;
  };

  // Determinar si un estado es el actual
  const isStatusCurrent = (statusOrder) => {
    return statusOrder === currentStatusOrder;
  };

  // Determinar si un estado es futuro
  const isStatusFuture = (statusOrder) => {
    return statusOrder > currentStatusOrder;
  };

  // Manejar click en un paso
  const handleStepClick = (status) => {
    if (!canChangeStatus || isChanging) return;
    
    // Si es el estado actual, no hacer nada
    if (status.value === currentStatus) return;

    setTargetStatus(status);
    setShowConfirmDialog(true);
  };

  // Confirmar cambio de estado
  const handleConfirmStatusChange = async () => {
    if (!targetStatus || !onStatusChange) return;

    setIsChanging(true);
    try {
      await onStatusChange(targetStatus.value);
    } catch (error) {
      console.error('Error changing status:', error);
    } finally {
      setIsChanging(false);
      setShowConfirmDialog(false);
      setTargetStatus(null);
    }
  };

  // Cancelar cambio de estado
  const handleCancelStatusChange = () => {
    setShowConfirmDialog(false);
    setTargetStatus(null);
  };

  // Obtener mensaje de confirmación
  const getConfirmationMessage = () => {
    if (!targetStatus) return '';
    
    const targetOrder = ORDER_STATUSES.find(s => s.value === targetStatus.value)?.order || -1;
    const isGoingBack = targetOrder < currentStatusOrder;
    const isSkipping = targetOrder > currentStatusOrder + 1;

    let message = `¿Estás seguro de cambiar el estado del pedido a "${targetStatus.label}"?`;
    
    if (isGoingBack) {
      message += '\n\n⚠️ Estás retrocediendo a un estado anterior.';
    }
    
    if (isSkipping) {
      message += '\n\n⚠️ Estás saltando estados intermedios.';
    }

    return message;
  };

  return (
    <>
      <div className={styles.container}>
        <div className={styles.progressBar}>
          {ORDER_STATUSES.map((status, index) => {
            const StatusIcon = status.icon;
            const isCompleted = isStatusCompleted(status.order);
            const isCurrent = isStatusCurrent(status.order);
            const isFuture = isStatusFuture(status.order);
            const statusDate = getStatusDate(status.value);
            const isClickable = canChangeStatus && !isChanging && !isCurrent;

            return (
              <div key={status.value} className={styles.stepContainer}>
                <div className={styles.stepWrapper}>
                  <button
                    className={`
                      ${styles.step}
                      ${isCompleted ? styles.stepCompleted : ''}
                      ${isCurrent ? styles.stepCurrent : ''}
                      ${isFuture ? styles.stepFuture : ''}
                      ${isClickable ? styles.stepClickable : ''}
                    `}
                    onClick={() => handleStepClick(status)}
                    disabled={!isClickable}
                    title={isCurrent ? 'Estado actual' : isClickable ? `Cambiar a ${status.label}` : ''}
                  >
                    <div className={styles.stepIcon}>
                      {isCompleted ? (
                        <CheckCircle size={20} />
                      ) : (
                        <StatusIcon size={20} />
                      )}
                    </div>
                    <div className={styles.stepLabel}>{status.label}</div>
                    {statusDate && (
                      <div className={styles.stepDate}>
                        {statusDate.toLocaleDateString('es-MX', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </div>
                    )}
                  </button>
                  
                  {index < ORDER_STATUSES.length - 1 && (
                    <div className={`
                      ${styles.connector}
                      ${isCompleted ? styles.connectorCompleted : ''}
                      ${isCurrent ? styles.connectorPartial : ''}
                    `} />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <ConfirmDialog
        open={showConfirmDialog}
        title="Cambiar Estado del Pedido"
        message={getConfirmationMessage()}
        onConfirm={handleConfirmStatusChange}
        onCancel={handleCancelStatusChange}
        variant={targetStatus && ORDER_STATUSES.find(s => s.value === targetStatus.value)?.order < currentStatusOrder ? 'warning' : 'default'}
        loading={isChanging}
      />
    </>
  );
};

export default OrderStatusProgress;

