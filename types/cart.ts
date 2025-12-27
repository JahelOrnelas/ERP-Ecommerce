export interface CartItem {
  id: string;
  productId: string;
  name: string;
  sku: string;
  price: number;
  imageUrl?: string;
  productImages?: Array<{
    id: string;
    imageUrl: string;
    position: number;
  }>;
  quantity: number;
  availableStock?: number; // Stock disponible al momento de agregar
  category?: {
    id: string;
    name: string;
  };
  characteristics?: {
    years?: Array<{ id: string; value: number }>;
    brands?: Array<{ id: string; name: string }>;
    models?: Array<{ id: string; name: string }>;
    colors?: Array<{ id: string; name: string }>;
    sizes?: Array<{ id: string; name: string }>;
  };
  addedAt: Date;
}

export interface Cart {
  items: CartItem[];
  totalItems: number;
  totalAmount: number;
  lastUpdated: Date;
}

export interface CartContextType {
  cart: Cart;
  addToCart: (product: any, quantity?: number) => void;
  removeFromCart: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
  isInCart: (productId: string) => boolean;
  getItemQuantity: (productId: string) => number;
  isCartOpen: boolean;
  toggleCart: () => void;
  closeCart: () => void;
  adjustCartForStock: (stockErrors: Array<{ productId: string; available: number }>) => void;
}
