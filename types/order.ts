import { ShippingAddress } from './address';

export interface OrderItem {
  id: string;
  tenantId: string;
  orderId: string;
  productId: string;
  qty: number;
  price: number;
  total: number;
  product?: {
    id: string;
    name: string;
    sku: string;
    imageUrl?: string;
  };
}

export interface OrderPayment {
  id: string;
  tenantId: string;
  orderId: string;
  customerId: string;
  saleId?: string;
  amount: number;
  currency: string;
  status: 'PENDING' | 'PROCESSING' | 'SUCCEEDED' | 'FAILED' | 'CANCELLED' | 'REFUNDED';
  paymentMethod?: string;
  stripePaymentIntentId?: string;
  stripeChargeId?: string;
  stripeCustomerId?: string;
  metadata?: Record<string, any>;
  paidAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface Order {
  id: string;
  tenantId: string;
  orderNumber: string;
  source: 'ONLINE' | 'POS';
  status: 'PENDING' | 'CONFIRMED' | 'PREPARING' | 'READY' | 'DELIVERED' | 'CANCELLED';

  // Información del cliente
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerAddress: string;
  customerId?: string;

  // Información del pedido
  subtotal: number;
  tax: number;
  total: number;

  // Dirección de envío
  shippingFirstName?: string;
  shippingLastName?: string;
  shippingPhone?: string;
  shippingStreet?: string;
  shippingNumberExterior?: string;
  shippingNumberInterior?: string;
  shippingColony?: string;
  shippingCity?: string;
  shippingState?: string;
  shippingPostalCode?: string;
  shippingReferences?: string;

  // Relación con venta
  saleId?: string;

  // Metadatos
  notes?: string;
  branchId?: string;
  createdAt: Date;
  updatedAt: Date;

  // Relaciones
  orderItems: OrderItem[];
  customer?: {
    id: string;
    name: string;
    email?: string;
    phone?: string;
  };
  branch?: {
    id: string;
    name: string;
    code: string;
  };
  sale?: {
    id: string;
    total: number;
    status: string;
  };
  orderPayment?: OrderPayment;
  hasEnvioClickShipment?: boolean;
  shipments?: OrderShipment[];
}

export interface OrderShipment {
  id: string;
  orderId: string;
  boxId?: string;
  envioClickOrderId?: string;
  idRate?: string;
  myShipmentRef?: string;
  trackingCode?: string;
  carrier?: string;
  carrierProduct?: string;
  status: 'PENDING_PICKUP' | 'IN_TRANSIT' | 'OUT_FOR_DELIVERY' | 'DELIVERED' | 'INCIDENCE' | 'CANCELLED' | 'RETURNED' | 'FAILED' | 'PENDING_RETRY';
  errorMessage?: string;
  retryCount?: number;
  lastRetryAt?: Date;
  guideUrl?: string;
  guidePdf?: string;
  shippingCost: number;
  deliveryDays?: number;
  events?: any[];
  scheduledPickupDate?: Date; // Fecha programada de recolección
  realPickupDate?: Date; // Fecha real de recolección
  arrivalDate?: Date; // Fecha estimada de llegada/entrega
  realDeliveryDate?: Date;
  createdAt: Date;
  updatedAt: Date;
  box?: {
    id: string;
    name: string;
  };
}

export interface CreateOrderRequest {
  source: 'ONLINE' | 'POS';
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerAddress: string;
  customerId?: string;
  customerAddressId?: string; // ID de la dirección seleccionada
  shippingAddress?: ShippingAddress; // Dirección denormalizada
  notes?: string;
  branchId?: string;
  items: {
    productId: string;
    qty: number;
    price: number;
  }[];
  // paymentIntentId?: string; // Para futuro con Stripe
}

export interface CreateOrderResponse {
  success: boolean;
  order?: Order;
  error?: string;
}

export interface OrderFilters {
  status?: string;
  source?: string;
  customerId?: string;
  branchId?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  limit?: number;
}

export interface OrderListResponse {
  success: boolean;
  orders: Order[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  error?: string;
}

export interface OrderHistoryEntry {
  id: string;
  timestamp: Date;
  action: string;
  userName: string;
  userEmail: string;
  userId?: string;
  meta: {
    oldData?: Record<string, any> | null;
    newData?: Record<string, any> | null;
    changes?: Record<string, { old: any; new: any }>;
    notes?: string;
  };
}

export interface OrderHistoryResponse {
  success: boolean;
  history: OrderHistoryEntry[];
  error?: string;
}

export interface ReservedStockItem {
  id: string;
  productId: string;
  productName: string;
  productSku: string;
  branchId: string;
  branchName: string;
  reservedQty: number;
  availableStock: number;
  totalStock: number;
}

export interface ReservedStockResponse {
  success: boolean;
  items: ReservedStockItem[];
  error?: string;
}

export interface OrderMetrics {
  totalItems: number;
  uniqueProducts: number;
  reservedProductsCount: number;
  paymentStatus?: string;
  paymentAmount?: number;
  timeInCurrentStatus?: number; // en horas
  timeInCurrentStatusLabel?: string; // "2 horas", "3 días", etc.
}