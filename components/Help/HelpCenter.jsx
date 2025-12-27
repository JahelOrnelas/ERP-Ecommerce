'use client';

import React, { useState } from 'react';
import { X, HelpCircle, MessageSquare, Ticket } from 'lucide-react';
import FAQ from './FAQ/FAQ';
import SupportTicketForm from './SupportTicket/SupportTicketForm';
import MyTickets from './MyTickets/MyTickets';
import styles from './HelpCenter.module.css';

const HelpCenter = ({ isOpen, onClose }) => {
  const [activeTab, setActiveTab] = useState('faq'); // 'faq' | 'ticket' | 'my-tickets'

  if (!isOpen) return null;

  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  return (
    <div className={styles.overlay} onClick={handleBackdropClick}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className={styles.header}>
          <div className={styles.headerLeft}>
            <HelpCircle size={24} className={styles.headerIcon} />
            <h2 className={styles.title}>Centro de Ayuda</h2>
          </div>
          <button
            onClick={onClose}
            className={styles.closeButton}
            aria-label="Cerrar"
          >
            <X size={20} />
          </button>
        </div>

        {/* Tabs */}
        <div className={styles.tabs}>
          <button
            className={`${styles.tab} ${activeTab === 'faq' ? styles.tabActive : ''}`}
            onClick={() => setActiveTab('faq')}
          >
            <HelpCircle size={18} />
            <span>Preguntas Frecuentes</span>
          </button>
          <button
            className={`${styles.tab} ${activeTab === 'my-tickets' ? styles.tabActive : ''}`}
            onClick={() => setActiveTab('my-tickets')}
          >
            <Ticket size={18} />
            <span>Mis Tickets</span>
          </button>
          <button
            className={`${styles.tab} ${activeTab === 'ticket' ? styles.tabActive : ''}`}
            onClick={() => setActiveTab('ticket')}
          >
            <MessageSquare size={18} />
            <span>Crear Ticket</span>
          </button>
        </div>

        {/* Content */}
        <div className={styles.content}>
          {activeTab === 'faq' ? (
            <FAQ onNeedSupport={() => setActiveTab('ticket')} />
          ) : activeTab === 'my-tickets' ? (
            <MyTickets />
          ) : (
            <SupportTicketForm onSuccess={() => {
              setActiveTab('my-tickets');
              // Opcional: mostrar mensaje de éxito
            }} />
          )}
        </div>
      </div>
    </div>
  );
};

export default HelpCenter;
