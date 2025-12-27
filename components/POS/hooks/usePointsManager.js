import { useCallback } from 'react';
// import { usePuntajes, useVendedorBilletera } from '../../../hooks/usePuntajes'; // Temporalmente comentado
// import { useUser } from '../../../contexts/UserContext'; // Temporalmente comentado
import { useMockUserPOS } from '../../../hooks/useMockPOS';
// import { calculatePointsValue } from '../../../config/pointsConfig'; // Temporalmente comentado

// Mock de la función calculatePointsValue
const calculatePointsValue = (points) => {
  // Simular cálculo de valor de puntos (1 punto = 1 peso)
  return points || 0;
};

export const usePointsManager = () => {
  const { eurekaUser: user } = useMockUserPOS();
  // Mock de hooks de puntajes
  const puntajes = [];
  const loadingPuntajes = false;
  const calcularPuntos = useCallback(async (data) => {
    // Simular cálculo de puntos
    return { success: true, points: Math.floor(data.total * 0.01) };
  }, []);
  const otorgarPuntos = useCallback(async (data) => {
    // Simular otorgamiento de puntos
    return { success: true };
  }, []);

  // Mock de billetera del vendedor
  const billeteraVendedor = { saldo: 100, puntos: 500 };
  const refetchBilleteraVendedor = useCallback(() => {
    // Simular refetch
    return Promise.resolve();
  }, []);

  // Función para calcular puntos para una venta
  const calculatePointsForSale = useCallback((operationType, total, customer, hasPointsRedemption = false) => {
    let puntosData = null;
    let mensajePuntos = '';

    // Solo calcular puntos para ventas, no compras
    if (operationType !== 'sale') {
      return { puntosData, mensajePuntos };
    }

    // Si hay canje de puntos, NO otorgar puntos (ni cliente ni vendedor)
    if (hasPointsRedemption) {
      return { puntosData, mensajePuntos };
    }

    // Puntos para el vendedor
    if (user?.id) {
      // Intentar primero con cajero
      let puntosVendedor = calcularPuntos('cajero', 'venta_completada', total);
      let tipoVendedor = 'cajero';

      // Si no hay puntos para cajero, intentar con doctor
      if (puntosVendedor === 0) {
        puntosVendedor = calcularPuntos('doctor', 'venta_completada', total);
        tipoVendedor = 'doctor';
      }

      if (puntosVendedor > 0) {
        if (!puntosData) puntosData = {};
        puntosData.vendedor = {
          id: user.id,
          tipo: tipoVendedor,
          puntosAOtorgar: puntosVendedor,
          puntosActuales: billeteraVendedor?.puntos || 0,
          billeteraId: billeteraVendedor?.id || null
        };

        const tipoTexto = tipoVendedor === 'cajero' ? 'Cajero' : 'Doctor';
        mensajePuntos += `${tipoTexto}: +${puntosVendedor} puntos. `;
      }
    }

    // Puntos para el cliente/paciente
    if (customer?.id) {
      const puntosPaciente = calcularPuntos('paciente', 'compra_realizada', total);
      if (puntosPaciente > 0) {
        const billeteraCliente = customer?.billetera || null;
        if (!puntosData) puntosData = {};
        puntosData.cliente = {
          id: customer.id,
          tipo: 'paciente',
          puntosAOtorgar: puntosPaciente,
          puntosActuales: billeteraCliente?.puntos || 0,
          billeteraId: billeteraCliente?.id || null
        };

        mensajePuntos += `Cliente: +${puntosPaciente} puntos. `;
      }
    }

    return { puntosData, mensajePuntos: mensajePuntos.trim() };
  }, [user?.id, calcularPuntos, billeteraVendedor]);

  // Función para obtener información de puntos del cliente para el ticket
  const getCustomerPointsInfo = useCallback((customer, puntosData) => {
    if (!customer?.billetera || !puntosData?.cliente) {
      return null;
    }

    return {
      puntosActuales: customer.billetera.puntos || 0,
      puntosOtorgados: puntosData.cliente.puntosAOtorgar || 0,
      puntosNuevos: (customer.billetera.puntos || 0) + (puntosData.cliente.puntosAOtorgar || 0)
    };
  }, []);

  // Función para calcular puntos de un tipo específico
  const calculateSpecificPoints = useCallback((tipo, accion, monto) => {
    return calcularPuntos(tipo, accion, monto);
  }, [calcularPuntos]);

  // Función para procesar canje de puntos
  const processPointsRedemption = useCallback(async (customerId, pointsToRedeem, redemptionType = 'sistema') => {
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
    }
  }, [otorgarPuntos]);

  return {
    // Estados
    puntajes,
    loadingPuntajes,
    billeteraVendedor,

    // Acciones
    calculatePointsForSale,
    getCustomerPointsInfo,
    calculateSpecificPoints,
    processPointsRedemption,
    refetchBilleteraVendedor,

    // Funciones originales (para compatibilidad)
    calcularPuntos
  };
};

/*
INTEGRACIÓN FUTURA CON BACKEND:
- Descomentar las importaciones de hooks reales (usePuntajes, useVendedorBilletera, useUser)
- Reemplazar los mocks con las funciones reales de cálculo y otorgamiento de puntos
- Restaurar la lógica original de calculatePointsForSale y otorgarPuntosParaVenta
*/
