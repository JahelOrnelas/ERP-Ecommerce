'use client';

import React, { useState, useEffect } from 'react';
import { 
  ArrowLeft, 
  Receipt,
  DollarSign,
  TrendingUp,
  Calendar, 
  Clock, 
  AlertCircle,
  User,
  CreditCard,
  Building2,
  FileText,
  ArrowUpCircle,
  ArrowDownCircle,
  MinusCircle,
  CheckCircle,
  XCircle
} from 'lucide-react';
import Avatar from '../../UI/Avatar/Avatar';
import styles from './CashboxClosureDetails.module.css';

interface CashboxClosureDetailsProps {
  sessionId: string;
  onBack: () => void;
}

interface Movement {
  id: string;
  type: 'INGRESO' | 'RETIRO' | 'GASTO' | 'VENTA_EFECTIVO';
  amount: number;
  concept: string;
  note: string | null;
  createdAt: string;
  user: {
    id: string;
    displayName: string;
    email: string;
  } | null;
}

interface Session {
  id: string;
  status: 'OPEN' | 'CLOSED';
  openedAt: string;
  closedAt: string | null;
  openingAmount: number;
  closingAmount: number | null;
  expectedAmount: number | null;
  difference: number | null;
  observations: string | null;
  openingDenominations: any;
  closingDenominations: any;
  user: {
    id: string;
    displayName: string;
    email: string;
  };
  cashbox: {
    id: string;
    name: string;
    branch: {
      id: string;
      name: string;
      code: string;
    };
  };
  movements: Movement[];
  totals: Record<string, number>;
}

const CashboxClosureDetails: React.FC<CashboxClosureDetailsProps> = ({ sessionId, onBack }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchSessionDetails = async () => {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch(`/api/cashboxes/sessions/${sessionId}`);

        if (!response.ok) {
          throw new Error('Error al obtener detalles del corte');
        }

        const data = await response.json();
        setSession(data.session);
      } catch (err: any) {
        setError(err.message || 'Error al cargar detalles del corte');
      } finally {
        setLoading(false);
      }
    };

    if (sessionId) {
      fetchSessionDetails();
    }
  }, [sessionId]);

  // Función para formatear fecha
  const formatDate = (date: string | null) => {
    if (!date) return '-';
    return new Date(date).toLocaleDateString('es-MX', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Función para formatear moneda
  const formatCurrency = (amount: number | null | undefined) => {
    if (amount === null || amount === undefined) return '-';
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN'
    }).format(amount);
  };

  // Función para obtener etiqueta de tipo de movimiento
  const getMovementTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      'INGRESO': 'Ingreso',
      'RETIRO': 'Retiro',
      'GASTO': 'Gasto',
      'VENTA_EFECTIVO': 'Venta en Efectivo'
    };
    return labels[type] || type;
  };

  // Función para obtener icono de tipo de movimiento
  const getMovementTypeIcon = (type: string) => {
    switch (type) {
      case 'INGRESO':
      case 'VENTA_EFECTIVO':
        return <ArrowUpCircle size={16} className={styles.movementIconIncome} />;
      case 'RETIRO':
      case 'GASTO':
        return <ArrowDownCircle size={16} className={styles.movementIconExpense} />;
      default:
        return <MinusCircle size={16} />;
    }
  };

  if (loading) {
    return (
      <div className={styles.container}>
        <div className={styles.loading}>
          <div className={styles.spinner}></div>
          <p>Cargando detalles del corte...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.container}>
        <div className={styles.errorState}>
          <AlertCircle size={48} />
          <h2>Error al cargar corte</h2>
          <p>{error}</p>
          <button onClick={onBack} className={styles.backButton}>
            <ArrowLeft size={16} />
            Volver al Historial
          </button>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className={styles.container}>
        <div className={styles.errorState}>
          <AlertCircle size={48} />
          <h2>Corte no encontrado</h2>
          <p>No se pudo encontrar el corte solicitado.</p>
          <button onClick={onBack} className={styles.backButton}>
            <ArrowLeft size={16} />
            Volver al Historial
          </button>
        </div>
      </div>
    );
  }

  const isPositive = (session.difference || 0) >= 0;

  return (
    <div className={styles.container}>
      {/* Header */}
      <div className={styles.header}>
        <button onClick={onBack} className={styles.backButton}>
          <ArrowLeft size={16} />
          Volver al Historial
        </button>
        <div className={styles.headerInfo}>
          <h1 className={styles.title}>Detalles del Corte de Caja</h1>
          <div className={`${styles.statusBadge} ${session.status === 'CLOSED' ? styles.closed : styles.open}`}>
            {session.status === 'CLOSED' ? <CheckCircle size={16} /> : <XCircle size={16} />}
            {session.status === 'CLOSED' ? 'Cerrado' : 'Abierto'}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className={styles.content}>
        {/* Left Column */}
        <div className={styles.leftColumn}>
          {/* Session Information Card */}
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <h3 className={styles.cardTitle}>
                <Receipt size={20} />
                Información del Corte
              </h3>
            </div>
            <div className={styles.cardContent}>
              <div className={styles.infoGrid}>
                <div className={styles.infoItem}>
                  <div className={styles.infoLabel}>
                    <User size={14} />
                    Usuario
                  </div>
                  <div className={styles.infoValue}>
                    <Avatar
                      name={session.user.displayName}
                      size="sm"
                      variant="circle"
                    />
                    <div className={styles.userInfo}>
                      <span>{session.user.displayName}</span>
                      {session.user.email && (
                        <span className={styles.userEmail}>{session.user.email}</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className={styles.infoItem}>
                  <div className={styles.infoLabel}>
                    <CreditCard size={14} />
                    Caja
                  </div>
                  <div className={styles.infoValue}>
                    {session.cashbox.name}
                  </div>
                </div>

                <div className={styles.infoItem}>
                  <div className={styles.infoLabel}>
                    <Building2 size={14} />
                    Sucursal
                  </div>
                  <div className={styles.infoValue}>
                    {session.cashbox.branch.name}
                    <span className={styles.branchCode}>({session.cashbox.branch.code})</span>
                  </div>
                </div>

                <div className={styles.infoItem}>
                  <div className={styles.infoLabel}>
                    <Clock size={14} />
                    Fecha de Apertura
                  </div>
                  <div className={styles.infoValue}>
                    {formatDate(session.openedAt)}
                  </div>
                </div>

                {session.closedAt && (
                  <div className={styles.infoItem}>
                    <div className={styles.infoLabel}>
                      <Clock size={14} />
                      Fecha de Cierre
                    </div>
                    <div className={styles.infoValue}>
                      {formatDate(session.closedAt)}
                    </div>
                  </div>
                )}

                <div className={styles.infoItem}>
                  <div className={styles.infoLabel}>
                    <DollarSign size={14} />
                    Monto Inicial
                  </div>
                  <div className={styles.infoValue}>
                    {formatCurrency(session.openingAmount)}
                  </div>
                </div>

                {session.closingAmount !== null && (
                  <>
                    <div className={styles.infoItem}>
                      <div className={styles.infoLabel}>
                        <DollarSign size={14} />
                        Monto Final
                      </div>
                      <div className={styles.infoValue}>
                        {formatCurrency(session.closingAmount)}
                      </div>
                    </div>

                    {session.expectedAmount !== null && (
                      <div className={styles.infoItem}>
                        <div className={styles.infoLabel}>
                          <TrendingUp size={14} />
                          Monto Esperado
                        </div>
                        <div className={styles.infoValue}>
                          {formatCurrency(session.expectedAmount)}
                        </div>
                      </div>
                    )}

                    {session.difference !== null && (
                      <div className={styles.infoItem}>
                        <div className={styles.infoLabel}>
                          <TrendingUp size={14} />
                          Diferencia
                        </div>
                        <div className={`${styles.infoValue} ${isPositive ? styles.positive : styles.negative}`}>
                          {isPositive ? '+' : ''}{formatCurrency(session.difference)}
                        </div>
                      </div>
                    )}
                  </>
                )}

                {session.observations && (
                  <div className={styles.infoItem}>
                    <div className={styles.infoLabel}>
                      <FileText size={14} />
                      Observaciones
                    </div>
                    <div className={styles.infoValue}>
                      {session.observations}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Movements Card */}
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <h3 className={styles.cardTitle}>
                <FileText size={20} />
                Movimientos de Caja ({session.movements.length})
              </h3>
            </div>
            <div className={styles.cardContent}>
              {session.movements.length > 0 ? (
                <div className={styles.movementsTable}>
                  <div className={styles.movementsHeader}>
                    <div className={styles.movementColumn}>Fecha</div>
                    <div className={styles.movementColumn}>Tipo</div>
                    <div className={styles.movementColumn}>Concepto</div>
                    <div className={styles.movementColumn}>Monto</div>
                    <div className={styles.movementColumn}>Usuario</div>
                  </div>
                  {session.movements.map((movement) => (
                    <div key={movement.id} className={styles.movementRow}>
                      <div className={styles.movementDate}>
                        {formatDate(movement.createdAt)}
                      </div>
                      <div className={styles.movementType}>
                        {getMovementTypeIcon(movement.type)}
                        <span>{getMovementTypeLabel(movement.type)}</span>
                      </div>
                      <div className={styles.movementConcept}>
                        {movement.concept}
                        {movement.note && (
                          <span className={styles.movementNote} title={movement.note}>
                            {movement.note.length > 30 ? `${movement.note.substring(0, 30)}...` : movement.note}
                          </span>
                        )}
                      </div>
                      <div className={`${styles.movementAmount} ${
                        movement.type === 'INGRESO' || movement.type === 'VENTA_EFECTIVO' 
                          ? styles.income 
                          : styles.expense
                      }`}>
                        {movement.type === 'INGRESO' || movement.type === 'VENTA_EFECTIVO' ? '+' : '-'}
                        {formatCurrency(movement.amount)}
                      </div>
                      <div className={styles.movementUser}>
                        {movement.user ? (
                          <>
                            <Avatar
                              name={movement.user.displayName}
                              size="xs"
                              variant="circle"
                            />
                            <span>{movement.user.displayName}</span>
                          </>
                        ) : (
                          <span className={styles.noUser}>-</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className={styles.emptyState}>No hay movimientos registrados</div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className={styles.rightColumn}>
          {/* Summary Card */}
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <h3 className={styles.cardTitle}>
                <TrendingUp size={20} />
                Resumen de Movimientos
              </h3>
            </div>
            <div className={styles.cardContent}>
              <div className={styles.summaryGrid}>
                <div className={styles.summaryItem}>
                  <div className={styles.summaryLabel}>Total Ingresos</div>
                  <div className={`${styles.summaryValue} ${styles.income}`}>
                    +{formatCurrency((session.totals['INGRESO'] || 0) + (session.totals['VENTA_EFECTIVO'] || 0))}
                  </div>
                </div>
                <div className={styles.summaryItem}>
                  <div className={styles.summaryLabel}>Total Retiros</div>
                  <div className={`${styles.summaryValue} ${styles.expense}`}>
                    -{formatCurrency(session.totals['RETIRO'] || 0)}
                  </div>
                </div>
                <div className={styles.summaryItem}>
                  <div className={styles.summaryLabel}>Total Gastos</div>
                  <div className={`${styles.summaryValue} ${styles.expense}`}>
                    -{formatCurrency(session.totals['GASTO'] || 0)}
                  </div>
                </div>
                <div className={styles.summaryItem}>
                  <div className={styles.summaryLabel}>Total Movimientos</div>
                  <div className={styles.summaryValue}>
                    {session.movements.length}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Denominations Card */}
          {session.closingDenominations && (
            <div className={styles.card}>
              <div className={styles.cardHeader}>
                <h3 className={styles.cardTitle}>
                  <DollarSign size={20} />
                  Denominaciones de Cierre
                </h3>
              </div>
              <div className={styles.cardContent}>
                <div className={styles.denominationsGrid}>
                  {Array.isArray(session.closingDenominations) && session.closingDenominations.map((denom: any, index: number) => (
                    <div key={index} className={styles.denominationItem}>
                      <div className={styles.denominationLabel}>
                        {denom.denomination}
                      </div>
                      <div className={styles.denominationValue}>
                        {denom.quantity} × {formatCurrency(denom.denomination)}
                      </div>
                      <div className={styles.denominationTotal}>
                        = {formatCurrency(denom.denomination * denom.quantity)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CashboxClosureDetails;

