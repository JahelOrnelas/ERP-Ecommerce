/**
 * Tipos de datos para EnvioClick API
 * Documentación: https://apidoc.envioclickpro.com
 */

// ============================================================================
// COTIZACIÓN (Quotation)
// ============================================================================

export interface QuotationRequest {
  origin_address: string;
  origin_number: string;
  origin_zip_code: string;
  origin_suburb: string;
  destination_address: string;
  destination_number: string;
  destination_zip_code: string;
  destination_suburb: string;
  package: {
    description: string;
    contentValue: number;
    weight: number;
    length: number;
    height: number;
    width: number;
  };
}

export interface QuotationRate {
  idRate: number;
  idProduct: number;
  product: string;
  idCarrier: number;
  carrier: string;
  total: number;
  deliveryDays: number;
  deliveryType: string;
  quotationType: string;
  distance: number | null;
  cod: boolean;
}

export interface QuotationResponse {
  status: string;
  status_codes: number[];
  status_messages: Array<{ request: string }>;
  data: {
    insurance: {
      contentValue: number;
      amountInsurance: number;
      insurance: number;
    };
    rates: QuotationRate[];
    idCarriersNoWsResult: number[];
    package: {
      weight: number;
      length: number;
      height: number;
      width: number;
    };
    originZipCode: string;
    destinationZipCode: string;
  };
}

// ============================================================================
// CREACIÓN DE GUÍA (Shipment)
// ============================================================================

export interface ShipmentAddress {
  company?: string;
  rfc?: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  street: string;
  number: string;
  intNumber?: string;
  suburb: string;
  crossStreet?: string;
  zipCode: string;
  reference?: string;
  observations?: string;
}

export interface ShipmentItem {
  c_ClaveUnidadPeso: string; // XPK (paquete), KGM (kilogramo), etc
  c_ClaveProdServCP: string; // Clave SAT
  c_MaterialPeligroso?: string | null;
  c_TipoEmbalaje?: string | null;
  contentValue: number;
  units: number;
}

export interface ShipmentRequest {
  idRate: number;
  myShipmentReference: string;
  requestPickup: boolean;
  pickupDate?: string; // YYYY-MM-DD
  insurance: boolean;
  package: {
    description: string;
    contentValue: number;
    weight: number;
    length: number;
    height: number;
    width: number;
    items: ShipmentItem[];
  };
  origin: ShipmentAddress;
  destination: ShipmentAddress;
}

export interface ShipmentResponse {
  status: string;
  status_codes: number[];
  status_messages: Array<{ request: string }>;
  data: {
    idRate: number;
    myShipmentReference: string;
    requestPickup: boolean;
    pickupDate: string;
    insurance: boolean;
    countryCode: string;
    package: {
      description: string;
      contentValue: number;
      weight: number;
      length: number;
      height: number;
      width: number;
      items: Array<{
        number_of_units: number;
        weight_unit_key: string;
        weight_unit_name: string;
        product_key: string;
        product_name: string;
        is_dangerous: number;
        content_value: number;
      }>;
    };
    origin: ShipmentAddress;
    destination: ShipmentAddress;
    guide: string; // Base64
    url: string; // URL pública del PDF
    tracker: string; // Código de rastreo
    idOrder: number; // ID de EnvioClick
    deliveryType: string;
    deliveryDays: number;
  };
}

// ============================================================================
// CANCELACIÓN (Cancellation)
// ============================================================================

export interface CancellationRequest {
  idOrders: number[];
}

export interface CancellationResponse {
  status: string;
  status_codes: number[];
  status_messages: Array<{ request: string }>;
  data: {
    not_valid_orders: number[];
    only_cancel_orders: number[];
    to_refund_orders: number[];
  };
}

// ============================================================================
// WEBHOOK
// ============================================================================

export interface WebhookEvent {
  timestamp: string;
  status: string;
  statusDetail: string;
  statusStep: string;
  incidence: boolean;
  incidenceType: string | null;
  description: string;
  receivedBy: string | null;
}

export interface WebhookPayload {
  idCarrier: number;
  carrier: string;
  idOrder: number;
  trackingCode: string;
  realPickupDate?: string;
  arrivalDate?: string;
  realDeliveryDate?: string;
  myShipmentReference: string;
  events: WebhookEvent[];
}

// ============================================================================
// ERRORES Y ESTADOS
// ============================================================================

export type ShipmentStatusType =
  | 'PENDING_PICKUP'
  | 'IN_TRANSIT'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'INCIDENCE'
  | 'CANCELLED'
  | 'RETURNED';

export interface EnvioClickError {
  message: string;
  statusCode?: number;
  details?: any;
}

// ============================================================================
// UTILIDADES
// ============================================================================

/**
 * Mapea el estado de EnvioClick a nuestro enum ShipmentStatus
 */
export function mapEnvioClickStatus(statusStep: string): ShipmentStatusType {
  const normalized = statusStep.toLowerCase();

  if (normalized.includes('entregado') || normalized.includes('delivered')) {
    return 'DELIVERED';
  }
  if (normalized.includes('recolección') || normalized.includes('pickup')) {
    return 'PENDING_PICKUP';
  }
  if (normalized.includes('tránsito') || normalized.includes('transit')) {
    return 'IN_TRANSIT';
  }
  if (normalized.includes('camino') || normalized.includes('out for delivery')) {
    return 'OUT_FOR_DELIVERY';
  }
  if (normalized.includes('cancelado') || normalized.includes('cancelled')) {
    return 'CANCELLED';
  }
  if (normalized.includes('devuelto') || normalized.includes('returned')) {
    return 'RETURNED';
  }
  if (normalized.includes('incidencia') || normalized.includes('incidence')) {
    return 'INCIDENCE';
  }

  // Por defecto, si no coincide con ninguno
  return 'IN_TRANSIT';
}

