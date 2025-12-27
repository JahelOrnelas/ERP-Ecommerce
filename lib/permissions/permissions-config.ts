// Configuración de permisos del sistema
// Este archivo centraliza la definición de permisos para uso en seed y frontend

export interface Permission {
  code: string;
  name: string;
  description: string;
  module: string;
}

// Labels de módulos en español para la UI
export const MODULE_LABELS: Record<string, string> = {
  PRODUCTS: 'Productos',
  CATEGORIES: 'Categorías',
  CHARACTERISTICS: 'Características',
  SALES: 'Ventas',
  POS: 'Punto de Venta',
  CUSTOMERS: 'Clientes',
  BRANCHES: 'Sucursales',
  USERS: 'Usuarios',
  ROLES: 'Roles',
  REPORTS: 'Reportes',
  SETTINGS: 'Configuración',
  PRICE_LISTS: 'Listas de Precios',
  ORDERS: 'Pedidos',
  CASHBOXES: 'Cajas',
  SUPPLIERS: 'Proveedores',
  PURCHASES: 'Compras',
  BILLING: 'Facturación'
};

export interface PermissionModule {
  module: string;
  permissions: Permission[];
}

// Definición de permisos por módulo
export const PERMISSIONS_CONFIG: Permission[] = [
  // PRODUCTS (Productos)
  {
    code: 'PRODUCTS_VIEW',
    name: 'Ver Productos',
    description: 'Permite ver la lista de productos',
    module: 'PRODUCTS'
  },
  {
    code: 'PRODUCTS_CREATE',
    name: 'Crear Productos',
    description: 'Permite crear nuevos productos',
    module: 'PRODUCTS'
  },
  {
    code: 'PRODUCTS_EDIT',
    name: 'Editar Productos',
    description: 'Permite editar productos existentes',
    module: 'PRODUCTS'
  },
  {
    code: 'PRODUCTS_DELETE',
    name: 'Eliminar Productos',
    description: 'Permite eliminar productos',
    module: 'PRODUCTS'
  },
  {
    code: 'PRODUCTS_IMPORT',
    name: 'Importar Productos',
    description: 'Permite importar productos desde archivos Excel o CSV',
    module: 'PRODUCTS'
  },

  // CATEGORIES (Categorías)
  {
    code: 'CATEGORIES_VIEW',
    name: 'Ver Categorías',
    description: 'Permite ver la lista de categorías',
    module: 'CATEGORIES'
  },
  {
    code: 'CATEGORIES_CREATE',
    name: 'Crear Categorías',
    description: 'Permite crear nuevas categorías',
    module: 'CATEGORIES'
  },
  {
    code: 'CATEGORIES_EDIT',
    name: 'Editar Categorías',
    description: 'Permite editar categorías existentes',
    module: 'CATEGORIES'
  },
  {
    code: 'CATEGORIES_DELETE',
    name: 'Eliminar Categorías',
    description: 'Permite eliminar categorías',
    module: 'CATEGORIES'
  },

  // SALES (Ventas)
  {
    code: 'SALES_VIEW',
    name: 'Ver Ventas',
    description: 'Permite ver la lista de ventas',
    module: 'SALES'
  },
  {
    code: 'SALES_CREATE',
    name: 'Crear Ventas',
    description: 'Permite crear nuevas ventas',
    module: 'SALES'
  },
  {
    code: 'SALES_EDIT',
    name: 'Editar Ventas',
    description: 'Permite editar ventas existentes',
    module: 'SALES'
  },
  {
    code: 'SALES_DELETE',
    name: 'Eliminar Ventas',
    description: 'Permite eliminar ventas',
    module: 'SALES'
  },

  // CUSTOMERS (Clientes)
  {
    code: 'CUSTOMERS_VIEW',
    name: 'Ver Clientes',
    description: 'Permite ver la lista de clientes',
    module: 'CUSTOMERS'
  },
  {
    code: 'CUSTOMERS_CREATE',
    name: 'Crear Clientes',
    description: 'Permite crear nuevos clientes',
    module: 'CUSTOMERS'
  },
  {
    code: 'CUSTOMERS_EDIT',
    name: 'Editar Clientes',
    description: 'Permite editar clientes existentes',
    module: 'CUSTOMERS'
  },
  {
    code: 'CUSTOMERS_DELETE',
    name: 'Eliminar Clientes',
    description: 'Permite eliminar clientes',
    module: 'CUSTOMERS'
  },

  // BRANCHES (Sucursales)
  {
    code: 'BRANCHES_VIEW',
    name: 'Ver Sucursales',
    description: 'Permite ver la lista de sucursales',
    module: 'BRANCHES'
  },
  {
    code: 'BRANCHES_CREATE',
    name: 'Crear Sucursales',
    description: 'Permite crear nuevas sucursales',
    module: 'BRANCHES'
  },
  {
    code: 'BRANCHES_EDIT',
    name: 'Editar Sucursales',
    description: 'Permite editar sucursales existentes',
    module: 'BRANCHES'
  },
  {
    code: 'BRANCHES_DELETE',
    name: 'Eliminar Sucursales',
    description: 'Permite eliminar sucursales',
    module: 'BRANCHES'
  },

  // USERS (Usuarios)
  {
    code: 'USERS_VIEW',
    name: 'Ver Usuarios',
    description: 'Permite ver la lista de usuarios',
    module: 'USERS'
  },
  {
    code: 'USERS_CREATE',
    name: 'Crear Usuarios',
    description: 'Permite crear nuevos usuarios',
    module: 'USERS'
  },
  {
    code: 'USERS_EDIT',
    name: 'Editar Usuarios',
    description: 'Permite editar usuarios existentes',
    module: 'USERS'
  },
  {
    code: 'USERS_DELETE',
    name: 'Eliminar Usuarios',
    description: 'Permite eliminar usuarios',
    module: 'USERS'
  },

  // ROLES (Roles)
  {
    code: 'ROLES_VIEW',
    name: 'Ver Roles',
    description: 'Permite ver la lista de roles',
    module: 'ROLES'
  },
  {
    code: 'ROLES_CREATE',
    name: 'Crear Roles',
    description: 'Permite crear nuevos roles',
    module: 'ROLES'
  },
  {
    code: 'ROLES_EDIT',
    name: 'Editar Roles',
    description: 'Permite editar roles existentes',
    module: 'ROLES'
  },
  {
    code: 'ROLES_DELETE',
    name: 'Eliminar Roles',
    description: 'Permite eliminar roles',
    module: 'ROLES'
  },

  // REPORTS (Reportes)
  {
    code: 'REPORTS_VIEW',
    name: 'Ver Reportes',
    description: 'Permite ver reportes del sistema',
    module: 'REPORTS'
  },
  {
    code: 'REPORTS_EXPORT',
    name: 'Exportar Reportes',
    description: 'Permite exportar reportes',
    module: 'REPORTS'
  },

  // CHARACTERISTICS (Características)
  {
    code: 'CHARACTERISTICS_VIEW',
    name: 'Ver Características',
    description: 'Permite ver las características de productos',
    module: 'CHARACTERISTICS'
  },
  {
    code: 'CHARACTERISTICS_CREATE',
    name: 'Crear Características',
    description: 'Permite crear nuevas características',
    module: 'CHARACTERISTICS'
  },
  {
    code: 'CHARACTERISTICS_EDIT',
    name: 'Editar Características',
    description: 'Permite editar características existentes',
    module: 'CHARACTERISTICS'
  },
  {
    code: 'CHARACTERISTICS_DELETE',
    name: 'Eliminar Características',
    description: 'Permite eliminar características',
    module: 'CHARACTERISTICS'
  },

  // SETTINGS (Configuración)
  {
    code: 'SETTINGS_VIEW',
    name: 'Ver Configuración',
    description: 'Permite ver la configuración del sistema',
    module: 'SETTINGS'
  },
  {
    code: 'SETTINGS_EDIT',
    name: 'Editar Configuración',
    description: 'Permite editar la configuración del sistema',
    module: 'SETTINGS'
  },
  {
    code: 'SETTINGS_PRINTERS_VIEW',
    name: 'Ver Impresoras',
    description: 'Permite ver y configurar impresoras y dispositivos locales',
    module: 'SETTINGS'
  },
  {
    code: 'SETTINGS_FOLIO_SERIES_VIEW',
    name: 'Ver Series y Folios',
    description: 'Permite ver y configurar series y folios consecutivos',
    module: 'SETTINGS'
  },
  {
    code: 'SETTINGS_ONLINE_CATALOG_VIEW',
    name: 'Ver Catálogo en Línea',
    description: 'Permite ver y configurar el catálogo público en línea',
    module: 'SETTINGS'
  },
  {
    code: 'SETTINGS_BRANDING_VIEW',
    name: 'Ver Branding',
    description: 'Permite ver y personalizar la apariencia del POS',
    module: 'SETTINGS'
  },

  // PRICE_LISTS (Listas de Precios)
  {
    code: 'PRICE_LISTS_VIEW',
    name: 'Ver Listas de Precios',
    description: 'Permite ver la lista de precios',
    module: 'PRICE_LISTS'
  },
  {
    code: 'PRICE_LISTS_CREATE',
    name: 'Crear Listas de Precios',
    description: 'Permite crear nuevas listas de precios',
    module: 'PRICE_LISTS'
  },
  {
    code: 'PRICE_LISTS_EDIT',
    name: 'Editar Listas de Precios',
    description: 'Permite editar listas de precios existentes',
    module: 'PRICE_LISTS'
  },
  {
    code: 'PRICE_LISTS_DELETE',
    name: 'Eliminar Listas de Precios',
    description: 'Permite eliminar listas de precios',
    module: 'PRICE_LISTS'
  },

  // ORDERS (Pedidos)
  {
    code: 'ORDERS_VIEW',
    name: 'Ver Pedidos',
    description: 'Permite ver la lista de pedidos',
    module: 'ORDERS'
  },
  {
    code: 'ORDERS_CREATE',
    name: 'Crear Pedidos',
    description: 'Permite crear nuevos pedidos',
    module: 'ORDERS'
  },
  {
    code: 'ORDERS_EDIT',
    name: 'Editar Pedidos',
    description: 'Permite editar pedidos existentes',
    module: 'ORDERS'
  },
  {
    code: 'ORDERS_DELETE',
    name: 'Cancelar Pedidos',
    description: 'Permite cancelar pedidos',
    module: 'ORDERS'
  },
  {
    code: 'ORDERS_CHANGE_STATUS',
    name: 'Cambiar Estado de Pedidos',
    description: 'Permite cambiar el estado de los pedidos',
    module: 'ORDERS'
  },

  // CASHBOXES (Cajas)
  {
    code: 'CASHBOXES_VIEW',
    name: 'Ver Cajas',
    description: 'Permite ver la lista de cajas',
    module: 'CASHBOXES'
  },
  {
    code: 'CASHBOXES_CREATE',
    name: 'Crear Cajas',
    description: 'Permite crear nuevas cajas',
    module: 'CASHBOXES'
  },
  {
    code: 'CASHBOXES_EDIT',
    name: 'Editar Cajas',
    description: 'Permite editar cajas existentes',
    module: 'CASHBOXES'
  },
  {
    code: 'CASHBOXES_DELETE',
    name: 'Eliminar Cajas',
    description: 'Permite eliminar cajas',
    module: 'CASHBOXES'
  },
  {
    code: 'CASHBOX_OPEN',
    name: 'Abrir Caja',
    description: 'Permite abrir una sesión de caja',
    module: 'CASHBOXES'
  },
  {
    code: 'CASHBOX_CLOSE',
    name: 'Cerrar Caja',
    description: 'Permite cerrar una sesión de caja',
    module: 'CASHBOXES'
  },
  {
    code: 'CASHBOX_MOVEMENTS',
    name: 'Registrar Movimientos de Caja',
    description: 'Permite registrar retiros, gastos e ingresos',
    module: 'CASHBOXES'
  },
  {
    code: 'CASHBOXES_VIEW_HISTORY',
    name: 'Ver Historial de Cortes',
    description: 'Permite ver el historial de cortes de caja',
    module: 'CASHBOXES'
  },

  // POS (Punto de Venta)
  {
    code: 'POS_USE',
    name: 'Usar Punto de Venta',
    description: 'Permite acceder al módulo de punto de venta',
    module: 'POS'
  },
  {
    code: 'POS_APPLY_DISCOUNT',
    name: 'Aplicar Descuentos',
    description: 'Permite aplicar descuentos en ventas del POS',
    module: 'POS'
  },
  {
    code: 'POS_CANCEL_SALE',
    name: 'Cancelar Ventas',
    description: 'Permite cancelar ventas realizadas en el POS',
    module: 'POS'
  },
  {
    code: 'POS_SELL_WITHOUT_STOCK',
    name: 'Vender sin Stock',
    description: 'Permite vender productos sin existencia disponible',
    module: 'POS'
  },
  {
    code: 'POS_EDIT_PRICE',
    name: 'Modificar Precio en Venta',
    description: 'Permite modificar el precio de productos durante la venta',
    module: 'POS'
  },
  {
    code: 'POS_VIEW_REPORTS',
    name: 'Ver Reportes de POS',
    description: 'Permite ver reportes y estadísticas del punto de venta',
    module: 'POS'
  },

  // SUPPLIERS (Proveedores)
  {
    code: 'SUPPLIERS_VIEW',
    name: 'Ver Proveedores',
    description: 'Permite ver la lista de proveedores',
    module: 'SUPPLIERS'
  },
  {
    code: 'SUPPLIERS_CREATE',
    name: 'Crear Proveedores',
    description: 'Permite crear nuevos proveedores',
    module: 'SUPPLIERS'
  },
  {
    code: 'SUPPLIERS_EDIT',
    name: 'Editar Proveedores',
    description: 'Permite editar proveedores existentes',
    module: 'SUPPLIERS'
  },
  {
    code: 'SUPPLIERS_DELETE',
    name: 'Eliminar Proveedores',
    description: 'Permite eliminar proveedores',
    module: 'SUPPLIERS'
  },

  // PURCHASES (Compras)
  {
    code: 'PURCHASES_VIEW',
    name: 'Ver Compras',
    description: 'Permite ver la lista de compras',
    module: 'PURCHASES'
  },
  {
    code: 'PURCHASES_CREATE',
    name: 'Crear Compras',
    description: 'Permite crear nuevas compras',
    module: 'PURCHASES'
  },
  {
    code: 'PURCHASES_EDIT',
    name: 'Editar Compras',
    description: 'Permite editar compras existentes',
    module: 'PURCHASES'
  },
  {
    code: 'PURCHASES_DELETE',
    name: 'Cancelar Compras',
    description: 'Permite cancelar compras (devuelve el stock de los productos)',
    module: 'PURCHASES'
  },

  // BILLING (Facturación)
  {
    code: 'BILLING_VIEW',
    name: 'Ver Facturas',
    description: 'Permite ver la lista de facturas',
    module: 'BILLING'
  },
  {
    code: 'BILLING_CREATE',
    name: 'Crear Facturas',
    description: 'Permite crear nuevas facturas manualmente',
    module: 'BILLING'
  },
  {
    code: 'BILLING_STAMP',
    name: 'Timbrar Facturas',
    description: 'Permite timbrar facturas electrónicas',
    module: 'BILLING'
  },
  {
    code: 'BILLING_CANCEL',
    name: 'Cancelar Facturas',
    description: 'Permite cancelar facturas timbradas',
    module: 'BILLING'
  },
  {
    code: 'BILLING_VIEW_XML',
    name: 'Ver XML de Facturas',
    description: 'Permite descargar el XML de facturas timbradas',
    module: 'BILLING'
  },
  {
    code: 'BILLING_VIEW_PDF',
    name: 'Ver PDF de Facturas',
    description: 'Permite descargar el PDF de facturas timbradas',
    module: 'BILLING'
  },
  {
    code: 'BILLING_MANAGE_EMITTERS',
    name: 'Gestionar Emisores',
    description: 'Permite crear, editar y configurar emisores fiscales',
    module: 'BILLING'
  },
  {
    code: 'BILLING_MANAGE_TEMPLATES',
    name: 'Gestionar Plantillas',
    description: 'Permite crear, editar y configurar plantillas de factura',
    module: 'BILLING'
  },
  {
    code: 'BILLING_MANAGE_CONFIG',
    name: 'Gestionar Configuración',
    description: 'Permite modificar la configuración de facturación',
    module: 'BILLING'
  }
];

// Función helper para agrupar permisos por módulo
export const getPermissionsByModule = (): PermissionModule[] => {
  const moduleMap = new Map<string, Permission[]>();

  PERMISSIONS_CONFIG.forEach(permission => {
    if (!moduleMap.has(permission.module)) {
      moduleMap.set(permission.module, []);
    }
    moduleMap.get(permission.module)!.push(permission);
  });

  return Array.from(moduleMap.entries()).map(([module, permissions]) => ({
    module,
    permissions
  }));
};

// Función helper para obtener permisos de un módulo específico
export const getPermissionsByModuleName = (moduleName: string): Permission[] => {
  return PERMISSIONS_CONFIG.filter(permission => permission.module === moduleName);
};

// Función helper para obtener todos los módulos únicos
export const getModuleNames = (): string[] => {
  return [...new Set(PERMISSIONS_CONFIG.map(permission => permission.module))];
};

// Función helper para obtener un permiso por código
export const getPermissionByCode = (code: string): Permission | undefined => {
  return PERMISSIONS_CONFIG.find(permission => permission.code === code);
};
