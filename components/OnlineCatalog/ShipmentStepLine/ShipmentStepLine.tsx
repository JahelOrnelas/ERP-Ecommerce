'use client';

import React from 'react';
import {
  Clock,
  CheckCircle,
  Package,
  Truck,
  XCircle,
  AlertCircle,
  RotateCcw,
} from 'lucide-react';
import styles from './ShipmentStepLine.module.css';

// Estados principales del flujo de envío
const SHIPMENT_STATUSES = [
  { value: 'PENDING_PICKUP', label: 'Pendiente de Recolección', icon: Clock, order: 0 },
  { value: 'IN_TRANSIT', label: 'En tránsito', icon: Truck, order: 1 },
  { value: 'OUT_FOR_DELIVERY', label: 'En camino de entrega', icon: Package, order: 2 },
  { value: 'DELIVERED', label: 'Entregado', icon: CheckCircle, order: 3 },
];

// Estados especiales que interrumpen el flujo
const SPECIAL_STATUSES = {
  FAILED: { value: 'FAILED', label: 'Falló la creación', icon: XCircle, type: 'error' },
  PENDING_RETRY: { value: 'PENDING_RETRY', label: 'Pendiente de reintento', icon: RotateCcw, type: 'warning' },
  CANCELLED: { value: 'CANCELLED', label: 'Cancelado', icon: XCircle, type: 'error' },
  RETURNED: { value: 'RETURNED', label: 'Devuelto', icon: RotateCcw, type: 'error' },
  INCIDENCE: { value: 'INCIDENCE', label: 'Incidencia', icon: AlertCircle, type: 'warning' },
};

interface ShipmentStepLineProps {
  shipment: {
    id: string;
    status: string;
    events?: any[] | null;
    createdAt?: string | Date;
    updatedAt?: string | Date;
  };
}

export default function ShipmentStepLine({ shipment }: ShipmentStepLineProps) {
  const { status, events = [], createdAt, updatedAt } = shipment;

  // Parsear eventos si vienen como string JSON
  let parsedEvents: any[] = [];
  if (Array.isArray(events)) {
    parsedEvents = events;
  } else if (typeof events === 'string') {
    try {
      parsedEvents = JSON.parse(events);
    } catch {
      parsedEvents = [];
    }
  }

  // Función para obtener fecha de un estado desde los eventos
  const getStatusDate = (statusValue: string) => {
    // Encontrar el estado correspondiente para obtener su label
    const statusItem = SHIPMENT_STATUSES.find(s => s.value === statusValue);
    if (!statusItem) return null;

    // Si no hay eventos, usar createdAt para PENDING_PICKUP
    if (!parsedEvents || parsedEvents.length === 0) {
      if (statusValue === 'PENDING_PICKUP') {
        return createdAt ? new Date(createdAt) : null;
      }
      return null;
    }

    // Buscar el evento que coincida con el statusStep del estado
    // Los eventos de EnvioClick usan statusStep como "Pendiente de Recolección", "En tránsito", etc.
    const statusEvent = parsedEvents.find(event => {
      let eventData = event;
      if (typeof event === 'string') {
        try {
          eventData = JSON.parse(event);
        } catch {
          return false;
        }
      }

      // Buscar por statusStep (el label del estado)
      const statusStep = eventData.statusStep || eventData.status || eventData.statusLabel || '';
      const normalizedStep = statusStep.toLowerCase().trim();
      const normalizedLabel = statusItem.label.toLowerCase().trim();

      // Comparar el statusStep del evento con el label del estado
      return normalizedStep === normalizedLabel || 
             normalizedStep.includes(normalizedLabel) ||
             normalizedLabel.includes(normalizedStep);
    });

    if (statusEvent) {
      let eventData = statusEvent;
      if (typeof statusEvent === 'string') {
        try {
          eventData = JSON.parse(statusEvent);
        } catch {
          return null;
        }
      }

      const timestamp = eventData.timestamp || eventData.date || eventData.createdAt;
      if (timestamp) {
        try {
          return new Date(timestamp);
        } catch {
          return null;
        }
      }
    }

    // Si no se encuentra en eventos pero es el estado actual, usar updatedAt o createdAt
    if (statusValue === status) {
      return updatedAt ? new Date(updatedAt) : (createdAt ? new Date(createdAt) : null);
    }

    return null;
  };

  // Manejar estados especiales que interrumpen el flujo
  const specialStatus = SPECIAL_STATUSES[status as keyof typeof SPECIAL_STATUSES];
  
  if (specialStatus) {
    const SpecialStatusIcon = specialStatus.icon;
    const statusDate = getStatusDate(status);
    
    return (
      <div className={styles.container}>
        <div className={`${styles.specialStatusContainer} ${styles[`specialStatus-${specialStatus.type}`]}`}>
          <SpecialStatusIcon size={18} />
          <span className={styles.specialStatusLabel}>{specialStatus.label}</span>
          {statusDate && (
            <span className={styles.specialStatusDate}>
              {statusDate.toLocaleDateString('es-MX', {
                day: '2-digit',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit'
              })}
            </span>
          )}
        </div>
      </div>
    );
  }

  // Encontrar el índice del estado actual en el flujo normal
  const currentStatusIndex = SHIPMENT_STATUSES.findIndex(s => s.value === status);
  const currentStatusOrder = currentStatusIndex >= 0 ? SHIPMENT_STATUSES[currentStatusIndex].order : -1;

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
        {SHIPMENT_STATUSES.map((statusItem, index) => {
          const StatusIcon = statusItem.icon;
          const isCompleted = isStatusCompleted(statusItem.order);
          const isCurrent = isStatusCurrent(statusItem.order);
          const isFuture = isStatusFuture(statusItem.order);
          const statusDate = getStatusDate(statusItem.value);
          const isLast = index === SHIPMENT_STATUSES.length - 1;

          return (
            <div key={statusItem.value} className={styles.stepContainer}>
              <div className={styles.stepWrapper}>
                <div
                  className={`
                    ${styles.step}
                    ${isCompleted ? styles.stepCompleted : ''}
                    ${isCurrent ? styles.stepCurrent : ''}
                    ${isFuture ? styles.stepFuture : ''}
                  `}
                >
                  <div className={styles.stepIcon}>
                    {isCompleted ? (
                      <CheckCircle size={14} />
                    ) : (
                      <StatusIcon size={14} />
                    )}
                  </div>
                  <div className={styles.stepLabel}>{statusItem.label}</div>
                  <div className={styles.stepDate}>
                    {statusDate ? (
                      statusDate.toLocaleDateString('es-MX', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit'
                      })
                    ) : (
                      <span style={{ opacity: 0 }}>&nbsp;</span>
                    )}
                  </div>
                </div>
              </div>
              {!isLast && (
                <div
                  className={`
                    ${styles.connector}
                    ${isCompleted ? styles.connectorCompleted : ''}
                    ${isCurrent ? styles.connectorPartial : ''}
                  `}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

