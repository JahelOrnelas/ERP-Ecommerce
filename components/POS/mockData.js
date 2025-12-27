// Mock data para el POS
export const mockProducts = [
  {
    id: 'p1',
    sku: '750123',
    name: 'Coca Cola 600ml',
    price: 20,
    stock: 25,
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
    prices: [
      { id: 'retail', type: 'Público', amount: 25 },
      { id: 'wholesale', type: 'Mayoreo', amount: 20 },
      { id: 'pharmacy', type: 'Farmacia', amount: 22 }
    ]
  }
];

export const mockCustomers = [
  { id: 'c1', name: 'Cliente General', email: '', phone: '' },
  { id: 'c2', name: 'María González', email: 'maria@email.com', phone: '555-0123' },
  { id: 'c3', name: 'Juan Pérez', email: 'juan@email.com', phone: '555-0456' },
  { id: 'c4', name: 'Ana López', email: 'ana@email.com', phone: '555-0789' }
];

export const paymentMethods = [
  { id: 'cash', label: 'Efectivo', enabled: true },
  { id: 'card', label: 'Tarjeta', enabled: false },
  { id: 'transfer', label: 'Transferencia', enabled: false }
];