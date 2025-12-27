'use client';

import React, { useState, useEffect } from 'react';
import { MessageSquare, ChevronRight, Clock, CheckCircle, XCircle, AlertCircle, Image as ImageIcon, Loader2 } from 'lucide-react';
import styles from './MyTickets.module.css';

const MyTickets = ({ onBack }) => {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [loadingTicket, setLoadingTicket] = useState(false);

  useEffect(() => {
    loadTickets();
  }, []);

  const loadTickets = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch('/api/support/tickets');
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al cargar tickets');
      }

      setTickets(data.tickets || []);
    } catch (err) {
      console.error('Error al cargar tickets:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const loadTicketDetails = async (ticketId) => {
    try {
      setLoadingTicket(true);
      const response = await fetch(`/api/support/tickets/${ticketId}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al cargar ticket');
      }

      setSelectedTicket(data.ticket);
    } catch (err) {
      console.error('Error al cargar ticket:', err);
      alert(err.message);
    } finally {
      setLoadingTicket(false);
    }
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('es-MX', {
      year: 'numeric',
      month: 'short',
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

  if (selectedTicket) {
    return (
      <div className={styles.container}>
        <div className={styles.header}>
          <button onClick={() => setSelectedTicket(null)} className={styles.backButton}>
            ← Volver
          </button>
          <h2 className={styles.title}>Ticket de Soporte</h2>
        </div>

        {loadingTicket ? (
          <div className={styles.loadingContainer}>
            <Loader2 className={styles.loader} size={24} />
            <p>Cargando ticket...</p>
          </div>
        ) : (
          <div className={styles.ticketDetails}>
            {/* Información del ticket */}
            <div className={styles.ticketHeader}>
              <div className={styles.ticketHeaderTop}>
                <h3 className={styles.ticketSubject}>{selectedTicket.subject}</h3>
                <div className={styles.ticketMeta}>
                  {getStatusBadge(selectedTicket.status)}
                  {getPriorityBadge(selectedTicket.priority)}
                </div>
              </div>
              <div className={styles.ticketInfo}>
                <span className={styles.ticketInfoItem}>
                  <strong>Módulo:</strong> {selectedTicket.module}
                </span>
                {selectedTicket.screen && (
                  <span className={styles.ticketInfoItem}>
                    <strong>Pantalla:</strong> {selectedTicket.screen}
                  </span>
                )}
                {selectedTicket.operation && (
                  <span className={styles.ticketInfoItem}>
                    <strong>Operación:</strong> {selectedTicket.operation}
                  </span>
                )}
                <span className={styles.ticketInfoItem}>
                  <strong>Creado:</strong> {formatDate(selectedTicket.createdAt)}
                </span>
              </div>
            </div>

            {/* Conversación */}
            <div className={styles.conversation}>
              {/* Mensaje inicial del usuario */}
              <div className={styles.message}>
                <div className={styles.messageHeader}>
                  <span className={styles.messageAuthor}>Tú</span>
                  <span className={styles.messageDate}>{formatDate(selectedTicket.createdAt)}</span>
                </div>
                <div className={styles.messageContent}>
                  <p>{selectedTicket.description}</p>
                  {selectedTicket.imageUrl && (
                    <div className={styles.messageImage}>
                      <img src={selectedTicket.imageUrl} alt="Adjunto" />
                    </div>
                  )}
                </div>
              </div>

              {/* Respuestas */}
              {selectedTicket.responses && selectedTicket.responses.map((response) => (
                <div key={response.id} className={`${styles.message} ${styles.messageAdmin}`}>
                  <div className={styles.messageHeader}>
                    <span className={styles.messageAuthor}>
                      {response.adminUserId ? 'Soporte' : response.user?.displayName || 'Usuario'}
                    </span>
                    <span className={styles.messageDate}>{formatDate(response.createdAt)}</span>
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
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        {onBack && (
          <button onClick={onBack} className={styles.backButton}>
            ← Volver
          </button>
        )}
        <h2 className={styles.title}>Mis Tickets de Soporte</h2>
      </div>

      {loading ? (
        <div className={styles.loadingContainer}>
          <Loader2 className={styles.loader} size={24} />
          <p>Cargando tickets...</p>
        </div>
      ) : error ? (
        <div className={styles.errorContainer}>
          <p>{error}</p>
          <button onClick={loadTickets} className={styles.retryButton}>
            Reintentar
          </button>
        </div>
      ) : tickets.length === 0 ? (
        <div className={styles.emptyState}>
          <MessageSquare size={48} />
          <p>No tienes tickets de soporte</p>
          <p className={styles.emptySubtext}>
            Cuando crees un ticket de soporte, aparecerá aquí
          </p>
        </div>
      ) : (
        <div className={styles.ticketsList}>
          {tickets.map((ticket) => (
            <div
              key={ticket.id}
              className={styles.ticketItem}
              onClick={() => loadTicketDetails(ticket.id)}
            >
              <div className={styles.ticketItemContent}>
                <div className={styles.ticketItemHeader}>
                  <h3 className={styles.ticketItemSubject}>{ticket.subject}</h3>
                  {getStatusBadge(ticket.status)}
                </div>
                <div className={styles.ticketItemMeta}>
                  <span className={styles.ticketItemModule}>{ticket.module}</span>
                  <span className={styles.ticketItemDate}>{formatDate(ticket.createdAt)}</span>
                  {ticket.responses && ticket.responses.length > 0 && (
                    <span className={styles.ticketItemResponses}>
                      {ticket.responses.length} respuesta{ticket.responses.length !== 1 ? 's' : ''}
                    </span>
                  )}
                </div>
              </div>
              <ChevronRight size={20} className={styles.ticketItemArrow} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default MyTickets;
