import { useCallback } from 'react';
import { usePermissions } from '../../../hooks/usePermissions';
import type { Product, TicketRow, ValidationResult, StockInfo, FreeConceptValidationResult, OperationType } from '../types';

interface UseTicketsConceptValidationProps {
  operationType?: OperationType;
}

const useTicketsConceptValidation = ({ operationType = 'sale' }: UseTicketsConceptValidationProps) => {
  // Permisos
  const { hasPermission } = usePermissions();
  const canSellWithoutStock = hasPermission('puntoventa.sell_without_stock');
  const canPurchase = hasPermission('puntoventa.purchase');
  const canEditPrice = hasPermission('puntoventa.edit_price');
  const canSelectPrice = hasPermission('puntoventa.select_price');
  // Deshabilitar la validación de conceptos libres temporalmente
  const canSellFreeConcepts = true;

  // Función helper para validar si se puede añadir un producto
  const canAddProduct = useCallback((product: Product, showAlert = true): boolean => {
    console.log('🔍 canAddProduct ENTRY', { 
      operationType, 
      operationTypeValue: typeof operationType,
      operationTypeEqualsPurchase: operationType === 'purchase',
      productName: product?.name 
    });

    // IMPORTANTE: En modo compra, siempre permitir añadir productos
    // La validación de permisos se hace a nivel del formulario de compras
    if (operationType === 'purchase') {
      console.log('✅ canAddProduct: Purchase mode - ALLOWING (returning true)');
      return true;
    }

    console.log('⚠️ canAddProduct: Not purchase mode', { 
      operationType, 
      productName: product?.name, 
      stock: product?.stock,
      canPurchase,
      canSellWithoutStock
    });

    // Si es modo venta, validar existencia según permisos
    if (operationType === 'sale') {
      const availableStock = product.stock || 0;
      const stockTotal = product.stockTotal || 0;
      const stockApartados = product.stockApartados || 0;

      console.log('canAddProduct: Sale mode', { 
        availableStock, 
        stockTotal, 
        stockApartados, 
        canSellWithoutStock 
      });

      if (availableStock === 0 && !canSellWithoutStock) {
        console.warn('canAddProduct: No stock and cannot sell without stock');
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
      console.log('canAddProduct: Sale allowed');
      return true;
    }

    console.log('canAddProduct: Default allowed');
    return true;
  }, [operationType, canPurchase, canSellWithoutStock]);

  // Función para validar cantidad contra stock disponible
  const validateQuantityAgainstStock = useCallback((product: Product, requestedQuantity: number, availableStock: number): ValidationResult => {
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
  const showStockAlert = useCallback((type: string, product: Product, quantity: number, stockInfo: StockInfo): void => {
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
  const getStockInfo = useCallback((product: Product): StockInfo => {
    return {
      available: product.stock || 0,
      total: product.stockTotal || 0,
      apartados: product.stockApartados || 0
    };
  }, []);

  // Función para validar si una fila es un concepto libre (no tiene productId)
  const isFreeConcept = useCallback((row: TicketRow): boolean => {
    return !row.productId && !!(row.codigo || row.descripcion);
  }, []);

  // Función para validar si se puede crear un concepto libre
  const canCreateFreeConcept = useCallback((showAlert = true): boolean => {
    return true;
  }, []);

  // Función para validar todas las filas y detectar conceptos libres no autorizados
  const validateRowsForFreeConcepts = useCallback((rows: TicketRow[]): FreeConceptValidationResult => {
    // Validación deshabilitada temporalmente
    return { isValid: true, freeConcepts: [] };
  }, []);

  // Función para mostrar alerta de conceptos libres no autorizados
  const showFreeConceptsAlert = useCallback((validationResult: FreeConceptValidationResult): void => {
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

