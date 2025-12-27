'use client';

import React, { useState } from 'react';
import {
  Clock,
  CheckCircle,
  Package,
  Truck,
  XCircle,
  AlertCircle,
  RotateCcw,
  Printer,
  Download,
  ExternalLink,
  Hash,
  Calendar,
  CalendarCheck,
  CalendarClock,
  Timer,
  DollarSign,
  FileText,
  User
} from 'lucide-react';
import Button from '../UI/Button/Button';
import Card from '../UI/Card/Card';
import { useGlobalToast } from '@/contexts/ToastContext';
import styles from './ShipmentStatusProgress.module.css';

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

const ShipmentStatusProgress = ({ 
  shipment,
  shipmentIndex = 0,
  totalShipments = 1,
  orderId,
  onReload
}) => {
  const { status, events = [], trackingCode, carrier, carrierProduct, envioClickOrderId, box, guideUrl, guidePdf, errorMessage, retryCount, shippingCost, deliveryDays, scheduledPickupDate, realPickupDate, arrivalDate, realDeliveryDate, myShipmentRef } = shipment;
  const [retrying, setRetrying] = useState(false);
  const { showSuccess, showError } = useGlobalToast();

  // Parsear eventos si vienen como string JSON
  let parsedEvents = [];
  if (Array.isArray(events)) {
    parsedEvents = events;
  } else if (typeof events === 'string') {
    try {
      parsedEvents = JSON.parse(events);
    } catch (e) {
      console.error('Error parsing events:', e);
      parsedEvents = [];
    }
  }

  // Funciones para manejar acciones de la guía
  const handleDownloadGuide = () => {
    if (guidePdf) {
      try {
        const byteCharacters = atob(guidePdf);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        const blob = new Blob([byteArray], { type: 'application/pdf' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `guia-envio-${trackingCode || envioClickOrderId || 'guia'}.pdf`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      } catch (error) {
        console.error('Error al descargar guía desde base64:', error);
        if (guideUrl) {
          window.open(guideUrl, '_blank');
        }
      }
    } else if (guideUrl) {
      window.open(guideUrl, '_blank');
    }
  };

  const handlePrintGuide = () => {
    if (guidePdf) {
      try {
        const byteCharacters = atob(guidePdf);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        const blob = new Blob([byteArray], { type: 'application/pdf' });
        const url = URL.createObjectURL(blob);
        const printWindow = window.open(url, '_blank');
        if (printWindow) {
          printWindow.onload = () => {
            printWindow.print();
          };
        }
      } catch (error) {
        console.error('Error al imprimir guía desde base64:', error);
        if (guideUrl) {
          const printWindow = window.open(guideUrl, '_blank');
          if (printWindow) {
            printWindow.onload = () => {
              printWindow.print();
            };
          }
        }
      }
    } else if (guideUrl) {
      const printWindow = window.open(guideUrl, '_blank');
      if (printWindow) {
        printWindow.onload = () => {
          printWindow.print();
        };
      }
    }
  };

  const handleRetryShipment = async () => {
    if (!orderId) return;
    
    try {
      setRetrying(true);
      const response = await fetch(`/api/orders/${orderId}/shipments/${shipment.id}/retry`, {
        method: 'POST',
      });

      const data = await response.json();

      if (response.ok && data.success) {
        showSuccess('Guía de envío creada exitosamente');
        if (onReload) {
          onReload();
        }
      } else {
        showError(data.error || data.details || 'Error al reintentar la creación de la guía');
      }
    } catch (err) {
      console.error('Error reintentando shipment:', err);
      showError('Error de conexión al reintentar la creación de la guía');
    } finally {
      setRetrying(false);
    }
  };

  const formatPrice = (price) => {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN',
    }).format(price);
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('es-MX', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  // Función para obtener fecha de un estado desde los eventos
  const getStatusDate = (statusValue) => {
    // Encontrar el estado correspondiente para obtener su label
    const statusItem = SHIPMENT_STATUSES.find(s => s.value === statusValue);
    if (!statusItem) return null;

    // Si no hay eventos, usar createdAt para PENDING_PICKUP
    if (!parsedEvents || parsedEvents.length === 0) {
      if (statusValue === 'PENDING_PICKUP') {
        return shipment.createdAt ? new Date(shipment.createdAt) : null;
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
      return shipment.updatedAt ? new Date(shipment.updatedAt) : (shipment.createdAt ? new Date(shipment.createdAt) : null);
    }

    return null;
  };

  // Manejar estados especiales que interrumpen el flujo
  const specialStatus = SPECIAL_STATUSES[status];
  
  if (specialStatus) {
    const SpecialStatusIcon = specialStatus.icon;
    const statusDate = getStatusDate(status);
    
    return (
      <Card className={styles.card}>
        {/* Header del Card con información básica de la guía */}
        <div className={styles.cardHeader}>
          <div className={styles.cardHeaderContent}>
            <div className={styles.shipmentTitle}>
              <span className={styles.shipmentNumber}>Guía {shipmentIndex + 1}</span>
              {box?.name && <span className={styles.boxName}> - {box.name}</span>}
              {carrier && <span className={styles.carrierName}> - {carrier}</span>}
            </div>
            <div className={styles.shipmentSubtitle}>
              {envioClickOrderId && (
                <span className={styles.guideId}>
                  Número de guía: <strong>{envioClickOrderId}</strong>
                </span>
              )}
              {trackingCode && (
                <span className={styles.trackingCode}>
                  Rastreo: <strong>{trackingCode}</strong>
                </span>
              )}
              {carrierProduct && (
                <span className={styles.productTag}>{carrierProduct}</span>
              )}
            </div>
          </div>
          <div className={styles.cardHeaderActions}>
            {totalShipments > 1 && (
              <span className={styles.shipmentBadge}>{shipmentIndex + 1} de {totalShipments}</span>
            )}
            {/* Botones de acción */}
            <div className={styles.guideActions}>
              {/* Si falló, mostrar botón de reintentar */}
              {(status === 'FAILED' || status === 'PENDING_RETRY') && (
                <Button
                  variant="primary"
                  size="small"
                  onClick={handleRetryShipment}
                  icon={<RotateCcw size={16} className={retrying ? styles.spinning : ''} />}
                  disabled={retrying}
                >
                  {retrying ? 'Reintentando...' : 'Reintentar Creación'}
                </Button>
              )}

              {/* Si tiene guía, mostrar botones de impresión/descarga */}
              {(guideUrl || guidePdf) && (
                <>
                  <Button
                    variant="primary"
                    size="small"
                    onClick={handlePrintGuide}
                    icon={<Printer size={16} />}
                  >
                    Imprimir Guía
                  </Button>
                  <Button
                    variant="outline"
                    size="small"
                    onClick={handleDownloadGuide}
                    icon={<Download size={16} />}
                  >
                    Descargar Guía
                  </Button>
                  {guideUrl && (
                    <a
                      href={guideUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={styles.guideLinkButton}
                    >
                      <ExternalLink size={16} />
                      Ver en nueva pestaña
                    </a>
                  )}
                </>
              )}
            </div>
          </div>
        </div>

        {/* Contenido del Card */}
        <div className={styles.cardContent}>
          <div className={`${styles.specialStatusContainer} ${styles[`specialStatus${specialStatus.type === 'error' ? 'Error' : 'Warning'}`]}`}>
            <div className={`${styles.specialStatusIcon} ${styles[`specialStatusIcon${specialStatus.type === 'error' ? 'Error' : 'Warning'}`]}`}>
              <SpecialStatusIcon size={24} />
            </div>
            <div className={styles.specialStatusContent}>
              <div className={styles.specialStatusLabel}>{specialStatus.label}</div>
              {statusDate && (
                <div className={styles.specialStatusDate}>
                  {statusDate.toLocaleDateString('es-MX', {
                    day: '2-digit',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </div>
              )}
            </div>
          </div>


          {/* Mensaje de error si falló */}
          {errorMessage && (
            <div className={styles.errorMessage}>
              <AlertCircle size={16} />
              <div>
                <strong>Error:</strong> {errorMessage}
                {retryCount > 0 && (
                  <span className={styles.retryInfo}>
                    (Intentos: {retryCount})
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Detalles del shipment */}
          <div className={styles.shipmentDetails}>
            {/* Información de rastreo */}
            {trackingCode && (
              <div className={styles.detailItem}>
                <div className={styles.detailIcon}>
                  <Hash size={16} />
                </div>
                <div className={styles.detailContent}>
                  <span className={styles.detailLabel}>Código de rastreo</span>
                  <span className={styles.detailValue}>{trackingCode}</span>
                </div>
              </div>
            )}

            {/* Fechas importantes */}
            {scheduledPickupDate && (
              <div className={styles.detailItem}>
                <div className={styles.detailIcon}>
                  <CalendarClock size={16} />
                </div>
                <div className={styles.detailContent}>
                  <span className={styles.detailLabel}>Recolección programada</span>
                  <span className={styles.detailValue}>{formatDate(scheduledPickupDate)}</span>
                </div>
              </div>
            )}

            {realPickupDate && (
              <div className={styles.detailItem}>
                <div className={styles.detailIcon}>
                  <CalendarCheck size={16} />
                </div>
                <div className={styles.detailContent}>
                  <span className={styles.detailLabel}>Fecha de recolección</span>
                  <span className={styles.detailValue}>{formatDate(realPickupDate)}</span>
                </div>
              </div>
            )}

            {arrivalDate && (
              <div className={styles.detailItem}>
                <div className={styles.detailIcon}>
                  <Calendar size={16} />
                </div>
                <div className={styles.detailContent}>
                  <span className={styles.detailLabel}>Entrega estimada</span>
                  <span className={styles.detailValue}>{formatDate(arrivalDate)}</span>
                </div>
              </div>
            )}

            {/* Información de envío */}
            {deliveryDays !== null && deliveryDays !== undefined && (
              <div className={styles.detailItem}>
                <div className={styles.detailIcon}>
                  <Timer size={16} />
                </div>
                <div className={styles.detailContent}>
                  <span className={styles.detailLabel}>Tiempo estimado</span>
                  <span className={styles.detailValue}>
                    {deliveryDays === 0
                      ? 'Mismo día'
                      : deliveryDays === 1
                      ? '1 día'
                      : `${deliveryDays} días`}
                  </span>
                </div>
              </div>
            )}

            <div className={styles.detailItem}>
              <div className={styles.detailIcon}>
                <DollarSign size={16} />
              </div>
              <div className={styles.detailContent}>
                <span className={styles.detailLabel}>Costo de envío</span>
                <span className={styles.detailValue}>{formatPrice(shippingCost)}</span>
              </div>
            </div>

            {myShipmentRef && (
              <div className={styles.detailItem}>
                <div className={styles.detailIcon}>
                  <FileText size={16} />
                </div>
                <div className={styles.detailContent}>
                  <span className={styles.detailLabel}>Referencia interna</span>
                  <span className={styles.detailValue}>{myShipmentRef}</span>
                </div>
              </div>
            )}
          </div>

          {/* Historial de eventos */}
          {parsedEvents.length > 0 && (
            <div className={styles.eventsSection}>
              <h4 className={styles.eventsTitle}>Historial de eventos</h4>
              <div className={styles.eventsList}>
                {parsedEvents.map((event, eventIndex) => {
                  const eventData = typeof event === 'string' ? (() => {
                    try {
                      return JSON.parse(event);
                    } catch {
                      return { status: event };
                    }
                  })() : event;

                  const eventTimestamp = eventData.timestamp || eventData.date || eventData.createdAt;
                  const statusLabel = eventData.status || eventData.statusLabel || 'Evento';
                  const isLast = eventIndex === parsedEvents.length - 1;
                  
                  // Determinar icono según el tipo de evento
                  let EventIcon = Package;
                  let eventType = 'default';
                  if (statusLabel.toLowerCase().includes('recolección') || statusLabel.toLowerCase().includes('pickup')) {
                    EventIcon = Truck;
                    eventType = 'pickup';
                  } else if (statusLabel.toLowerCase().includes('tránsito') || statusLabel.toLowerCase().includes('transit')) {
                    EventIcon = Truck;
                    eventType = 'transit';
                  } else if (statusLabel.toLowerCase().includes('entrega') || statusLabel.toLowerCase().includes('delivery')) {
                    EventIcon = CheckCircle;
                    eventType = 'delivery';
                  } else if (statusLabel.toLowerCase().includes('incidencia') || eventData.incidence) {
                    EventIcon = AlertCircle;
                    eventType = 'incidence';
                  }
                  
                  return (
                    <div key={eventIndex} className={styles.eventItem}>
                      <div className={styles.eventTimeline}>
                        <div className={`${styles.eventDot} ${styles[`eventDot${eventType.charAt(0).toUpperCase() + eventType.slice(1)}`]}`}>
                          <EventIcon size={14} />
                        </div>
                        {!isLast && <div className={styles.eventLine} />}
                      </div>
                      <div className={styles.eventContent}>
                        <div className={styles.eventHeader}>
                          <div className={styles.eventStatus}>{statusLabel}</div>
                          {eventTimestamp && (
                            <div className={styles.eventTime}>
                              {formatDate(eventTimestamp)}
                            </div>
                          )}
                        </div>
                        {eventData.description && (
                          <div className={styles.eventDescription}>{eventData.description}</div>
                        )}
                        {eventData.receivedBy && (
                          <div className={styles.eventReceivedBy}>
                            <User size={12} />
                            <span>Recibido por: {eventData.receivedBy}</span>
                          </div>
                        )}
                        {eventData.incidence && (
                          <div className={styles.eventIncidence}>
                            <AlertCircle size={14} />
                            <span>Incidencia: {eventData.incidenceType || 'Sin detalles'}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </Card>
    );
  }

  // Encontrar el índice del estado actual en el flujo normal
  const currentStatusIndex = SHIPMENT_STATUSES.findIndex(s => s.value === status);
  const currentStatusOrder = currentStatusIndex >= 0 ? SHIPMENT_STATUSES[currentStatusIndex].order : -1;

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

  return (
    <Card className={styles.card}>
      {/* Header del Card con información básica de la guía */}
      <div className={styles.cardHeader}>
        <div className={styles.cardHeaderContent}>
          <div className={styles.shipmentTitle}>
            <span className={styles.shipmentNumber}>Guía {shipmentIndex + 1}</span>
            {box?.name && <span className={styles.boxName}> - {box.name}</span>}
            {carrier && <span className={styles.carrierName}> - {carrier}</span>}
          </div>
          <div className={styles.shipmentSubtitle}>
            {envioClickOrderId && (
              <span className={styles.guideId}>
                Número de guía: <strong>{envioClickOrderId}</strong>
              </span>
            )}
            {trackingCode && (
              <span className={styles.trackingCode}>
                Rastreo: <strong>{trackingCode}</strong>
              </span>
            )}
            {carrierProduct && (
              <span className={styles.productTag}>{carrierProduct}</span>
            )}
          </div>
        </div>
        <div className={styles.cardHeaderActions}>
          {totalShipments > 1 && (
            <span className={styles.shipmentBadge}>{shipmentIndex + 1} de {totalShipments}</span>
          )}
          {/* Botones de acción */}
          <div className={styles.guideActions}>
            {/* Si falló, mostrar botón de reintentar */}
            {(status === 'FAILED' || status === 'PENDING_RETRY') && (
              <Button
                variant="primary"
                size="small"
                onClick={handleRetryShipment}
                icon={<RotateCcw size={16} className={retrying ? styles.spinning : ''} />}
                disabled={retrying}
              >
                {retrying ? 'Reintentando...' : 'Reintentar Creación'}
              </Button>
            )}

            {/* Si tiene guía, mostrar botones de impresión/descarga */}
            {(guideUrl || guidePdf) && (
              <>
                <Button
                  variant="primary"
                  size="small"
                  onClick={handlePrintGuide}
                  icon={<Printer size={16} />}
                >
                  Imprimir Guía
                </Button>
                <Button
                  variant="outline"
                  size="small"
                  onClick={handleDownloadGuide}
                  icon={<Download size={16} />}
                >
                  Descargar Guía
                </Button>
                {guideUrl && (
                  <a
                    href={guideUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.guideLinkButton}
                  >
                    <ExternalLink size={16} />
                    Ver en nueva pestaña
                  </a>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Contenido del Card */}
      <div className={styles.cardContent}>
        {/* Step Progress Bar */}
        <div className={styles.progressBar}>
        {SHIPMENT_STATUSES.map((statusItem, index) => {
          const StatusIcon = statusItem.icon;
          const isCompleted = isStatusCompleted(statusItem.order);
          const isCurrent = isStatusCurrent(statusItem.order);
          const isFuture = isStatusFuture(statusItem.order);
          const statusDate = getStatusDate(statusItem.value);

          return (
            <div key={statusItem.value} className={styles.stepContainer}>
              <div className={styles.stepWrapper}>
                <div
                  className={`
                    ${styles.step}
                    ${isCompleted ? styles.stepCompleted : ''}
                    ${isCurrent ? styles.stepCurrent : ''}
                    ${isFuture ? styles.stepFuture : ''}
                    ${styles.stepReadOnly}
                  `}
                  title={isCurrent ? 'Estado actual' : ''}
                >
                  <div className={styles.stepIcon}>
                    {isCompleted ? (
                      <CheckCircle size={20} />
                    ) : (
                      <StatusIcon size={20} />
                    )}
                  </div>
                  <div className={styles.stepLabel}>{statusItem.label}</div>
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
                </div>
                
                {index < SHIPMENT_STATUSES.length - 1 && (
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

        {/* Indicador de solo lectura */}
        <div className={styles.readOnlyIndicator}>
          <AlertCircle size={14} />
          <span>El estado se actualiza automáticamente desde EnvioClick</span>
        </div>

        {/* Mensaje de error si falló */}
        {errorMessage && (
          <div className={styles.errorMessage}>
            <AlertCircle size={16} />
            <div>
              <strong>Error:</strong> {errorMessage}
              {retryCount > 0 && (
                <span className={styles.retryInfo}>
                  (Intentos: {retryCount})
                </span>
              )}
            </div>
          </div>
        )}

        {/* Detalles del shipment */}
        <div className={styles.shipmentDetails}>
          {/* Información de rastreo */}
          {trackingCode && (
            <div className={styles.detailItem}>
              <div className={styles.detailIcon}>
                <Hash size={16} />
              </div>
              <div className={styles.detailContent}>
                <span className={styles.detailLabel}>Código de rastreo</span>
                <span className={styles.detailValue}>{trackingCode}</span>
              </div>
            </div>
          )}

          {/* Fechas importantes */}
          {scheduledPickupDate && (
            <div className={styles.detailItem}>
              <div className={styles.detailIcon}>
                <CalendarClock size={16} />
              </div>
              <div className={styles.detailContent}>
                <span className={styles.detailLabel}>Recolección programada</span>
                <span className={styles.detailValue}>{formatDate(scheduledPickupDate)}</span>
              </div>
            </div>
          )}

          {realPickupDate && (
            <div className={styles.detailItem}>
              <div className={styles.detailIcon}>
                <CalendarCheck size={16} />
              </div>
              <div className={styles.detailContent}>
                <span className={styles.detailLabel}>Fecha de recolección</span>
                <span className={styles.detailValue}>{formatDate(realPickupDate)}</span>
              </div>
            </div>
          )}

          {arrivalDate && (
            <div className={styles.detailItem}>
              <div className={styles.detailIcon}>
                <Calendar size={16} />
              </div>
              <div className={styles.detailContent}>
                <span className={styles.detailLabel}>Entrega estimada</span>
                <span className={styles.detailValue}>{formatDate(arrivalDate)}</span>
              </div>
            </div>
          )}

          {/* Información de envío */}
          {deliveryDays !== null && deliveryDays !== undefined && (
            <div className={styles.detailItem}>
              <div className={styles.detailIcon}>
                <Timer size={16} />
              </div>
              <div className={styles.detailContent}>
                <span className={styles.detailLabel}>Tiempo estimado</span>
                <span className={styles.detailValue}>
                  {deliveryDays === 0
                    ? 'Mismo día'
                    : deliveryDays === 1
                    ? '1 día'
                    : `${deliveryDays} días`}
                </span>
              </div>
            </div>
          )}

          <div className={styles.detailItem}>
            <div className={styles.detailIcon}>
              <DollarSign size={16} />
            </div>
            <div className={styles.detailContent}>
              <span className={styles.detailLabel}>Costo de envío</span>
              <span className={styles.detailValue}>{formatPrice(shippingCost)}</span>
            </div>
          </div>

          {myShipmentRef && (
            <div className={styles.detailItem}>
              <div className={styles.detailIcon}>
                <FileText size={16} />
              </div>
              <div className={styles.detailContent}>
                <span className={styles.detailLabel}>Referencia interna</span>
                <span className={styles.detailValue}>{myShipmentRef}</span>
              </div>
            </div>
          )}
        </div>

        {/* Historial de eventos */}
        {parsedEvents.length > 0 && (
          <div className={styles.eventsSection}>
            <h4 className={styles.eventsTitle}>Historial de eventos</h4>
            <div className={styles.eventsList}>
              {parsedEvents.map((event, eventIndex) => {
                const eventData = typeof event === 'string' ? (() => {
                  try {
                    return JSON.parse(event);
                  } catch {
                    return { status: event };
                  }
                })() : event;

                const eventTimestamp = eventData.timestamp || eventData.date || eventData.createdAt;
                const statusLabel = eventData.status || eventData.statusLabel || 'Evento';
                const isLast = eventIndex === parsedEvents.length - 1;
                
                // Determinar icono según el tipo de evento
                let EventIcon = Package;
                let eventType = 'default';
                if (statusLabel.toLowerCase().includes('recolección') || statusLabel.toLowerCase().includes('pickup')) {
                  EventIcon = Truck;
                  eventType = 'pickup';
                } else if (statusLabel.toLowerCase().includes('tránsito') || statusLabel.toLowerCase().includes('transit')) {
                  EventIcon = Truck;
                  eventType = 'transit';
                } else if (statusLabel.toLowerCase().includes('entrega') || statusLabel.toLowerCase().includes('delivery')) {
                  EventIcon = CheckCircle;
                  eventType = 'delivery';
                } else if (statusLabel.toLowerCase().includes('incidencia') || eventData.incidence) {
                  EventIcon = AlertCircle;
                  eventType = 'incidence';
                }
                
                return (
                  <div key={eventIndex} className={styles.eventItem}>
                    <div className={styles.eventTimeline}>
                      <div className={`${styles.eventDot} ${styles[`eventDot${eventType.charAt(0).toUpperCase() + eventType.slice(1)}`]}`}>
                        <EventIcon size={14} />
                      </div>
                      {!isLast && <div className={styles.eventLine} />}
                    </div>
                    <div className={styles.eventContent}>
                      <div className={styles.eventHeader}>
                        <div className={styles.eventStatus}>{statusLabel}</div>
                        {eventTimestamp && (
                          <div className={styles.eventTime}>
                            {formatDate(eventTimestamp)}
                          </div>
                        )}
                      </div>
                      {eventData.description && (
                        <div className={styles.eventDescription}>{eventData.description}</div>
                      )}
                      {eventData.receivedBy && (
                        <div className={styles.eventReceivedBy}>
                          <User size={12} />
                          <span>Recibido por: {eventData.receivedBy}</span>
                        </div>
                      )}
                      {eventData.incidence && (
                        <div className={styles.eventIncidence}>
                          <AlertCircle size={14} />
                          <span>Incidencia: {eventData.incidenceType || 'Sin detalles'}</span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </Card>
  );
};

export default ShipmentStatusProgress;

