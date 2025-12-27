import { useState, useCallback } from 'react';
// import { POINTS_CONFIG, calculatePointsValue, calculatePointsNeeded, isValidPointsRedemption } from '../../../config/pointsConfig'; // Temporalmente comentado

// Mock de configuración y funciones de puntos
const POINTS_CONFIG = {
  pointsPerPeso: 1,
  pesoPerPoint: 0.01,
  minRedemption: 100,
  maxRedemptionPercent: 50,
  REDEMPTION_MULTIPLES: [100, 250, 500, 1000, 2000, 5000] // Agregado para evitar error
};

const calculatePointsValue = (points) => {
  return points || 0;
};

const calculatePointsNeeded = (amount) => {
  return Math.ceil(amount / POINTS_CONFIG.pesoPerPoint);
};

const isValidPointsRedemption = (points, total) => {
  const maxPoints = Math.floor(total * POINTS_CONFIG.maxRedemptionPercent / 100 * (1 / POINTS_CONFIG.pesoPerPoint));
  return points >= POINTS_CONFIG.minRedemption && points <= maxPoints;
};
// import { usePuntajes } from '../../../hooks/usePuntajes'; // Temporalmente comentado

export const usePointsRedemption = () => {
  // Mock de usePuntajes
  const otorgarPuntos = useCallback(async (data) => {
    // Simular otorgamiento de puntos
    return { success: true };
  }, []);

  const [isRedeeming, setIsRedeeming] = useState(false);

  // Calcular opciones de canje disponibles
  const calculateRedemptionOptions = useCallback((availablePoints, totalAmount) => {
    const options = [];

    // Opción 1: Pagar todo con puntos (si alcanza)
    const maxPointsCanRedeem = Math.floor(availablePoints / POINTS_CONFIG.POINTS_TO_PESO_RATIO) * POINTS_CONFIG.POINTS_TO_PESO_RATIO;
    const maxAmountWithPoints = calculatePointsValue(maxPointsCanRedeem);

    if (maxAmountWithPoints >= totalAmount) {
      options.push({
        id: 'full_points',
        label: 'Pagar todo con puntos',
        pointsToRedeem: calculatePointsNeeded(totalAmount),
        amountToPay: 0,
        remainingAmount: 0,
        type: 'full_points'
      });
    }

    // Opción 2: Canjear máximo de puntos disponibles
    if (maxPointsCanRedeem > 0 && maxAmountWithPoints < totalAmount) {
      options.push({
        id: 'max_points',
        label: `Canjear máximo (${maxPointsCanRedeem} puntos)`,
        pointsToRedeem: maxPointsCanRedeem,
        amountToPay: totalAmount - maxAmountWithPoints,
        remainingAmount: totalAmount - maxAmountWithPoints,
        type: 'partial_points'
      });
    }

    // Opción 3: Opciones predefinidas de canje
    POINTS_CONFIG.REDEMPTION_MULTIPLES.forEach(multiple => {
      if (multiple <= availablePoints && multiple <= calculatePointsNeeded(totalAmount)) {
        const amountWithPoints = calculatePointsValue(multiple);
        const remainingAmount = totalAmount - amountWithPoints;

        if (remainingAmount > 0) {
          options.push({
            id: `points_${multiple}`,
            label: `Canjear ${multiple} puntos ($${amountWithPoints.toFixed(2)})`,
            pointsToRedeem: multiple,
            amountToPay: remainingAmount,
            remainingAmount: remainingAmount,
            type: 'partial_points'
          });
        }
      }
    });

    return options;
  }, []);

  // Procesar canje de puntos
  const processPointsRedemption = useCallback(async (customerId, pointsToRedeem, redemptionType = 'sistema') => {
    setIsRedeeming(true);

    try {
      // Reducir puntos del cliente (usar valor negativo)
      const result = await otorgarPuntos(customerId, -pointsToRedeem, redemptionType);

      return {
        success: result.success,
        pointsRedeemed: pointsToRedeem,
        pointsValue: calculatePointsValue(pointsToRedeem),
        error: result.error
      };
    } catch (error) {
      return {
        success: false,
        pointsRedeemed: 0,
        pointsValue: 0,
        error: error.message
      };
    } finally {
      setIsRedeeming(false);
    }
  }, [otorgarPuntos]);

  // Validar si el cliente puede canjear puntos
  const canRedeemPoints = useCallback((customer, totalAmount) => {
    if (!customer?.id || !customer?.billetera?.puntos) {
      return false;
    }

    const availablePoints = customer.billetera.puntos;
    const minPointsNeeded = calculatePointsNeeded(totalAmount);

    return availablePoints >= POINTS_CONFIG.minRedemption;
  }, []);

  // Obtener información de puntos del cliente
  const getCustomerPointsInfo = useCallback((customer) => {
    if (!customer?.billetera) {
      return {
        availablePoints: 0,
        pointsValue: 0,
        canRedeem: false
      };
    }

    const availablePoints = customer.billetera.puntos || 0;
    const pointsValue = calculatePointsValue(availablePoints);

    return {
      availablePoints,
      pointsValue,
      canRedeem: availablePoints >= POINTS_CONFIG.MIN_POINTS_TO_REDEEM
    };
  }, []);

  return {
    // Estados
    isRedeeming,

    // Funciones
    calculateRedemptionOptions,
    processPointsRedemption,
    canRedeemPoints,
    getCustomerPointsInfo,

    // Utilidades
    calculatePointsValue,
    calculatePointsNeeded,
    isValidPointsRedemption,

    // Configuración
    POINTS_CONFIG
  };
};
