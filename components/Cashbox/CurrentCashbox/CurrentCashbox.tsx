'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  CreditCard,
  AlertCircle,
  Wallet,
  TrendingUp,
  TrendingDown,
  Minus,
  Receipt,
  AlertTriangle
} from 'lucide-react';
import { useSSECashbox } from '../../../hooks/useSSECashbox';
import { usePermissions } from '../../../hooks/usePermissions';
import Button from '../../UI/Button/Button';
import Card from '../../UI/Card/Card';
import CashSummaryCards from './CashSummaryCards';
import DataTable from '../../Tabla/DataTable';
import OpenCashboxModal from './OpenCashboxModal';
import CloseCashboxModal from './CloseCashboxModal';
import CashMovementModal from './CashMovementModal';
import styles from './CurrentCashbox.module.css';

type MovementType = 'INGRESO' | 'RETIRO' | 'GASTO';

const CurrentCashbox: React.FC = () => {
  const {
    getCurrentCashbox,
    openCashSession,
    closeCashSession,
    addMovement,
    getSessionDetails,
    currentCashbox: cashboxData,
    loading: hookLoading,
    error: hookError,
    isConnected: isSSEConnected,
  } = useSSECashbox();

  // Verificar permisos
  const { hasPermission } = usePermissions();
  const canOpenCashbox = hasPermission('CASHBOX_OPEN');
  const canCloseCashbox = hasPermission('CASHBOX_CLOSE');
  const canRegisterMovements = hasPermission('CASHBOX_MOVEMENTS');

  // Estados principales
  const [sessionDetails, setSessionDetails] = useState<any>(null);
  const [loadingData, setLoadingData] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Estados de modales
  const [openModal, setOpenModal] = useState(false);
  const [closeModal, setCloseModal] = useState(false);
  const [movementModal, setMovementModal] = useState<{
    open: boolean;
    type: MovementType | null;
  }>({ open: false, type: null });

  // Cargar detalles de la sesión activa (ya no necesitamos polling)
  useEffect(() => {
    const loadSessionDetails = async () => {
      if (cashboxData?.activeSession) {
        try {
          const details = await getSessionDetails(cashboxData.activeSession.id);
          setSessionDetails(details);
        } catch (err: any) {
          console.error('Error al cargar detalles de sesión:', err);
        }
      } else {
        setSessionDetails(null);
      }
    };

    loadSessionDetails();
  }, [cashboxData?.activeSession, getSessionDetails]);

  // Handlers para modales
  const handleOpenCashbox = async (data: {
    openingAmount?: number;
    denominations?: any[];
    observations?: string;
  }) => {
    try {
      if (!cashboxData?.cashbox?.id) return;

      const session = await openCashSession(cashboxData.cashbox.id, data);
      if (session) {
        setOpenModal(false);
        // Los datos se actualizarán automáticamente vía SSE
      }
    } catch (err: any) {
      console.error('Error al abrir caja:', err);
      
      // Si hay una sesión existente, actualizar el estado y mostrar mensaje
      if (err.existingSession) {
        // Recargar la caja actual para mostrar la sesión existente
        await getCurrentCashbox();
        setOpenModal(false);
        setError('Ya tienes una sesión abierta en esta caja. La sesión existente se ha cargado.');
        // Limpiar el error después de 5 segundos
        setTimeout(() => setError(null), 5000);
      } else {
        setError(err.message || 'Error al abrir caja');
      }
    }
  };

  const handleCloseCashbox = async (data: {
    closingAmount?: number;
    denominations?: any[];
    observations?: string;
  }) => {
    try {
      if (!cashboxData?.activeSession?.id) return;

      const closedSession = await closeCashSession(
        cashboxData.activeSession.id,
        data
      );
      if (closedSession) {
        setCloseModal(false);
        // Los datos se actualizarán automáticamente vía SSE
      }
    } catch (err: any) {
      console.error('Error al cerrar caja:', err);
      setError(err.message || 'Error al cerrar caja');
    }
  };

  const handleAddMovement = async (data: {
    type: MovementType;
    amount: number;
    concept: string;
    note?: string;
  }) => {
    try {
      if (!cashboxData?.activeSession?.id) return;

      const movement = await addMovement(cashboxData.activeSession.id, data);
      if (movement) {
        setMovementModal({ open: false, type: null });
        // Los datos se actualizarán automáticamente vía SSE
      }
    } catch (err: any) {
      console.error('Error al registrar movimiento:', err);
      setError(err.message || 'Error al registrar movimiento');
    }
  };

  // Actualizar estado de carga y errores
  useEffect(() => {
    setLoadingData(hookLoading);
  }, [hookLoading]);

  useEffect(() => {
    if (hookError) {
      setError(hookError);
    }
  }, [hookError]);

  // Calcular totales
  const calculateTotals = () => {
    if (!sessionDetails?.movements) {
      return {
        openingAmount: sessionDetails?.openingAmount || 0,
        salesCash: 0,
        salesCard: 0,
        incomes: 0,
        withdrawals: 0,
        expenses: 0,
        currentBalance: sessionDetails?.openingAmount || 0,
        expectedAmount: sessionDetails?.openingAmount || 0
      };
    }

    const totals = sessionDetails.movements.reduce(
      (acc: any, mov: any) => {
        const amount = Number(mov.amount);
        switch (mov.type) {
          case 'VENTA_EFECTIVO':
            acc.salesCash += amount;
            break;
          case 'VENTA_TARJETA':
            acc.salesCard += amount;
            break;
          case 'INGRESO':
            acc.incomes += amount;
            break;
          case 'RETIRO':
            acc.withdrawals += amount;
            break;
          case 'GASTO':
            acc.expenses += amount;
            break;
        }
        return acc;
      },
      {
        salesCash: 0,
        salesCard: 0,
        incomes: 0,
        withdrawals: 0,
        expenses: 0
      }
    );

    const openingAmount = Number(sessionDetails.openingAmount) || 0;
    const currentBalance =
      openingAmount +
      totals.salesCash +
      totals.incomes -
      totals.withdrawals -
      totals.expenses;

    const expectedAmount = currentBalance;

    return {
      openingAmount,
      ...totals,
      currentBalance,
      expectedAmount
    };
  };

  // Configurar columnas para la tabla de movimientos
  const movementsColumns = useMemo(() => [
    {
      key: 'createdAt',
      label: 'Fecha y Hora',
      accessor: (item: any) => {
        const date = new Date(item.createdAt);
        return new Intl.DateTimeFormat('es-MX', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          hour12: true
        }).format(date);
      },
      sortable: true
    },
    {
      key: 'type',
      label: 'Tipo',
      accessor: (item: any) => {
        const typeMap: Record<string, { label: string; variant: string }> = {
          APERTURA: { label: 'Apertura', variant: 'default' },
          VENTA_EFECTIVO: { label: 'Venta Efectivo', variant: 'success' },
          VENTA_TARJETA: { label: 'Venta Tarjeta', variant: 'info' },
          INGRESO: { label: 'Ingreso', variant: 'success' },
          RETIRO: { label: 'Retiro', variant: 'warning' },
          GASTO: { label: 'Gasto', variant: 'danger' }
        };
        const config = typeMap[item.type] || { label: item.type, variant: 'default' };
        return <span className={styles[`badge-${config.variant}`]}>{config.label}</span>;
      }
    },
    {
      key: 'concept',
      label: 'Concepto',
      accessor: (item: any) => item.concept || '-',
      sortable: true
    },
    {
      key: 'amount',
      label: 'Monto',
      accessor: (item: any) => {
        return new Intl.NumberFormat('es-MX', {
          style: 'currency',
          currency: 'MXN'
        }).format(Number(item.amount));
      },
      sortable: true,
      align: 'right'
    },
    {
      key: 'user',
      label: 'Usuario',
      accessor: (item: any) => item.user?.displayName || '-',
      sortable: true
    },
    {
      key: 'note',
      label: 'Nota',
      accessor: (item: any) => item.note || '-'
    }
  ], []);

  // Estados de carga - solo mostrar loading en la carga inicial
  if (loadingData && !cashboxData) {
    return (
      <div className={styles.container}>
        <div className={styles.loadingState}>
          <div className={styles.loadingSpinner}></div>
          <p>Cargando información de la caja...</p>
        </div>
      </div>
    );
  }

  // Estado: Sin caja asignada
  if (!cashboxData || !cashboxData.cashbox) {
    return (
      <div className={styles.container}>
        <Card>
          <div className={styles.emptyState}>
            <AlertCircle size={64} className={styles.emptyIcon} />
            <h2 className={styles.emptyTitle}>No tienes una caja asignada</h2>
            <p className={styles.emptyDescription}>
              No tienes una caja asignada para operar. Por favor, contacta al
              administrador para que te asigne una caja.
            </p>
          </div>
        </Card>
      </div>
    );
  }

  const { cashbox, activeSession } = cashboxData;
  const totals = calculateTotals();
  const isCashboxOpen = !!activeSession;

  return (
    <div className={styles.container}>
      {/* Error Display */}
      {error && (
        <div className={styles.errorBanner}>
          <AlertTriangle size={20} />
          <span>{error}</span>
          <button onClick={() => setError(null)} className={styles.errorClose}>
            ×
          </button>
        </div>
      )}

      {/* Header */}
      <div className={styles.header}>
        <div className={styles.headerInfo}>
          <div className={styles.headerIcon}>
            <CreditCard size={32} />
          </div>
          <div>
            <h1 className={styles.headerTitle}>{cashbox.name}</h1>
            <p className={styles.headerSubtitle}>
              {cashbox.branch?.name} • {cashbox.code}
            </p>
          </div>
        </div>
        <div className={styles.headerActions}>
          {isCashboxOpen ? (
            <div className={styles.statusBadge} data-status="open">
              <span className={styles.statusDot}></span>
              Caja Abierta
            </div>
          ) : (
            <div className={styles.statusBadge} data-status="closed">
              <span className={styles.statusDot}></span>
              Caja Cerrada
            </div>
          )}
        </div>
      </div>

      {/* Estado: Caja cerrada */}
      {!isCashboxOpen && (
        <Card>
          <div className={styles.closedState}>
            <Wallet size={64} className={styles.closedIcon} />
            <h2 className={styles.closedTitle}>La caja está cerrada</h2>
            <p className={styles.closedDescription}>
              {canOpenCashbox
                ? 'Para comenzar a operar, debes abrir la caja ingresando el monto inicial de efectivo.'
                : 'No tienes permiso para abrir esta caja. Contacta al administrador.'}
            </p>
            {canOpenCashbox && (
              <Button
                onClick={() => setOpenModal(true)}
                variant="primary"
                icon={<Wallet size={20} />}
                size="large"
              >
                Abrir Caja
              </Button>
            )}
          </div>
        </Card>
      )}

      {/* Estado: Caja abierta */}
      {isCashboxOpen && (
        <>
          {/* Summary Cards */}
          <CashSummaryCards
            openingAmount={totals.openingAmount}
            salesCash={totals.salesCash}
            salesCard={totals.salesCard}
            incomes={totals.incomes}
            withdrawals={totals.withdrawals}
            expenses={totals.expenses}
            currentBalance={totals.currentBalance}
          />

          {/* Action Buttons */}
          <div className={styles.actionsBar}>
            {canCloseCashbox && (
              <Button
                onClick={() => setCloseModal(true)}
                variant="primary"
                icon={<Receipt size={18} />}
              >
                Corte de Caja
              </Button>
            )}
            {canRegisterMovements && (
              <>
                <Button
                  onClick={() => setMovementModal({ open: true, type: 'INGRESO' })}
                  variant="success"
                  icon={<TrendingUp size={18} />}
                >
                  Registrar Ingreso
                </Button>
                <Button
                  onClick={() => setMovementModal({ open: true, type: 'RETIRO' })}
                  variant="warning"
                  icon={<TrendingDown size={18} />}
                >
                  Registrar Retiro
                </Button>
                <Button
                  onClick={() => setMovementModal({ open: true, type: 'GASTO' })}
                  variant="danger"
                  icon={<Minus size={18} />}
                >
                  Registrar Gasto
                </Button>
              </>
            )}
          </div>

          {/* Movements Table */}
          <DataTable
            data={sessionDetails?.movements || []}
            columns={movementsColumns}
            title="Movimientos de la Sesión Actual"
            emptyMessage="No hay movimientos registrados en esta sesión"
            enableSearch={false}
            loading={false}
            itemKey="id"
          />
        </>
      )}

      {/* Modals */}
      <OpenCashboxModal
        open={openModal}
        cashboxName={cashbox.name}
        onConfirm={handleOpenCashbox}
        onCancel={() => setOpenModal(false)}
        loading={hookLoading}
      />

      <CloseCashboxModal
        open={closeModal}
        cashboxName={cashbox.name}
        sessionData={totals}
        onConfirm={handleCloseCashbox}
        onCancel={() => setCloseModal(false)}
        loading={hookLoading}
      />

      <CashMovementModal
        open={movementModal.open}
        type={movementModal.type}
        cashboxName={cashbox.name}
        onConfirm={handleAddMovement}
        onCancel={() => setMovementModal({ open: false, type: null })}
        loading={hookLoading}
      />
    </div>
  );
};

export default CurrentCashbox;

