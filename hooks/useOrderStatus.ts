'use client';

import { useState, useCallback } from 'react';
import { Order } from '@/types/order';
import { useGlobalToast } from '@/contexts/ToastContext';

interface UseOrderStatusReturn {
  changeStatus: (orderId: string, newStatus: Order['status'], oldStatus?: Order['status']) => Promise<{ success: boolean; order?: Order; error?: string }>;
  loading: boolean;
  error: string | null;
}

const ORDER_STATUS_FLOW = ['PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'DELIVERED'] as const;

/**
 * Hook para manejar cambios de estado de pedidos con validaciones
 */
export function useOrderStatus(): UseOrderStatusReturn {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { showError, showSuccess } = useGlobalToast();

  const changeStatus = useCallback(async (
    orderId: string,
    newStatus: Order['status'],
    oldStatus?: Order['status']
  ): Promise<{ success: boolean; order?: Order; error?: string }> => {
    try {
      setLoading(true);
      setError(null);

      // Validaciones
      if (!orderId) {
        const errorMsg = 'ID de pedido requerido';
        setError(errorMsg);
        return { success: false, error: errorMsg };
      }

      if (!newStatus) {
        const errorMsg = 'Nuevo estado requerido';
        setError(errorMsg);
        return { success: false, error: errorMsg };
      }

      // Validar que el estado es válido
      const validStatuses = ['PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'DELIVERED', 'CANCELLED'];
      if (!validStatuses.includes(newStatus)) {
        const errorMsg = 'Estado inválido';
        setError(errorMsg);
        return { success: false, error: errorMsg };
      }

      // Si hay un estado anterior, validar transición
      if (oldStatus) {
        // No permitir cambiar si ya está entregado (a menos que sea cancelación)
        if (oldStatus === 'DELIVERED' && newStatus !== 'CANCELLED') {
          const errorMsg = 'No se puede cambiar el estado de un pedido ya entregado';
          setError(errorMsg);
          showError('Error', errorMsg);
          return { success: false, error: errorMsg };
        }

        // No permitir cambiar si ya está cancelado
        if (oldStatus === 'CANCELLED') {
          const errorMsg = 'No se puede cambiar el estado de un pedido cancelado';
          setError(errorMsg);
          showError('Error', errorMsg);
          return { success: false, error: errorMsg };
        }
      }

      // Realizar la actualización
      const response = await fetch(`/api/orders/${orderId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: newStatus }),
      });

      const result = await response.json();

      if (result.success) {
        showSuccess('Estado actualizado', `El pedido ha sido actualizado a "${getStatusLabel(newStatus)}"`);
        return { success: true, order: result.order };
      } else {
        const errorMsg = result.error || 'Error al actualizar estado del pedido';
        setError(errorMsg);
        showError('Error', errorMsg);
        return { success: false, error: errorMsg };
      }
    } catch (err) {
      const errorMsg = 'Error al actualizar estado del pedido';
      setError(errorMsg);
      console.error('Error changing order status:', err);
      showError('Error', errorMsg);
      return { success: false, error: errorMsg };
    } finally {
      setLoading(false);
    }
  }, [showError, showSuccess]);

  return {
    changeStatus,
    loading,
    error,
  };
}

/**
 * Función auxiliar para obtener etiqueta de estado
 */
function getStatusLabel(status: Order['status']): string {
  const statusLabels = {
    'PENDING': 'Pendiente',
    'CONFIRMED': 'Confirmado',
    'PREPARING': 'Preparando',
    'READY': 'Listo',
    'DELIVERED': 'Entregado',
    'CANCELLED': 'Cancelado',
  };
  return statusLabels[status] || status;
}

