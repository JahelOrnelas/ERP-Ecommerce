'use client';

import React from 'react';
import {
  Printer,
  Download,
  ExternalLink,
  Truck
} from 'lucide-react';
import Button from '../UI/Button/Button';
import { usePermissions } from '@/hooks/usePermissions';
import styles from './SaleActionsBar.module.css';

const SaleActionsBar = ({
  sale,
  onPrint,
  onExport,
  loading = false
}) => {
  const { hasPermission } = usePermissions();

  if (!sale) return null;

  const canViewOrders = hasPermission('ORDERS_VIEW');
  const hasOrder = !!sale.orderId;

  // Manejar imprimir
  const handlePrint = () => {
    if (onPrint) {
      onPrint();
    } else {
      window.print();
    }
  };

  // Manejar exportar
  const handleExport = () => {
    if (onExport) {
      onExport();
    }
  };

  // Manejar ver pedido relacionado
  const handleViewOrder = () => {
    if (!sale.orderId) return;
    
    const event = new CustomEvent('navigateToOption', {
      detail: {
        optionId: 'movements',
        screenId: 'order-details',
        props: { orderId: sale.orderId }
      }
    });
    window.dispatchEvent(event);
  };

  return (
    <div className={styles.actionsBar}>
      <div className={styles.actionsGroup}>
        {/* Acciones principales */}
        {hasOrder && canViewOrders && (
          <Button
            variant="outline"
            size="medium"
            onClick={handleViewOrder}
            icon={<Truck size={18} />}
            disabled={loading}
          >
            Ver Pedido
          </Button>
        )}
      </div>

      <div className={styles.actionsGroup}>
        {/* Acciones secundarias */}
        <Button
          variant="ghost"
          size="medium"
          onClick={handlePrint}
          icon={<Printer size={18} />}
          disabled={loading}
        >
          Imprimir
        </Button>

        <Button
          variant="ghost"
          size="medium"
          onClick={handleExport}
          icon={<Download size={18} />}
          disabled={loading}
        >
          Exportar
        </Button>
      </div>
    </div>
  );
};

export default SaleActionsBar;

