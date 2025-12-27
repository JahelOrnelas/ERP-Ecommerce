'use client';

import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  MessageSquare,
  Send,
  XCircle,
  CheckCircle,
  Clock,
  AlertCircle,
  Image as ImageIcon,
  Loader2,
  Upload
} from 'lucide-react';
import styles from './SupportTicketDetails.module.css';

const SupportTicketDetails = ({ ticketId, onBack }) => {
  const [ticket, setTicket] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [responseMessage, setResponseMessage] = useState('');
  const [responseImage, setResponseImage] = useState(null);
  const [responseImagePreview, setResponseImagePreview] = useState(null);
  const [sending, setSending] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  useEffect(() => {
    loadTicket();
  }, [ticketId]);

  const loadTicket = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch(`/api/admin/support/tickets/${ticketId}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al cargar ticket');
      }

      setTicket(data.ticket);
    } catch (err) {
      console.error('Error al cargar ticket:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleImageSelect = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Validar tipo
    if (!file.type.startsWith('image/')) {
      alert('Por favor selecciona una imagen válida');
      return;
    }

    // Validar tamaño (5MB)
    if (file.size > 5 * 1024 * 1024) {
      alert('La imagen no debe exceder 5MB');
      return;
    }

    setResponseImage(file);
    const reader = new FileReader();
    reader.onloadend = () => {
      setResponseImagePreview(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const removeImage = () => {
    setResponseImage(null);
    setResponseImagePreview(null);
  };

  const uploadImage = async (file) => {
    const formData = new FormData();
    formData.append('image', file);

    const response = await fetch('/api/support/upload-image', {
      method: 'POST',
      body: formData
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Error al subir imagen');
    }

    return data.imageUrl;
  };

  const handleSendResponse = async () => {
    if (!responseMessage.trim() && !responseImage) {
      alert('Por favor ingresa un mensaje o adjunta una imagen');
      return;
    }

    try {
      setSending(true);

      let imageUrl = null;
      if (responseImage) {
        imageUrl = await uploadImage(responseImage);
      }

      const response = await fetch(`/api/admin/support/tickets/${ticketId}/responses`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          message: responseMessage.trim(),
          imageUrl
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al enviar respuesta');
      }

      // Limpiar formulario
      setResponseMessage('');
      setResponseImage(null);
      setResponseImagePreview(null);

      // Recargar ticket para ver la nueva respuesta
      await loadTicket();
    } catch (err) {
      console.error('Error al enviar respuesta:', err);
      alert(err.message);
    } finally {
      setSending(false);
    }
  };

  const handleUpdateStatus = async (newStatus) => {
    try {
      setUpdatingStatus(true);
      const response = await fetch(`/api/admin/support/tickets/${ticketId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ status: newStatus })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al actualizar estado');
      }

      await loadTicket();
    } catch (err) {
      console.error('Error al actualizar estado:', err);
      alert(err.message);
    } finally {
      setUpdatingStatus(false);
    }
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('es-MX', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getStatusBadge = (status) => {
    const statusMap = {
      OPEN: { label: 'Abierto', class: styles.statusOpen, icon: <AlertCircle size={14} /> },
      IN_PROGRESS: { label: 'En Progreso', class: styles.statusInProgress, icon: <Clock size={14} /> },
      RESOLVED: { label: 'Resuelto', class: styles.statusResolved, icon: <CheckCircle size={14} /> },
      CLOSED: { label: 'Cerrado', class: styles.statusClosed, icon: <XCircle size={14} /> }
    };
    const statusInfo = statusMap[status] || statusMap.OPEN;
    return (
      <span className={`${styles.statusBadge} ${statusInfo.class}`}>
        {statusInfo.icon}
        {statusInfo.label}
      </span>
    );
  };

  const getPriorityBadge = (priority) => {
    const priorityMap = {
      LOW: { label: 'Baja', class: styles.priorityLow },
      MEDIUM: { label: 'Media', class: styles.priorityMedium },
      HIGH: { label: 'Alta', class: styles.priorityHigh },
      URGENT: { label: 'Urgente', class: styles.priorityUrgent }
    };
    const priorityInfo = priorityMap[priority] || priorityMap.MEDIUM;
    return (
      <span className={`${styles.priorityBadge} ${priorityInfo.class}`}>
        {priorityInfo.label}
      </span>
    );
  };

  if (loading) {
    return (
      <div className={styles.container}>
        <div className={styles.loadingContainer}>
          <Loader2 className={styles.loader} size={48} />
          <p>Cargando ticket...</p>
        </div>
      </div>
    );
  }

  if (error || !ticket) {
    return (
      <div className={styles.container}>
        <div className={styles.errorContainer}>
          <XCircle size={48} className={styles.errorIcon} />
          <h3>Error al cargar ticket</h3>
          <p>{error || 'Ticket no encontrado'}</p>
          <button onClick={onBack} className={styles.backButton}>
            <ArrowLeft size={16} />
            Volver
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      {/* Header */}
      <div className={styles.header}>
        <button onClick={onBack} className={styles.backButton}>
          <ArrowLeft size={20} />
          Volver
        </button>
        <div className={styles.headerContent}>
          <h1 className={styles.title}>Ticket de Soporte</h1>
          <div className={styles.headerActions}>
            {getStatusBadge(ticket.status)}
            {getPriorityBadge(ticket.priority)}
            {ticket.status !== 'CLOSED' && (
              <button
                onClick={() => handleUpdateStatus('CLOSED')}
                className={styles.closeButton}
                disabled={updatingStatus}
              >
                {updatingStatus ? (
                  <Loader2 size={16} className={styles.spinner} />
                ) : (
                  <XCircle size={16} />
                )}
                Cerrar Ticket
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Información del ticket */}
      <div className={styles.ticketInfo}>
        <div className={styles.infoRow}>
          <div className={styles.infoItem}>
            <span className={styles.infoLabel}>Tenant:</span>
            <span className={styles.infoValue}>{ticket.tenant?.name || 'N/A'}</span>
          </div>
          <div className={styles.infoItem}>
            <span className={styles.infoLabel}>Usuario:</span>
            <span className={styles.infoValue}>
              {ticket.user ? (
                <>
                  {ticket.user.displayName || ticket.user.email}
                  {ticket.user.email && (
                    <span className={styles.infoSubtext}>{ticket.user.email}</span>
                  )}
                </>
              ) : (
                'Usuario anónimo'
              )}
            </span>
          </div>
        </div>
        <div className={styles.infoRow}>
          <div className={styles.infoItem}>
            <span className={styles.infoLabel}>Módulo:</span>
            <span className={styles.infoValue}>{ticket.module}</span>
          </div>
          {ticket.screen && (
            <div className={styles.infoItem}>
              <span className={styles.infoLabel}>Pantalla:</span>
              <span className={styles.infoValue}>{ticket.screen}</span>
            </div>
          )}
          {ticket.operation && (
            <div className={styles.infoItem}>
              <span className={styles.infoLabel}>Operación:</span>
              <span className={styles.infoValue}>{ticket.operation}</span>
            </div>
          )}
        </div>
        <div className={styles.infoRow}>
          <div className={styles.infoItem}>
            <span className={styles.infoLabel}>Creado:</span>
            <span className={styles.infoValue}>{formatDate(ticket.createdAt)}</span>
          </div>
          <div className={styles.infoItem}>
            <span className={styles.infoLabel}>Última actualización:</span>
            <span className={styles.infoValue}>{formatDate(ticket.updatedAt)}</span>
          </div>
        </div>
      </div>

      {/* Conversación */}
      <div className={styles.conversation}>
        <h3 className={styles.conversationTitle}>Conversación</h3>

        {/* Mensaje inicial del usuario */}
        <div className={styles.message}>
          <div className={styles.messageHeader}>
            <div>
              <span className={styles.messageAuthor}>
                {ticket.user?.displayName || ticket.user?.email || 'Usuario'}
              </span>
              <span className={styles.messageDate}>{formatDate(ticket.createdAt)}</span>
            </div>
          </div>
          <div className={styles.messageContent}>
            <h4 className={styles.messageSubject}>{ticket.subject}</h4>
            <p>{ticket.description}</p>
            {ticket.imageUrl && (
              <div className={styles.messageImage}>
                <img src={ticket.imageUrl} alt="Adjunto" />
              </div>
            )}
          </div>
        </div>

        {/* Respuestas */}
        {ticket.responses && ticket.responses.map((response) => (
          <div
            key={response.id}
            className={`${styles.message} ${response.adminUserId ? styles.messageAdmin : ''}`}
          >
            <div className={styles.messageHeader}>
              <div>
                <span className={styles.messageAuthor}>
                  {response.adminUserId ? 'Soporte' : response.user?.displayName || 'Usuario'}
                </span>
                <span className={styles.messageDate}>{formatDate(response.createdAt)}</span>
              </div>
            </div>
            <div className={styles.messageContent}>
              <p>{response.message}</p>
              {response.imageUrl && (
                <div className={styles.messageImage}>
                  <img src={response.imageUrl} alt="Adjunto" />
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Formulario de respuesta */}
      {ticket.status !== 'CLOSED' && (
        <div className={styles.responseForm}>
          <h3 className={styles.responseFormTitle}>Responder al ticket</h3>
          <div className={styles.responseFormContent}>
            <textarea
              value={responseMessage}
              onChange={(e) => setResponseMessage(e.target.value)}
              placeholder="Escribe tu respuesta..."
              className={styles.responseTextarea}
              rows={4}
            />
            <div className={styles.responseFormActions}>
              <div className={styles.imageUploadSection}>
                <label htmlFor="response-image" className={styles.imageUploadLabel}>
                  <Upload size={16} />
                  Adjuntar imagen
                </label>
                <input
                  id="response-image"
                  type="file"
                  accept="image/*"
                  onChange={handleImageSelect}
                  className={styles.imageInput}
                />
                {responseImagePreview && (
                  <div className={styles.imagePreview}>
                    <img src={responseImagePreview} alt="Preview" />
                    <button
                      onClick={removeImage}
                      className={styles.removeImageButton}
                      type="button"
                    >
                      <XCircle size={16} />
                    </button>
                  </div>
                )}
              </div>
              <button
                onClick={handleSendResponse}
                className={styles.sendButton}
                disabled={sending || (!responseMessage.trim() && !responseImage)}
              >
                {sending ? (
                  <>
                    <Loader2 size={16} className={styles.spinner} />
                    Enviando...
                  </>
                ) : (
                  <>
                    <Send size={16} />
                    Enviar Respuesta
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Acciones de estado */}
      {ticket.status !== 'CLOSED' && (
        <div className={styles.statusActions}>
          <h3 className={styles.statusActionsTitle}>Cambiar Estado</h3>
          <div className={styles.statusButtons}>
            {ticket.status !== 'OPEN' && (
              <button
                onClick={() => handleUpdateStatus('OPEN')}
                className={styles.statusButton}
                disabled={updatingStatus}
              >
                Marcar como Abierto
              </button>
            )}
            {ticket.status !== 'IN_PROGRESS' && (
              <button
                onClick={() => handleUpdateStatus('IN_PROGRESS')}
                className={styles.statusButton}
                disabled={updatingStatus}
              >
                Marcar como En Progreso
              </button>
            )}
            {ticket.status !== 'RESOLVED' && (
              <button
                onClick={() => handleUpdateStatus('RESOLVED')}
                className={styles.statusButton}
                disabled={updatingStatus}
              >
                Marcar como Resuelto
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default SupportTicketDetails;
