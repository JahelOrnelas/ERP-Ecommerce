'use client';

import React, { useState, useEffect } from 'react';
import { Truck, Package, Clock, MapPin, ExternalLink, CheckCircle, AlertCircle, Loader2, Printer, Download, RefreshCw } from 'lucide-react';
import Card from '../UI/Card/Card';
import Button from '../UI/Button/Button';
import { useGlobalToast } from '@/contexts/ToastContext';
import styles from './OrderShipmentInfo.module.css';

const STATUS_LABELS = {
  PENDING_PICKUP: 'Pendiente de Recolección',
  IN_TRANSIT: 'En tránsito',
  OUT_FOR_DELIVERY: 'En camino de entrega',
  DELIVERED: 'Entregado',
  INCIDENCE: 'Incidencia',
  CANCELLED: 'Cancelado',
  RETURNED: 'Devuelto',
  FAILED: 'Falló la creación',
  PENDING_RETRY: 'Pendiente de reintento',
};

const STATUS_COLORS = {
  PENDING_PICKUP: 'warning',
  IN_TRANSIT: 'info',
  OUT_FOR_DELIVERY: 'info',
  DELIVERED: 'success',
  INCIDENCE: 'error',
  CANCELLED: 'error',
  RETURNED: 'error',
  FAILED: 'error',
  PENDING_RETRY: 'warning',
};

export default function OrderShipmentInfo({ orderId }) {
  const [shipments, setShipments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [retryingShipmentId, setRetryingShipmentId] = useState(null);
  const { showSuccess, showError } = useGlobalToast();

  useEffect(() => {
    if (orderId) {
      loadShipments();
    }
  }, [orderId]);

  const loadShipments = async () => {
    try {
      setLoading(true);
      setError(null);

      // Obtener el pedido con sus shipments
      const response = await fetch(`/api/orders/${orderId}`);
      if (response.ok) {
        const data = await response.json();
        if (data.order?.shipments) {
          setShipments(data.order.shipments);
        }
      } else {
        setError('Error al cargar información de envíos');
      }
    } catch (err) {
      console.error('Error loading shipments:', err);
      setError('Error de conexión');
    } finally {
      setLoading(false);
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

  // Función para descargar/imprimir la guía desde base64
  const handleDownloadGuide = (shipment) => {
    if (shipment.guidePdf) {
      // Si tenemos el PDF en base64, descargarlo directamente
      try {
        const byteCharacters = atob(shipment.guidePdf);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        const blob = new Blob([byteArray], { type: 'application/pdf' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `guia-envio-${shipment.trackingCode || shipment.envioClickOrderId || 'guia'}.pdf`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      } catch (error) {
        console.error('Error al descargar guía desde base64:', error);
        // Si falla, intentar abrir la URL
        if (shipment.guideUrl) {
          window.open(shipment.guideUrl, '_blank');
        }
      }
    } else if (shipment.guideUrl) {
      // Si solo tenemos la URL, abrirla en una nueva pestaña
      window.open(shipment.guideUrl, '_blank');
    }
  };

  // Función para imprimir la guía
  const handleRetryShipment = async (shipmentId) => {
    if (!orderId) return;
    
    try {
      setRetryingShipmentId(shipmentId);
      const response = await fetch(`/api/orders/${orderId}/shipments/${shipmentId}/retry`, {
        method: 'POST',
      });

      const data = await response.json();

      if (response.ok && data.success) {
        showSuccess('Guía de envío creada exitosamente');
        // Recargar shipments
        await loadShipments();
      } else {
        showError(data.error || data.details || 'Error al reintentar la creación de la guía');
      }
    } catch (err) {
      console.error('Error reintentando shipment:', err);
      showError('Error de conexión al reintentar la creación de la guía');
    } finally {
      setRetryingShipmentId(null);
    }
  };

  const handlePrintGuide = (shipment) => {
    if (shipment.guidePdf) {
      // Si tenemos el PDF en base64, crear una ventana de impresión
      try {
        const byteCharacters = atob(shipment.guidePdf);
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
        // Si falla, intentar abrir la URL
        if (shipment.guideUrl) {
          const printWindow = window.open(shipment.guideUrl, '_blank');
          if (printWindow) {
            printWindow.onload = () => {
              printWindow.print();
            };
          }
        }
      }
    } else if (shipment.guideUrl) {
      // Si solo tenemos la URL, abrirla en una nueva pestaña para imprimir
      const printWindow = window.open(shipment.guideUrl, '_blank');
      if (printWindow) {
        printWindow.onload = () => {
          printWindow.print();
        };
      }
    }
  };

  if (loading) {
    return (
      <Card className={styles.container}>
        <div className={styles.loading}>
          <Loader2 size={20} className={styles.spinner} />
          <span>Cargando información de envíos...</span>
        </div>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className={styles.container}>
        <div className={styles.error}>
          <AlertCircle size={20} />
          <span>{error}</span>
        </div>
      </Card>
    );
  }

  if (shipments.length === 0) {
    return null; // No mostrar nada si no hay envíos
  }

  return (
    <Card className={styles.container}>
      <div className={styles.header}>
        <Truck size={24} />
        <h2>Información de Envíos</h2>
        {shipments.length > 1 && (
          <span className={styles.badge}>{shipments.length} guías</span>
        )}
      </div>

      <div className={styles.shipmentsList}>
        {shipments.map((shipment, index) => {
          const statusColor = STATUS_COLORS[shipment.status] || 'info';
          const events = shipment.events || [];

          return (
            <div key={shipment.id} className={styles.shipmentCard}>
              <div className={styles.shipmentHeader}>
                <div className={styles.shipmentInfo}>
                  <h3>
                    Guía {index + 1}
                    {shipment.box?.name && (
                      <span className={styles.boxName}> - {shipment.box.name}</span>
                    )}
                  </h3>
                  <div className={styles.carrierInfo}>
                    <span className={styles.carrier}>{shipment.carrier || 'Paquetería no especificada'}</span>
                    {shipment.carrierProduct && (
                      <span className={styles.product}>{shipment.carrierProduct}</span>
                    )}
                  </div>
                  {shipment.envioClickOrderId && (
                    <div className={styles.guideNumber}>
                      <span className={styles.guideLabel}>Número de guía EnvioClick:</span>
                      <span className={styles.guideValue}>{shipment.envioClickOrderId}</span>
                    </div>
                  )}
                </div>
                <div className={styles.shipmentStatus}>
                  <div className={`${styles.statusBadge} ${styles[statusColor]}`}>
                    {STATUS_LABELS[shipment.status] || shipment.status}
                  </div>
                </div>
              </div>

              {/* Botones de acción para la guía */}
              <div className={styles.guideActions}>
                {/* Si falló, mostrar botón de reintentar */}
                {(shipment.status === 'FAILED' || shipment.status === 'PENDING_RETRY') && (
                  <Button
                    variant="primary"
                    size="small"
                    onClick={() => handleRetryShipment(shipment.id)}
                    icon={<RefreshCw size={16} className={retryingShipmentId === shipment.id ? styles.spinning : ''} />}
                    disabled={retryingShipmentId === shipment.id}
                  >
                    {retryingShipmentId === shipment.id ? 'Reintentando...' : 'Reintentar Creación'}
                  </Button>
                )}

                {/* Si tiene guía, mostrar botones de impresión/descarga */}
                {(shipment.guideUrl || shipment.guidePdf) && (
                  <>
                    <Button
                      variant="primary"
                      size="small"
                      onClick={() => handlePrintGuide(shipment)}
                      icon={<Printer size={16} />}
                    >
                      Imprimir Guía
                    </Button>
                    <Button
                      variant="outline"
                      size="small"
                      onClick={() => handleDownloadGuide(shipment)}
                      icon={<Download size={16} />}
                    >
                      Descargar Guía
                    </Button>
                    {shipment.guideUrl && (
                      <a
                        href={shipment.guideUrl}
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

              {/* Mostrar mensaje de error si falló */}
              {shipment.errorMessage && (
                <div className={styles.errorMessage}>
                  <AlertCircle size={16} />
                  <div>
                    <strong>Error:</strong> {shipment.errorMessage}
                    {shipment.retryCount > 0 && (
                      <span className={styles.retryInfo}>
                        (Intentos: {shipment.retryCount})
                      </span>
                    )}
                  </div>
                </div>
              )}

              <div className={styles.shipmentDetails}>
                {shipment.trackingCode && (
                  <div className={styles.detailRow}>
                    <span className={styles.label}>Código de rastreo:</span>
                    <span className={styles.value}>{shipment.trackingCode}</span>
                  </div>
                )}

                {shipment.deliveryDays !== null && shipment.deliveryDays !== undefined && (
                  <div className={styles.detailRow}>
                    <span className={styles.label}>Tiempo estimado:</span>
                    <span className={styles.value}>
                      {shipment.deliveryDays === 0
                        ? 'Mismo día'
                        : shipment.deliveryDays === 1
                        ? '1 día'
                        : `${shipment.deliveryDays} días`}
                    </span>
                  </div>
                )}

                <div className={styles.detailRow}>
                  <span className={styles.label}>Costo de envío:</span>
                  <span className={styles.value}>{formatPrice(shipment.shippingCost)}</span>
                </div>

                {shipment.realPickupDate && (
                  <div className={styles.detailRow}>
                    <span className={styles.label}>Fecha de recolección:</span>
                    <span className={styles.value}>{formatDate(shipment.realPickupDate)}</span>
                  </div>
                )}

                {shipment.realDeliveryDate && (
                  <div className={styles.detailRow}>
                    <span className={styles.label}>Fecha de entrega:</span>
                    <span className={styles.value}>{formatDate(shipment.realDeliveryDate)}</span>
                  </div>
                )}

                {shipment.myShipmentRef && (
                  <div className={styles.detailRow}>
                    <span className={styles.label}>Referencia interna:</span>
                    <span className={styles.value}>{shipment.myShipmentRef}</span>
                  </div>
                )}
              </div>

              {events.length > 0 && (
                <div className={styles.eventsSection}>
                  <h4>Historial de eventos</h4>
                  <div className={styles.eventsList}>
                    {events.map((event, eventIndex) => (
                      <div key={eventIndex} className={styles.eventItem}>
                        <div className={styles.eventTime}>
                          {formatDate(event.timestamp)}
                        </div>
                        <div className={styles.eventContent}>
                          <div className={styles.eventStatus}>{event.status}</div>
                          {event.description && (
                            <div className={styles.eventDescription}>{event.description}</div>
                          )}
                          {event.receivedBy && (
                            <div className={styles.eventReceivedBy}>
                              Recibido por: {event.receivedBy}
                            </div>
                          )}
                          {event.incidence && (
                            <div className={styles.eventIncidence}>
                              <AlertCircle size={14} />
                              Incidencia: {event.incidenceType || 'Sin detalles'}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
}

