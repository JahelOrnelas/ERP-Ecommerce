'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { MessageSquare, AlertCircle, Clock, CheckCircle, XCircle, Eye, Loader2, Filter } from 'lucide-react';
import DataTable from '../../Tabla/DataTable';
import SupportTicketDetails from './SupportTicketDetails';
import styles from './SupportTicketsList.module.css';

const SupportTicketsList = () => {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [showTicketDetails, setShowTicketDetails] = useState(false);
  const [filters, setFilters] = useState({
    status: '',
    priority: '',
    tenantId: ''
  });
  const [tenants, setTenants] = useState([]);

  useEffect(() => {
    loadTickets();
    loadTenants();
  }, [filters]);

  const loadTenants = async () => {
    try {
      const response = await fetch('/api/tenants');
      const data = await response.json();
      if (response.ok) {
        setTenants(data.tenants || []);
      }
    } catch (err) {
      console.error('Error al cargar tenants:', err);
    }
  };

  const loadTickets = async () => {
    try {
      setLoading(true);
      setError(null);

      const params = new URLSearchParams();
      if (filters.status) params.append('status', filters.status);
      if (filters.priority) params.append('priority', filters.priority);
      if (filters.tenantId) params.append('tenantId', filters.tenantId);

      const response = await fetch(`/api/admin/support/tickets?${params.toString()}`);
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

  // Filtrar tickets localmente
  const filteredTickets = useMemo(() => {
    return tickets.filter(ticket => {
      if (filters.status && ticket.status !== filters.status) return false;
      if (filters.priority && ticket.priority !== filters.priority) return false;
      if (filters.tenantId && ticket.tenantId !== filters.tenantId) return false;
      return true;
    });
  }, [tickets, filters]);

  const columns = [
    {
      key: 'subject',
      label: 'Asunto',
      accessor: 'subject',
      sortable: true,
      width: '30%',
      render: (value, item) => (
        <div className={styles.subjectCell}>
          <span className={styles.subjectText}>{value}</span>
          {item.imageUrl && (
            <span className={styles.hasImageBadge} title="Tiene imagen adjunta">
              📷
            </span>
          )}
        </div>
      )
    },
    {
      key: 'tenant',
      label: 'Tenant',
      accessor: 'tenant',
      sortable: true,
      width: '20%',
      render: (value) => (
        <span className={styles.tenantName}>{value?.name || 'N/A'}</span>
      )
    },
    {
      key: 'user',
      label: 'Usuario',
      accessor: 'user',
      sortable: false,
      width: '18%',
      render: (value) => (
        <div className={styles.userCell}>
          <span>{value?.displayName || value?.email || 'Usuario anónimo'}</span>
          {value?.email && (
            <span className={styles.userEmail}>{value.email}</span>
          )}
        </div>
      )
    },
    {
      key: 'module',
      label: 'Módulo',
      accessor: 'module',
      sortable: true,
      width: '12%',
      render: (value, item) => (
        <div className={styles.moduleCell}>
          <span>{value}</span>
          {item.screen && (
            <span className={styles.moduleSubtext}>{item.screen}</span>
          )}
        </div>
      )
    },
    {
      key: 'priority',
      label: 'Prioridad',
      accessor: 'priority',
      sortable: true,
      align: 'center',
      width: '10%',
      render: (value) => getPriorityBadge(value)
    },
    {
      key: 'status',
      label: 'Estado',
      accessor: 'status',
      sortable: true,
      align: 'center',
      width: '12%',
      render: (value) => getStatusBadge(value)
    },
    {
      key: 'createdAt',
      label: 'Fecha',
      accessor: 'createdAt',
      sortable: true,
      width: '12%',
      render: (value) => (
        <span className={styles.date}>{formatDate(value)}</span>
      )
    },
    {
      key: 'responses',
      label: 'Respuestas',
      accessor: '_count',
      sortable: false,
      align: 'center',
      width: '8%',
      render: (value) => (
        <span className={styles.responsesCount}>
          {value?.responses || 0}
        </span>
      )
    }
  ];

  const tableFilters = [
    {
      key: 'status',
      label: 'Estado',
      type: 'select',
      options: [
        { value: '', label: 'Todos' },
        { value: 'OPEN', label: 'Abierto' },
        { value: 'IN_PROGRESS', label: 'En Progreso' },
        { value: 'RESOLVED', label: 'Resuelto' },
        { value: 'CLOSED', label: 'Cerrado' }
      ],
      filterFunction: (item, value) => {
        if (!value) return true;
        return item.status === value;
      }
    },
    {
      key: 'priority',
      label: 'Prioridad',
      type: 'select',
      options: [
        { value: '', label: 'Todas' },
        { value: 'LOW', label: 'Baja' },
        { value: 'MEDIUM', label: 'Media' },
        { value: 'HIGH', label: 'Alta' },
        { value: 'URGENT', label: 'Urgente' }
      ],
      filterFunction: (item, value) => {
        if (!value) return true;
        return item.priority === value;
      }
    },
    {
      key: 'tenantId',
      label: 'Tenant',
      type: 'select',
      options: [
        { value: '', label: 'Todos' },
        ...tenants.map(t => ({ value: t.id, label: t.name }))
      ],
      filterFunction: (item, value) => {
        if (!value) return true;
        return item.tenantId === value;
      }
    }
  ];

  const renderActions = (item) => {
    return (
      <div className={styles.rowActions}>
        <button
          onClick={() => {
            setSelectedTicket(item);
            setShowTicketDetails(true);
          }}
          className={`${styles.actionButton} ${styles.viewButton}`}
          title="Ver Detalles"
        >
          <Eye size={16} />
        </button>
      </div>
    );
  };

  const handleDetailsBack = () => {
    setShowTicketDetails(false);
    setSelectedTicket(null);
    loadTickets(); // Recargar para actualizar estados
  };

  if (showTicketDetails && selectedTicket) {
    return (
      <SupportTicketDetails
        ticketId={selectedTicket.id}
        onBack={handleDetailsBack}
      />
    );
  }

  return (
    <div className={styles.container}>
      {error && (
        <div className={styles.errorBanner}>
          Error al cargar tickets: {error}
        </div>
      )}

      <DataTable
        data={filteredTickets}
        columns={columns}
        title="Tickets de Soporte"
        subtitle="Gestiona todos los tickets de soporte del sistema"
        filters={tableFilters}
        renderActions={renderActions}
        enableSearch={true}
        searchPlaceholder="Buscar tickets por asunto, tenant o usuario..."
        emptyMessage="No hay tickets de soporte registrados"
        loading={loading}
        infiniteScroll={true}
        itemKey="id"
        enableSelection={false}
      />
    </div>
  );
};

export default SupportTicketsList;
