'use client';

import React from 'react';
import {
  Clock,
  CheckCircle,
  Package,
  Truck,
  XCircle,
} from 'lucide-react';
import styles from './OrderStatusStepLine.module.css';

const ORDER_STATUSES = [
  { value: 'PENDING', label: 'Pendiente', icon: Clock, order: 0 },
  { value: 'CONFIRMED', label: 'Confirmado', icon: CheckCircle, order: 1 },
  { value: 'PREPARING', label: 'Preparando', icon: Package, order: 2 },
  { value: 'READY', label: 'Listo', icon: Truck, order: 3 },
  { value: 'DELIVERED', label: 'Entregado', icon: CheckCircle, order: 4 },
];

interface OrderStatusStepLineProps {
  status: 'PENDING' | 'CONFIRMED' | 'PREPARING' | 'READY' | 'DELIVERED' | 'CANCELLED';
}

export default function OrderStatusStepLine({ status }: OrderStatusStepLineProps) {
  // Si está cancelado, mostrar estado especial
  if (status === 'CANCELLED') {
    return (
      <div className={styles.container}>
        <div className={styles.cancelledContainer}>
          <XCircle size={20} />
          <span className={styles.cancelledLabel}>Pedido Cancelado</span>
        </div>
      </div>
    );
  }

  // Encontrar el índice del estado actual
  const currentStatusIndex = ORDER_STATUSES.findIndex(s => s.value === status);
  const currentStatusOrder = currentStatusIndex >= 0 ? ORDER_STATUSES[currentStatusIndex].order : -1;

  // Determinar si un estado está completado
  const isStatusCompleted = (statusOrder: number) => {
    return statusOrder < currentStatusOrder;
  };

  // Determinar si un estado es el actual
  const isStatusCurrent = (statusOrder: number) => {
    return statusOrder === currentStatusOrder;
  };

  // Determinar si un estado es futuro
  const isStatusFuture = (statusOrder: number) => {
    return statusOrder > currentStatusOrder;
  };

  return (
    <div className={styles.container}>
      <div className={styles.progressBar}>
        {ORDER_STATUSES.map((statusItem, index) => {
          const StatusIcon = statusItem.icon;
          const isCompleted = isStatusCompleted(statusItem.order);
          const isCurrent = isStatusCurrent(statusItem.order);
          const isFuture = isStatusFuture(statusItem.order);
          const isLast = index === ORDER_STATUSES.length - 1;

          return (
            <div key={statusItem.value} className={styles.stepContainer}>
              <div className={styles.stepWrapper}>
                <div
                  className={`${styles.step} ${
                    isCompleted
                      ? styles.stepCompleted
                      : isCurrent
                      ? styles.stepCurrent
                      : styles.stepFuture
                  }`}
                >
                  <StatusIcon size={16} />
                </div>
                <span
                  className={`${styles.stepLabel} ${
                    isCompleted
                      ? styles.stepLabelCompleted
                      : isCurrent
                      ? styles.stepLabelCurrent
                      : styles.stepLabelFuture
                  }`}
                >
                  {statusItem.label}
                </span>
              </div>
              {!isLast && (
                <div
                  className={`${styles.connector} ${
                    isCompleted ? styles.connectorCompleted : styles.connectorFuture
                  }`}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

