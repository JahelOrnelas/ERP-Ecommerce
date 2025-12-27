// Datos mock para pedidos - Simulación de datos reales
export const mockOrders = [
  {
    id: 'ORD-001',
    tenantId: 'tenant-1',
    orderNumber: 'ORD-001',
    source: 'ONLINE',
    status: 'PENDING',
    customerName: 'María González',
    customerEmail: 'maria.gonzalez@email.com',
    customerPhone: '+52 55 1234 5678',
    customerAddress: 'Av. Insurgentes Sur 123, Col. Roma Norte, CDMX',
    customerId: 'CUST-001',
    subtotal: 1250.00,
    tax: 200.00,
    total: 1450.00,
    notes: 'Entregar en horario de oficina',
    branchId: 'BR-001',
    createdAt: new Date('2024-01-15T10:30:00Z'),
    updatedAt: new Date('2024-01-15T10:30:00Z'),
    orderItems: [
      {
        id: 'ITEM-001',
        productId: 'PROD-001',
        qty: 2,
        price: 500.00,
        total: 1000.00,
        product: {
          id: 'PROD-001',
          name: 'Laptop Dell Inspiron 15',
          sku: 'DELL-INS15-001',
          imageUrl: '/uploads/laptop-dell.jpg'
        }
      },
      {
        id: 'ITEM-002',
        productId: 'PROD-002',
        qty: 1,
        price: 250.00,
        total: 250.00,
        product: {
          id: 'PROD-002',
          name: 'Mouse Inalámbrico Logitech',
          sku: 'LOG-MOUSE-001',
          imageUrl: '/uploads/mouse-logitech.jpg'
        }
      }
    ],
    customer: {
      id: 'CUST-001',
      name: 'María González',
      email: 'maria.gonzalez@email.com',
      phone: '+52 55 1234 5678'
    },
    branch: {
      id: 'BR-001',
      name: 'Sucursal Centro',
      code: 'CENTRO'
    },
    statusHistory: [
      {
        id: 'HIST-001',
        status: 'PENDING',
        timestamp: new Date('2024-01-15T10:30:00Z'),
        userId: 'USER-001',
        userName: 'Sistema',
        notes: 'Pedido creado automáticamente'
      }
    ]
  },
  {
    id: 'ORD-002',
    tenantId: 'tenant-1',
    orderNumber: 'ORD-002',
    source: 'POS',
    status: 'CONFIRMED',
    customerName: 'Carlos Rodríguez',
    customerEmail: 'carlos.rodriguez@email.com',
    customerPhone: '+52 55 9876 5432',
    customerAddress: 'Calle Reforma 456, Col. Juárez, CDMX',
    customerId: 'CUST-002',
    subtotal: 800.00,
    tax: 128.00,
    total: 928.00,
    notes: 'Cliente frecuente - aplicar descuento',
    branchId: 'BR-001',
    createdAt: new Date('2024-01-15T09:15:00Z'),
    updatedAt: new Date('2024-01-15T11:45:00Z'),
    orderItems: [
      {
        id: 'ITEM-003',
        productId: 'PROD-003',
        qty: 1,
        price: 800.00,
        total: 800.00,
        product: {
          id: 'PROD-003',
          name: 'Monitor Samsung 24"',
          sku: 'SAM-MON24-001',
          imageUrl: '/uploads/monitor-samsung.jpg'
        }
      }
    ],
    customer: {
      id: 'CUST-002',
      name: 'Carlos Rodríguez',
      email: 'carlos.rodriguez@email.com',
      phone: '+52 55 9876 5432'
    },
    branch: {
      id: 'BR-001',
      name: 'Sucursal Centro',
      code: 'CENTRO'
    },
    statusHistory: [
      {
        id: 'HIST-002',
        status: 'PENDING',
        timestamp: new Date('2024-01-15T09:15:00Z'),
        userId: 'USER-002',
        userName: 'Ana Martínez',
        notes: 'Pedido creado en POS'
      },
      {
        id: 'HIST-003',
        status: 'CONFIRMED',
        timestamp: new Date('2024-01-15T11:45:00Z'),
        userId: 'USER-001',
        userName: 'Luis García',
        notes: 'Pedido confirmado y procesado'
      }
    ]
  },
  {
    id: 'ORD-003',
    tenantId: 'tenant-1',
    orderNumber: 'ORD-003',
    source: 'ONLINE',
    status: 'PREPARING',
    customerName: 'Laura Sánchez',
    customerEmail: 'laura.sanchez@email.com',
    customerPhone: '+52 55 5555 1234',
    customerAddress: 'Av. Chapultepec 789, Col. Condesa, CDMX',
    customerId: 'CUST-003',
    subtotal: 2100.00,
    tax: 336.00,
    total: 2436.00,
    notes: 'Urgente - entregar hoy',
    branchId: 'BR-002',
    createdAt: new Date('2024-01-14T16:20:00Z'),
    updatedAt: new Date('2024-01-15T08:30:00Z'),
    orderItems: [
      {
        id: 'ITEM-004',
        productId: 'PROD-004',
        qty: 1,
        price: 1500.00,
        total: 1500.00,
        product: {
          id: 'PROD-004',
          name: 'MacBook Air M2',
          sku: 'APPLE-MBA-M2-001',
          imageUrl: '/uploads/macbook-air.jpg'
        }
      },
      {
        id: 'ITEM-005',
        productId: 'PROD-005',
        qty: 1,
        price: 600.00,
        total: 600.00,
        product: {
          id: 'PROD-005',
          name: 'Teclado Magic Keyboard',
          sku: 'APPLE-KB-MAGIC-001',
          imageUrl: '/uploads/magic-keyboard.jpg'
        }
      }
    ],
    customer: {
      id: 'CUST-003',
      name: 'Laura Sánchez',
      email: 'laura.sanchez@email.com',
      phone: '+52 55 5555 1234'
    },
    branch: {
      id: 'BR-002',
      name: 'Sucursal Polanco',
      code: 'POLANCO'
    },
    statusHistory: [
      {
        id: 'HIST-004',
        status: 'PENDING',
        timestamp: new Date('2024-01-14T16:20:00Z'),
        userId: 'USER-001',
        userName: 'Sistema',
        notes: 'Pedido creado automáticamente'
      },
      {
        id: 'HIST-005',
        status: 'CONFIRMED',
        timestamp: new Date('2024-01-14T17:45:00Z'),
        userId: 'USER-003',
        userName: 'Roberto López',
        notes: 'Pedido confirmado - cliente frecuente'
      },
      {
        id: 'HIST-006',
        status: 'PREPARING',
        timestamp: new Date('2024-01-15T08:30:00Z'),
        userId: 'USER-004',
        userName: 'Patricia Vega',
        notes: 'Iniciando preparación del pedido'
      }
    ]
  },
  {
    id: 'ORD-004',
    tenantId: 'tenant-1',
    orderNumber: 'ORD-004',
    source: 'POS',
    status: 'READY',
    customerName: 'Miguel Torres',
    customerEmail: 'miguel.torres@email.com',
    customerPhone: '+52 55 7777 8888',
    customerAddress: 'Calle Insurgentes 321, Col. Del Valle, CDMX',
    customerId: 'CUST-004',
    subtotal: 450.00,
    tax: 72.00,
    total: 522.00,
    notes: 'Retiro en tienda',
    branchId: 'BR-001',
    createdAt: new Date('2024-01-15T12:00:00Z'),
    updatedAt: new Date('2024-01-15T14:15:00Z'),
    orderItems: [
      {
        id: 'ITEM-006',
        productId: 'PROD-006',
        qty: 3,
        price: 150.00,
        total: 450.00,
        product: {
          id: 'PROD-006',
          name: 'Cable USB-C 2m',
          sku: 'CABLE-USB-C-2M',
          imageUrl: '/uploads/cable-usbc.jpg'
        }
      }
    ],
    customer: {
      id: 'CUST-004',
      name: 'Miguel Torres',
      email: 'miguel.torres@email.com',
      phone: '+52 55 7777 8888'
    },
    branch: {
      id: 'BR-001',
      name: 'Sucursal Centro',
      code: 'CENTRO'
    },
    statusHistory: [
      {
        id: 'HIST-007',
        status: 'PENDING',
        timestamp: new Date('2024-01-15T12:00:00Z'),
        userId: 'USER-005',
        userName: 'Fernando Ruiz',
        notes: 'Pedido creado en POS'
      },
      {
        id: 'HIST-008',
        status: 'CONFIRMED',
        timestamp: new Date('2024-01-15T12:05:00Z'),
        userId: 'USER-005',
        userName: 'Fernando Ruiz',
        notes: 'Pedido confirmado inmediatamente'
      },
      {
        id: 'HIST-009',
        status: 'PREPARING',
        timestamp: new Date('2024-01-15T12:10:00Z'),
        userId: 'USER-006',
        userName: 'Carmen Díaz',
        notes: 'Preparando productos'
      },
      {
        id: 'HIST-010',
        status: 'READY',
        timestamp: new Date('2024-01-15T14:15:00Z'),
        userId: 'USER-006',
        userName: 'Carmen Díaz',
        notes: 'Pedido listo para retiro'
      }
    ]
  },
  {
    id: 'ORD-005',
    tenantId: 'tenant-1',
    orderNumber: 'ORD-005',
    source: 'ONLINE',
    status: 'DELIVERED',
    customerName: 'Isabel Morales',
    customerEmail: 'isabel.morales@email.com',
    customerPhone: '+52 55 3333 4444',
    customerAddress: 'Av. Universidad 654, Col. Coyoacán, CDMX',
    customerId: 'CUST-005',
    subtotal: 3200.00,
    tax: 512.00,
    total: 3712.00,
    notes: 'Entrega exitosa',
    branchId: 'BR-002',
    createdAt: new Date('2024-01-13T14:30:00Z'),
    updatedAt: new Date('2024-01-14T16:45:00Z'),
    orderItems: [
      {
        id: 'ITEM-007',
        productId: 'PROD-007',
        qty: 1,
        price: 3200.00,
        total: 3200.00,
        product: {
          id: 'PROD-007',
          name: 'iPad Pro 12.9" M2',
          sku: 'APPLE-IPAD-PRO-129',
          imageUrl: '/uploads/ipad-pro.jpg'
        }
      }
    ],
    customer: {
      id: 'CUST-005',
      name: 'Isabel Morales',
      email: 'isabel.morales@email.com',
      phone: '+52 55 3333 4444'
    },
    branch: {
      id: 'BR-002',
      name: 'Sucursal Polanco',
      code: 'POLANCO'
    },
    statusHistory: [
      {
        id: 'HIST-011',
        status: 'PENDING',
        timestamp: new Date('2024-01-13T14:30:00Z'),
        userId: 'USER-001',
        userName: 'Sistema',
        notes: 'Pedido creado automáticamente'
      },
      {
        id: 'HIST-012',
        status: 'CONFIRMED',
        timestamp: new Date('2024-01-13T15:00:00Z'),
        userId: 'USER-003',
        userName: 'Roberto López',
        notes: 'Pedido confirmado'
      },
      {
        id: 'HIST-013',
        status: 'PREPARING',
        timestamp: new Date('2024-01-13T16:00:00Z'),
        userId: 'USER-007',
        userName: 'Alejandra Castro',
        notes: 'Iniciando preparación'
      },
      {
        id: 'HIST-014',
        status: 'READY',
        timestamp: new Date('2024-01-14T10:00:00Z'),
        userId: 'USER-007',
        userName: 'Alejandra Castro',
        notes: 'Pedido listo para entrega'
      },
      {
        id: 'HIST-015',
        status: 'DELIVERED',
        timestamp: new Date('2024-01-14T16:45:00Z'),
        userId: 'USER-008',
        userName: 'Diego Herrera',
        notes: 'Entregado exitosamente al cliente'
      }
    ]
  },
  {
    id: 'ORD-006',
    tenantId: 'tenant-1',
    orderNumber: 'ORD-006',
    source: 'POS',
    status: 'CANCELLED',
    customerName: 'Pedro Jiménez',
    customerEmail: 'pedro.jimenez@email.com',
    customerPhone: '+52 55 1111 2222',
    customerAddress: 'Calle Roma 987, Col. Roma Sur, CDMX',
    customerId: 'CUST-006',
    subtotal: 1800.00,
    tax: 288.00,
    total: 2088.00,
    notes: 'Cancelado por cliente - cambio de opinión',
    branchId: 'BR-001',
    createdAt: new Date('2024-01-12T11:00:00Z'),
    updatedAt: new Date('2024-01-12T15:30:00Z'),
    orderItems: [
      {
        id: 'ITEM-008',
        productId: 'PROD-008',
        qty: 1,
        price: 1800.00,
        total: 1800.00,
        product: {
          id: 'PROD-008',
          name: 'Surface Pro 9',
          sku: 'MS-SURFACE-PRO9',
          imageUrl: '/uploads/surface-pro.jpg'
        }
      }
    ],
    customer: {
      id: 'CUST-006',
      name: 'Pedro Jiménez',
      email: 'pedro.jimenez@email.com',
      phone: '+52 55 1111 2222'
    },
    branch: {
      id: 'BR-001',
      name: 'Sucursal Centro',
      code: 'CENTRO'
    },
    statusHistory: [
      {
        id: 'HIST-016',
        status: 'PENDING',
        timestamp: new Date('2024-01-12T11:00:00Z'),
        userId: 'USER-009',
        userName: 'Sofía Mendoza',
        notes: 'Pedido creado en POS'
      },
      {
        id: 'HIST-017',
        status: 'CONFIRMED',
        timestamp: new Date('2024-01-12T11:15:00Z'),
        userId: 'USER-009',
        userName: 'Sofía Mendoza',
        notes: 'Pedido confirmado'
      },
      {
        id: 'HIST-018',
        status: 'CANCELLED',
        timestamp: new Date('2024-01-12T15:30:00Z'),
        userId: 'USER-009',
        userName: 'Sofía Mendoza',
        notes: 'Cancelado por solicitud del cliente'
      }
    ]
  }
];

// Función helper para obtener pedidos por estado
export const getOrdersByStatus = (status) => {
  return mockOrders.filter(order => order.status === status);
};

// Función helper para obtener pedidos por tipo
export const getOrdersBySource = (source) => {
  return mockOrders.filter(order => order.source === source);
};

// Función helper para obtener un pedido por ID
export const getOrderById = (id) => {
  return mockOrders.find(order => order.id === id);
};

// Función helper para obtener estadísticas
export const getOrderStats = () => {
  const total = mockOrders.length;
  const pending = mockOrders.filter(o => o.status === 'PENDING').length;
  const confirmed = mockOrders.filter(o => o.status === 'CONFIRMED').length;
  const preparing = mockOrders.filter(o => o.status === 'PREPARING').length;
  const ready = mockOrders.filter(o => o.status === 'READY').length;
  const delivered = mockOrders.filter(o => o.status === 'DELIVERED').length;
  const cancelled = mockOrders.filter(o => o.status === 'CANCELLED').length;
  const online = mockOrders.filter(o => o.source === 'ONLINE').length;
  const pos = mockOrders.filter(o => o.source === 'POS').length;

  return {
    total,
    pending,
    confirmed,
    preparing,
    ready,
    delivered,
    cancelled,
    online,
    pos
  };
};
