'use client';

import { PlusCircle, X, QrCode, Keyboard } from 'lucide-react';
import styles from './PendingTicketsBar.module.css';

const formatDate = (date) => {
  const value = new Date(date);
  return value.toLocaleDateString('es-MX', {
    day: '2-digit',
    month: 'short'
  });
};

const formatTime = (date) => {
  const value = new Date(date);
  return value.toLocaleTimeString('es-MX', {
    hour: '2-digit',
    minute: '2-digit'
  });
};

const PendingTicketsBar = ({
  pendingTickets,
  activeTicketId,
  onResumeTicket,
  onNewTicket,
  onRemoveTicket,
  onShowQRModal,
  onShowKeyboardHelp
}) => {
  const tickets = Array.isArray(pendingTickets) ? pendingTickets : [];

  return (
    <div className={styles.bar}>
      <div className={styles.tabs}>
        {tickets.length === 0 ? (
          <span className={styles.empty}>No hay tickets pendientes</span>
        ) : (
          tickets.map(ticket => {
            const isActive = ticket.id === activeTicketId;
            return (
              <div
                key={ticket.id}
                className={styles.tabWrapper}
                data-active={isActive ? 'true' : 'false'}
              >
                <button
                  type="button"
                  className={`${styles.tab} ${isActive ? styles.active : ''}`}
                  onClick={() => onResumeTicket?.(ticket.id)}
                >
                  <span className={styles.ticketNumber}>{ticket.number || 'Ticket'}</span>
                  <span className={styles.ticketMeta}>
                    {formatDate(ticket.createdAt)} · {formatTime(ticket.createdAt)}
                  </span>
                </button>
                {onRemoveTicket && (
                  <button
                    type="button"
                    className={`${styles.removeButton} ${isActive ? styles.removeButtonActive : ''}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      onRemoveTicket(ticket.id);
                    }}
                    title="Eliminar ticket pendiente"
                    aria-label={`Eliminar ${ticket.number || 'ticket'}`}
                  >
                    <X size={12} strokeWidth={2} />
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
      
      {/* Botones de acción */}
      <div className={styles.actionButtons}>
        {/* Botón QR - Oculto temporalmente */}
        {/* <button
          type="button"
          className={styles.actionButton}
          onClick={() => onShowQRModal?.()}
          title="Liquidar ticket con QR"
          aria-label="Liquidar ticket con QR"
        >
          <QrCode size={16} />
          <span>QR</span>
        </button> */}
        <button
          type="button"
          className={styles.actionButton}
          onClick={() => onShowKeyboardHelp?.()}
          title="Atajos de teclado (F11)"
          aria-label="Atajos de teclado"
        >
          <Keyboard size={16} />
          <span>Atajos</span>
        </button>
      </div>

      <button
        type="button"
        className={styles.newTicketButton}
        onClick={() => onNewTicket?.()}
      >
        <PlusCircle size={16} />
        <span>Nuevo Ticket</span>
      </button>
    </div>
  );
};

export default PendingTicketsBar;