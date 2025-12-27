import { useCallback } from 'react';
import { usePermissions } from '../../../../hooks/usePermissions';

const useTicketsConceptValidation = ({ operationType = 'sale' }) => {
  // Permisos del POS
  const { hasPermission } = usePermissions();
  const canSellWithoutStock = hasPermission('POS_SELL_WITHOUT_STOCK');
  const canPurchase = false; // Modo compra eliminado
  const canEditPrice = hasPermission('POS_EDIT_PRICE'); // Permiso específico para editar precios
  const canSelectPrice = true; // Por ahora permitir seleccionar precios
  // Deshabilitar la validación de conceptos libres temporalmente
  const canSellFreeConcepts = true;

  // Función helper para validar si se puede añadir un producto
  const canAddProduct = useCallback((product, showAlert = true) => {
    // Si es modo compra, verificar permiso de compra
    if (operationType === 'purchase') {
      if (!canPurchase) {
        if (showAlert && window.uiAlert?.warning) {
          window.uiAlert.warning('Sin permisos', 'No tienes permiso para realizar compras.');
        }
        return false;
      }
      // En modo compra, siempre permitir añadir productos (sin validar stock)
      return true;
    }

    // Si es modo venta, validar existencia según permisos
    if (operationType === 'sale') {
      const availableStock = product.stock || 0;
      const stockTotal = product.stockTotal || 0;
      const stockApartados = product.stockApartados || 0;

      if (availableStock === 0 && !canSellWithoutStock) {
        if (showAlert && window.uiAlert?.warning) {
          if (stockTotal > 0 && stockApartados > 0) {
            window.uiAlert.warning(
              'Producto apartado',
              `${product.name} tiene ${stockApartados} unidades apartadas de ${stockTotal} total. Stock disponible: ${availableStock}`
            );
          } else {
            window.uiAlert.warning('Sin existencia', 'Este producto no tiene stock disponible.');
          }
        }
        return false;
      }
      return true;
    }

    return true;
  }, [operationType, canPurchase, canSellWithoutStock]);

  // Función para validar cantidad contra stock disponible
  const validateQuantityAgainstStock = useCallback((product, requestedQuantity, availableStock) => {
    if (operationType === 'purchase' || canSellWithoutStock) {
      return { isValid: true, adjustedQuantity: requestedQuantity };
    }

    if (requestedQuantity > availableStock) {
      return {
        isValid: false,
        adjustedQuantity: Math.max(0, availableStock),
        message: `Cantidad excedida. Disponible: ${availableStock}`,
        stockInfo: {
          total: product.stockTotal || 0,
          apartados: product.stockApartados || 0,
          disponible: availableStock
        }
      };
    }

    return { isValid: true, adjustedQuantity: requestedQuantity };
  }, [operationType, canSellWithoutStock]);

  // Función para mostrar alertas de stock
  const showStockAlert = useCallback((type, product, quantity, stockInfo) => {
    if (!window.uiAlert?.warning) return;

    const { total, apartados, disponible } = stockInfo;

    switch (type) {
      case 'quantity_exceeded':
        if (total > 0 && apartados > 0) {
          window.uiAlert.warning(
            'Cantidad excedida',
            `No se puede vender ${quantity} unidades de ${product.name}. Disponible restante: ${disponible} (${total} total - ${apartados} apartados)`
          );
        } else {
          window.uiAlert.warning(
            'Cantidad excedida',
            `No se puede vender ${quantity} unidades de ${product.name}. Disponible restante: ${disponible}`
          );
        }
        break;

      case 'quantity_adjusted':
        if (total > 0 && apartados > 0) {
          window.uiAlert.warning(
            'Cantidad ajustada',
            `La cantidad se ajustó a ${quantity} unidades de ${product.name}. Stock disponible: ${disponible} (${total} total - ${apartados} apartados)`
          );
        } else {
          window.uiAlert.warning(
            'Cantidad ajustada',
            `La cantidad se ajustó a ${quantity} unidades de ${product.name}. Stock disponible: ${disponible}`
          );
        }
        break;

      case 'no_stock':
        if (total > 0 && apartados > 0) {
          window.uiAlert.warning(
            'Producto apartado',
            `${product.name} tiene ${apartados} unidades apartadas de ${total} total. Stock disponible: ${disponible}`
          );
        } else {
          window.uiAlert.warning('Sin existencia', 'Este producto no tiene stock disponible.');
        }
        break;

      default:
        break;
    }
  }, []);

  // Función para obtener información de stock de un producto
  const getStockInfo = useCallback((product) => {
    return {
      available: product.stock || 0,
      total: product.stockTotal || 0,
      apartados: product.stockApartados || 0
    };
  }, []);

  // Función para validar si una fila es un concepto libre (no tiene productId)
  const isFreeConcept = useCallback((row) => {
    return !row.productId && (row.codigo || row.descripcion);
  }, []);

  // Función para validar si se puede crear un concepto libre
  const canCreateFreeConcept = useCallback((showAlert = true) => {
    return true;
  }, []);

  // Función para validar todas las filas y detectar conceptos libres no autorizados
  const validateRowsForFreeConcepts = useCallback((rows) => {
    // Validación deshabilitada temporalmente
    return { isValid: true, freeConcepts: [] };
  }, []);

  // Función para mostrar alerta de conceptos libres no autorizados
  const showFreeConceptsAlert = useCallback((validationResult) => {
    // Alerta deshabilitada temporalmente
  }, []);

  return {
    // Permisos
    canSellWithoutStock,
    canPurchase,
    canEditPrice,
    canSelectPrice,
    canSellFreeConcepts,

    // Funciones de validación
    canAddProduct,
    validateQuantityAgainstStock,
    showStockAlert,
    getStockInfo,

    // Funciones de validación de conceptos libres
    isFreeConcept,
    canCreateFreeConcept,
    validateRowsForFreeConcepts,
    showFreeConceptsAlert
  };
};

export default useTicketsConceptValidation;
