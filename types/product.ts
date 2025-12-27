// Tipos para detalles de productos

export interface ProductDetails {
  id: string;
  sku: string;
  name: string;
  description: string | null;
  cost: number | null;
  hasTax: boolean;
  ivaRate: number | null;
  iepsRate: number | null;
  categoryId: string | null;
  isActive: boolean;
  barcode: string | null;
  weight: number | null;
  dimensions: any | null;
  imageUrl: string | null;
  includeOnline: boolean;
  claveSat: string | null;
  claveUnidad: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;

  // Relaciones
  category?: {
    id: string;
    name: string;
    path: string;
  } | null;

  productYears?: Array<{
    year: {
      id: string;
      value: string;
    };
  }>;

  productBrands?: Array<{
    brand: {
      id: string;
      name: string;
    };
  }>;

  productModels?: Array<{
    model: {
      id: string;
      name: string;
      brandId: string;
    };
  }>;

  productColors?: Array<{
    color: {
      id: string;
      name: string;
    };
  }>;

  productSizes?: Array<{
    size: {
      id: string;
      name: string;
    };
  }>;

  productPrices?: Array<{
    id: string;
    price: number;
    priceList: {
      id: string;
      name: string;
      isDefault: boolean;
      isActive: boolean;
    };
  }>;

  stocks?: Array<{
    id: string;
    stock: number;
    minStock: number | null;
    branch: {
      id: string;
      name: string;
      code: string;
    };
  }>;
}

export interface ProductHistoryEntry {
  id: string;
  timestamp: Date;
  action: string;
  userName: string;
  userEmail: string;
  userId: string | null;
  meta: {
    oldData?: any;
    newData?: any;
    changes?: Record<string, { old: any; new: any }>;
    notes?: string;
    branchId?: string;
    oldStock?: number;
    newStock?: number;
    stockChange?: number;
    priceListId?: string;
    oldPrice?: number;
    newPrice?: number;
    priceChange?: number;
  };
}

export interface ProductMetrics {
  totalSold: number;
  totalRevenue: number;
  totalStock: number;
  branchesWithStock: number;
  averagePrice: number;
  lastSaleDate: Date | null;
  salesThisMonth: number;
  revenueThisMonth: number;
}

export interface ProductSale {
  id: string;
  saleId: string;
  quantity: number;
  unitPrice: number;
  total: number;
  saleDate: Date;
  branch: {
    id: string;
    name: string;
    code: string;
  };
  sale: {
    id: string;
    customerName: string;
  };
}

export interface ProductFilters {
  search?: string;
  categoryId?: string;
  isActive?: boolean;
  page?: number;
  limit?: number;
}

export interface ProductHistoryResponse {
  success: boolean;
  history: ProductHistoryEntry[];
  error?: string;
}

export interface ProductMetricsResponse {
  success: boolean;
  metrics: ProductMetrics;
  error?: string;
}

export interface ProductSalesResponse {
  success: boolean;
  sales: ProductSale[];
  total: number;
  error?: string;
}

export interface ProductPurchase {
  id: string;
  purchaseId: string;
  quantity: number;
  unitPrice: number;
  total: number;
  purchaseDate: Date;
  branch: {
    id: string;
    name: string;
    code: string;
  };
  purchase: {
    id: string;
    purchaseNumber: string;
    supplierName: string;
  };
}

export interface ProductPurchasesResponse {
  success: boolean;
  purchases: ProductPurchase[];
  total: number;
  error?: string;
}

export interface ProductOrder {
  id: string;
  orderId: string;
  quantity: number;
  unitPrice: number;
  total: number;
  orderDate: Date;
  order: {
    id: string;
    orderNumber: string;
    status: string;
    customerName: string;
  };
  branch: {
    id: string;
    name: string;
    code: string;
  };
}

export interface ProductOrdersResponse {
  success: boolean;
  orders: ProductOrder[];
  total: number;
  error?: string;
}