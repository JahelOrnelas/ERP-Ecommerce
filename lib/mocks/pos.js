// Mock data adicional para el sistema POS
export const MOCK_PRODUCTS_EXTENDED = [
  {
    id: 'p1',
    sku: '750123',
    name: 'Coca Cola 600ml',
    price: 20,
    stock: 25,
    category: 'Bebidas',
    prices: [
      { id: 'retail', type: 'Menudeo', amount: 20 },
      { id: 'wholesale', type: 'Mayoreo', amount: 18 }
    ]
  },
  {
    id: 'p2',
    sku: '750456',
    name: 'Sabritas Original',
    price: 18,
    stock: 40,
    category: 'Botanas',
    prices: [
      { id: 'retail', type: 'Menudeo', amount: 18 }
    ]
  },
  {
    id: 'p3',
    sku: '750789',
    name: 'Galletas Marías',
    price: 15,
    stock: 32,
    category: 'Dulces',
    prices: [
      { id: 'retail', type: 'Menudeo', amount: 15 },
      { id: 'wholesale', type: 'Mayoreo', amount: 13 }
    ]
  },
  {
    id: 'p4',
    sku: '750101',
    name: 'Agua Bonafont 1L',
    price: 12,
    stock: 50,
    category: 'Bebidas',
    prices: [
      { id: 'retail', type: 'Menudeo', amount: 12 },
      { id: 'wholesale', type: 'Mayoreo', amount: 10 }
    ]
  },
  {
    id: 'p5',
    sku: '750202',
    name: 'Pan Bimbo Blanco',
    price: 35,
    stock: 15,
    category: 'Panadería',
    prices: [
      { id: 'retail', type: 'Menudeo', amount: 35 }
    ]
  },
  {
    id: 'p6',
    sku: 'MED001',
    name: 'Paracetamol 500mg',
    price: 25,
    stock: 100,
    category: 'Medicamentos',
    prices: [
      { id: 'retail', type: 'Público', amount: 25 },
      { id: 'wholesale', type: 'Mayoreo', amount: 20 },
      { id: 'pharmacy', type: 'Farmacia', amount: 22 }
    ]
  },
  {
    id: 'p7',
    sku: 'LEC001',
    name: 'Leche Lala 1L',
    price: 28,
    stock: 30,
    category: 'Lácteos',
    prices: [
      { id: 'retail', type: 'Menudeo', amount: 28 },
      { id: 'wholesale', type: 'Mayoreo', amount: 25 }
    ]
  },
  {
    id: 'p8',
    sku: 'HUE001',
    name: 'Huevos Rancho San Juan',
    price: 45,
    stock: 20,
    category: 'Lácteos',
    prices: [
      { id: 'retail', type: 'Menudeo', amount: 45 },
      { id: 'wholesale', type: 'Mayoreo', amount: 42 }
    ]
  }
];

export const MOCK_CUSTOMERS_EXTENDED = [
  { id: 'c1', name: 'Cliente General', email: '', phone: '', points: 0 },
  { id: 'c2', name: 'María González', email: 'maria@email.com', phone: '555-0123', points: 150 },
  { id: 'c3', name: 'Juan Pérez', email: 'juan@email.com', phone: '555-0456', points: 75 },
  { id: 'c4', name: 'Ana López', email: 'ana@email.com', phone: '555-0789', points: 200 },
  { id: 'c5', name: 'Carlos Ruiz', email: 'carlos@email.com', phone: '555-0321', points: 50 },
  { id: 'c6', name: 'Laura Martínez', email: 'laura@email.com', phone: '555-0654', points: 300 }
];

export const MOCK_PAYMENT_METHODS = [
  { id: 'cash', label: 'Efectivo', enabled: true, icon: '💰' },
  { id: 'card', label: 'Tarjeta', enabled: true, icon: '💳' },
  { id: 'transfer', label: 'Transferencia', enabled: true, icon: '🏦' },
  { id: 'points', label: 'Puntos', enabled: true, icon: '⭐' }
];

export const MOCK_CASH_SESSIONS = [
  {
    id: 1,
    startTime: new Date().toISOString(),
    endTime: null,
    initialAmount: 1000,
    finalAmount: null,
    movements: [],
    isOpen: true
  }
];

export const MOCK_PRINTER_CONFIG = {
  enabled: false,
  type: 'thermal',
  width: 58,
  name: 'POS-58mm',
  autoPrint: false
};

export const MOCK_TRANSACTIONS = [
  {
    id: 'TXN001',
    id_temporal: 'temp_txn_001',
    customer: MOCK_CUSTOMERS_EXTENDED[1],
    items: [
      {
        product: MOCK_PRODUCTS_EXTENDED[0],
        quantity: 2,
        price: 20,
        total: 40
      }
    ],
    subtotal: 40,
    discount: 0,
    tip: 0,
    total: 40,
    paymentMethod: 'cash',
    paidAmount: 40,
    change: 0,
    createdAt: new Date().toISOString(),
    status: 'completed'
  }
];

// Configuración de puntos
export const POINTS_CONFIG = {
  pointsPerPeso: 1, // 1 punto por cada peso gastado
  pesoPerPoint: 0.01, // 1 peso por cada 100 puntos
  minRedemption: 100, // Mínimo 100 puntos para canjear
  maxRedemptionPercent: 50 // Máximo 50% del total se puede pagar con puntos
};

// Métodos de pago extendidos
export const PAYMENT_METHODS_EXTENDED = [
  { id: 'cash', label: 'Efectivo', enabled: true, icon: '💰', requiresChange: true },
  { id: 'card', label: 'Tarjeta', enabled: true, icon: '💳', requiresChange: false },
  { id: 'transfer', label: 'Transferencia', enabled: true, icon: '🏦', requiresChange: false },
  { id: 'points', label: 'Puntos', enabled: true, icon: '⭐', requiresChange: false },
  { id: 'mixed', label: 'Mixto', enabled: true, icon: '🔀', requiresChange: true }
];
