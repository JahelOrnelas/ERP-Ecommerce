// Configuración de límites/permisos para planes de suscripción
// Este archivo centraliza la definición de límites para uso en seed y frontend

export enum LimitType {
  NUMERIC = 'NUMERIC',
  BOOLEAN = 'BOOLEAN',
  STRING = 'STRING'
}

export interface PlanLimit {
  code: string;
  name: string;
  description: string;
  type: LimitType;
  category: string;
  defaultValue: string;
  metadata?: {
    unit?: string;
    min?: number;
    max?: number;
    step?: number;
    [key: string]: any;
  };
}

// Labels de categorías en español para la UI
export const LIMIT_CATEGORIES: Record<string, string> = {
  USERS: 'Usuarios',
  BRANCHES: 'Sucursales',
  PRODUCTS: 'Productos',
  MODULES: 'Módulos',
  STORAGE: 'Almacenamiento',
  SALES: 'Ventas',
  INVENTORY: 'Inventario',
  BILLING: 'Facturación'
};

export interface LimitCategory {
  category: string;
  limits: PlanLimit[];
}

// Definición de límites por categoría
export const PLAN_LIMITS_CONFIG: PlanLimit[] = [
  // USERS (Usuarios)
  {
    code: 'MAX_USERS',
    name: 'Máximo de Usuarios',
    description: 'Número máximo de usuarios que pueden registrarse en el tenant',
    type: LimitType.NUMERIC,
    category: 'USERS',
    defaultValue: '5',
    metadata: {
      min: 1,
      max: 10000,
      step: 1
    }
  },

  // BRANCHES (Sucursales)
  {
    code: 'MAX_BRANCHES',
    name: 'Máximo de Sucursales',
    description: 'Número máximo de sucursales que pueden crearse',
    type: LimitType.NUMERIC,
    category: 'BRANCHES',
    defaultValue: '1',
    metadata: {
      min: 1,
      max: 1000,
      step: 1
    }
  },

  // PRODUCTS (Productos)
  {
    code: 'MAX_PRODUCTS',
    name: 'Máximo de Productos',
    description: 'Número máximo de productos que pueden registrarse',
    type: LimitType.NUMERIC,
    category: 'PRODUCTS',
    defaultValue: '100',
    metadata: {
      min: 1,
      max: 1000000,
      step: 1
    }
  },
  {
    code: 'MAX_CATEGORIES',
    name: 'Máximo de Categorías',
    description: 'Número máximo de categorías de productos',
    type: LimitType.NUMERIC,
    category: 'PRODUCTS',
    defaultValue: '20',
    metadata: {
      min: 1,
      max: 1000,
      step: 1
    }
  },

  // MODULES (Módulos)
  {
    code: 'ONLINE_CATALOG_ENABLED',
    name: 'Catálogo en Línea',
    description: 'Permite acceder al módulo de catálogo en línea',
    type: LimitType.BOOLEAN,
    category: 'MODULES',
    defaultValue: 'false',
    metadata: {
      icon: '🌐'
    }
  },
  {
    code: 'BILLING_ENABLED',
    name: 'Facturación Electrónica',
    description: 'Permite acceder al módulo de facturación electrónica',
    type: LimitType.BOOLEAN,
    category: 'MODULES',
    defaultValue: 'false',
    metadata: {
      icon: '🧾'
    }
  },
  {
    code: 'ADVANCED_REPORTS_ENABLED',
    name: 'Reportes Avanzados',
    description: 'Permite acceder a reportes avanzados y análisis detallados',
    type: LimitType.BOOLEAN,
    category: 'MODULES',
    defaultValue: 'false',
    metadata: {
      icon: '📊'
    }
  },
  {
    code: 'INVENTORY_ENABLED',
    name: 'Gestión de Inventario',
    description: 'Permite acceder al módulo completo de gestión de inventario',
    type: LimitType.BOOLEAN,
    category: 'MODULES',
    defaultValue: 'true',
    metadata: {
      icon: '📦'
    }
  },
  {
    code: 'MULTI_BRANCH_ENABLED',
    name: 'Multi-Sucursal',
    description: 'Permite gestionar múltiples sucursales',
    type: LimitType.BOOLEAN,
    category: 'MODULES',
    defaultValue: 'false',
    metadata: {
      icon: '🏪'
    }
  },
  {
    code: 'POS_ENABLED',
    name: 'Punto de Venta',
    description: 'Permite acceder al módulo de punto de venta',
    type: LimitType.BOOLEAN,
    category: 'MODULES',
    defaultValue: 'true',
    metadata: {
      icon: '💳'
    }
  },
  {
    code: 'PURCHASES_ENABLED',
    name: 'Módulo de Compras',
    description: 'Permite acceder al módulo de compras y proveedores',
    type: LimitType.BOOLEAN,
    category: 'MODULES',
    defaultValue: 'true',
    metadata: {
      icon: '🛒'
    }
  },

  // STORAGE (Almacenamiento)
  {
    code: 'MAX_STORAGE_MB',
    name: 'Almacenamiento Máximo',
    description: 'Espacio máximo de almacenamiento para archivos e imágenes',
    type: LimitType.NUMERIC,
    category: 'STORAGE',
    defaultValue: '100',
    metadata: {
      min: 10,
      max: 100000,
      step: 10
    }
  },
  {
    code: 'MAX_IMAGE_SIZE_MB',
    name: 'Tamaño Máximo de Imagen',
    description: 'Tamaño máximo permitido por imagen',
    type: LimitType.NUMERIC,
    category: 'STORAGE',
    defaultValue: '5',
    metadata: {
      min: 1,
      max: 50,
      step: 1
    }
  },

  // SALES (Ventas)
  {
    code: 'MAX_MONTHLY_SALES',
    name: 'Ventas Mensuales Máximas',
    description: 'Número máximo de ventas que pueden registrarse por mes',
    type: LimitType.NUMERIC,
    category: 'SALES',
    defaultValue: '1000',
    metadata: {
      min: 10,
      max: 1000000,
      step: 10
    }
  },
  {
    code: 'DISCOUNT_ENABLED',
    name: 'Descuentos Habilitados',
    description: 'Permite aplicar descuentos en ventas',
    type: LimitType.BOOLEAN,
    category: 'SALES',
    defaultValue: 'true',
    metadata: {
      icon: '💰'
    }
  },
  {
    code: 'MAX_DISCOUNT_PERCENTAGE',
    name: 'Descuento Máximo',
    description: 'Porcentaje máximo de descuento permitido',
    type: LimitType.NUMERIC,
    category: 'SALES',
    defaultValue: '20',
    metadata: {
      min: 0,
      max: 100,
      step: 1
    }
  },

  // INVENTORY (Inventario)
  {
    code: 'STOCK_ALERTS_ENABLED',
    name: 'Alertas de Stock',
    description: 'Permite recibir alertas de stock bajo',
    type: LimitType.BOOLEAN,
    category: 'INVENTORY',
    defaultValue: 'true',
    metadata: {
      icon: '🔔'
    }
  },
  {
    code: 'BATCH_TRACKING_ENABLED',
    name: 'Seguimiento por Lote',
    description: 'Permite rastrear productos por lote o número de serie',
    type: LimitType.BOOLEAN,
    category: 'INVENTORY',
    defaultValue: 'false',
    metadata: {
      icon: '🏷️'
    }
  },

  // BILLING (Facturación)
  {
    code: 'MAX_MONTHLY_STAMPS',
    name: 'Timbres Mensuales',
    description: 'Número de facturas que pueden timbrarse por mes con el plan',
    type: LimitType.NUMERIC,
    category: 'BILLING',
    defaultValue: '10',
    metadata: {
      min: 0,
      max: 100000,
      step: 1,
      unit: 'timbres/mes'
    }
  },
  {
    code: 'MAX_EMITTERS',
    name: 'Máximo de Emisores',
    description: 'Número máximo de emisores fiscales que pueden configurarse',
    type: LimitType.NUMERIC,
    category: 'BILLING',
    defaultValue: '1',
    metadata: {
      min: 1,
      max: 10,
      step: 1
    }
  }
];

// Función helper para agrupar límites por categoría
export const getLimitsByCategory = (): LimitCategory[] => {
  const categoryMap = new Map<string, PlanLimit[]>();

  PLAN_LIMITS_CONFIG.forEach(limit => {
    if (!categoryMap.has(limit.category)) {
      categoryMap.set(limit.category, []);
    }
    categoryMap.get(limit.category)!.push(limit);
  });

  return Array.from(categoryMap.entries()).map(([category, limits]) => ({
    category,
    limits
  }));
};

// Función helper para obtener límites de una categoría específica
export const getLimitsByCategoryName = (categoryName: string): PlanLimit[] => {
  return PLAN_LIMITS_CONFIG.filter(limit => limit.category === categoryName);
};

// Función helper para obtener todas las categorías únicas
export const getCategoryNames = (): string[] => {
  return [...new Set(PLAN_LIMITS_CONFIG.map(limit => limit.category))];
};

// Función helper para obtener un límite por código
export const getLimitByCode = (code: string): PlanLimit | undefined => {
  return PLAN_LIMITS_CONFIG.find(limit => limit.code === code);
};

// Función helper para validar un valor según el tipo de límite
export const validateLimitValue = (limit: PlanLimit, value: string): boolean => {
  switch (limit.type) {
    case LimitType.NUMERIC:
      const numValue = parseFloat(value);
      if (isNaN(numValue)) return false;
      if (limit.metadata?.min !== undefined && numValue < limit.metadata.min) return false;
      if (limit.metadata?.max !== undefined && numValue > limit.metadata.max) return false;
      return true;

    case LimitType.BOOLEAN:
      return value === 'true' || value === 'false';

    case LimitType.STRING:
      return typeof value === 'string';

    default:
      return false;
  }
};

// Función helper para parsear un valor según el tipo de límite
export const parseLimitValue = (limit: PlanLimit, value: string): any => {
  switch (limit.type) {
    case LimitType.NUMERIC:
      return parseFloat(value);

    case LimitType.BOOLEAN:
      return value === 'true';

    case LimitType.STRING:
      return value;

    default:
      return value;
  }
};

// Función helper para serializar un valor según el tipo de límite
export const serializeLimitValue = (limit: PlanLimit, value: any): string => {
  switch (limit.type) {
    case LimitType.NUMERIC:
      return String(value);

    case LimitType.BOOLEAN:
      return String(Boolean(value));

    case LimitType.STRING:
      return String(value);

    default:
      return String(value);
  }
};

