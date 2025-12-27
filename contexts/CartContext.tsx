'use client';

import React, { createContext, useContext, useReducer, useEffect } from 'react';
import { Cart, CartItem, CartContextType } from '@/types/cart';

// Estado inicial del carrito
const initialCart: Cart = {
  items: [],
  totalItems: 0,
  totalAmount: 0,
  lastUpdated: new Date()
};

// Tipos de acciones del reducer
type CartAction =
  | { type: 'ADD_TO_CART'; payload: { product: any; quantity?: number; adjustQuantity?: boolean } }
  | { type: 'REMOVE_FROM_CART'; payload: { productId: string } }
  | { type: 'UPDATE_QUANTITY'; payload: { productId: string; quantity: number; adjustQuantity?: boolean } }
  | { type: 'CLEAR_CART' }
  | { type: 'LOAD_CART'; payload: { cart: Cart } }
  | { type: 'TOGGLE_CART' }
  | { type: 'CLOSE_CART' }
  | { type: 'STOCK_EXCEEDED'; payload: { productId: string; availableStock: number; requestedQuantity: number } };

// Estado del contexto
interface CartState {
  cart: Cart;
  isCartOpen: boolean;
}

const initialState: CartState = {
  cart: initialCart,
  isCartOpen: false
};

// Reducer del carrito
function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case 'ADD_TO_CART': {
      const { product, quantity = 1, adjustQuantity = true } = action.payload;
      const existingItem = state.cart.items.find(item => item.productId === product.id);

      // Validar stock disponible si está disponible en el producto
      const availableStock = product.availableStock ?? product.stock ?? Infinity;
      let finalQuantity = quantity;
      let stockExceeded = false;

      if (existingItem) {
        const newTotalQuantity = existingItem.quantity + quantity;
        if (availableStock !== Infinity && newTotalQuantity > availableStock) {
          stockExceeded = true;
          finalQuantity = adjustQuantity 
            ? Math.max(0, availableStock - existingItem.quantity)
            : quantity;
        }
      } else {
        if (availableStock !== Infinity && quantity > availableStock) {
          stockExceeded = true;
          finalQuantity = adjustQuantity ? availableStock : quantity;
        }
      }

      // Si no hay stock disponible, no agregar
      if (finalQuantity <= 0 && availableStock !== Infinity) {
        return state; // No hacer cambios si no hay stock
      }

      let newItems: CartItem[];

      if (existingItem) {
        // Si el producto ya existe, actualizar cantidad y asegurar que tenga las imágenes más recientes
        const firstImage = product.productImages && product.productImages.length > 0
          ? product.productImages[0].imageUrl
          : product.imageUrl;

        newItems = state.cart.items.map(item =>
          item.productId === product.id
            ? {
                ...item,
                quantity: item.quantity + finalQuantity,
                availableStock: availableStock !== Infinity ? availableStock : item.availableStock,
                // Actualizar imágenes si están disponibles
                imageUrl: firstImage || item.imageUrl,
                productImages: product.productImages || item.productImages || []
              }
            : item
        );
      } else {
        // Si es un producto nuevo, agregarlo
        // Obtener la primera imagen disponible
        const firstImage = product.productImages && product.productImages.length > 0
          ? product.productImages[0].imageUrl
          : product.imageUrl;

        const newItem: CartItem = {
          id: `${product.id}-${Date.now()}`,
          productId: product.id,
          name: product.name,
          sku: product.sku,
          price: product.price || 0,
          imageUrl: firstImage || product.imageUrl || null,
          productImages: product.productImages || (firstImage ? [{
            id: `temp-${product.id}`,
            imageUrl: firstImage,
            position: 0
          }] : []),
          quantity: finalQuantity,
          availableStock: availableStock !== Infinity ? availableStock : undefined,
          category: product.category ? {
            id: product.category.id,
            name: product.category.name
          } : undefined,
          characteristics: product.characteristics,
          addedAt: new Date()
        };
        newItems = [...state.cart.items, newItem];
      }

      // Mostrar advertencia si se excedió el stock
      if (stockExceeded && adjustQuantity && typeof window !== 'undefined') {
        console.warn(`Stock insuficiente para ${product.name}. Cantidad ajustada a ${finalQuantity}.`);
        // Usar alert temporalmente, se puede mejorar con ToastContext
        if (window.confirm) {
          setTimeout(() => {
            alert(`Stock insuficiente para ${product.name}. Se agregaron ${finalQuantity} unidades (disponible: ${availableStock}).`);
          }, 100);
        }
      }

      const totalItems = newItems.reduce((sum, item) => sum + item.quantity, 0);
      const totalAmount = newItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);

      return {
        ...state,
        cart: {
          items: newItems,
          totalItems,
          totalAmount,
          lastUpdated: new Date()
        }
      };
    }

    case 'REMOVE_FROM_CART': {
      const newItems = state.cart.items.filter(item => item.productId !== action.payload.productId);
      const totalItems = newItems.reduce((sum, item) => sum + item.quantity, 0);
      const totalAmount = newItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);

      return {
        ...state,
        cart: {
          items: newItems,
          totalItems,
          totalAmount,
          lastUpdated: new Date()
        }
      };
    }

    case 'UPDATE_QUANTITY': {
      const { productId, quantity, adjustQuantity = true } = action.payload;

      if (quantity <= 0) {
        // Si la cantidad es 0 o menor, remover el item
        return cartReducer(state, { type: 'REMOVE_FROM_CART', payload: { productId } });
      }

      const item = state.cart.items.find(item => item.productId === productId);
      if (!item) {
        return state;
      }

      // Validar stock disponible si está disponible
      const availableStock = item.availableStock ?? Infinity;
      let finalQuantity = quantity;
      let stockExceeded = false;

      if (availableStock !== Infinity && quantity > availableStock) {
        stockExceeded = true;
        finalQuantity = adjustQuantity ? availableStock : quantity;
      }

      // Si no hay stock disponible, no permitir actualizar
      if (finalQuantity <= 0 && availableStock !== Infinity) {
        return state;
      }

      const newItems = state.cart.items.map(item =>
        item.productId === productId
          ? { ...item, quantity: finalQuantity }
          : item
      );

      // Mostrar advertencia si se excedió el stock
      if (stockExceeded && adjustQuantity && typeof window !== 'undefined' && item) {
        console.warn(`Stock insuficiente para ${item.name}. Cantidad ajustada a ${finalQuantity}.`);
        if (window.confirm) {
          setTimeout(() => {
            alert(`Stock insuficiente para ${item.name}. Cantidad ajustada a ${finalQuantity} (disponible: ${availableStock}).`);
          }, 100);
        }
      }

      const totalItems = newItems.reduce((sum, item) => sum + item.quantity, 0);
      const totalAmount = newItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);

      return {
        ...state,
        cart: {
          items: newItems,
          totalItems,
          totalAmount,
          lastUpdated: new Date()
        }
      };
    }

    case 'CLEAR_CART':
      return {
        ...state,
        cart: initialCart
      };

    case 'LOAD_CART':
      return {
        ...state,
        cart: action.payload.cart
      };

    case 'TOGGLE_CART':
      return {
        ...state,
        isCartOpen: !state.isCartOpen
      };

    case 'CLOSE_CART':
      return {
        ...state,
        isCartOpen: false
      };

    default:
      return state;
  }
}

// Crear contexto
const CartContext = createContext<CartContextType | undefined>(undefined);

// Provider del carrito
export function CartProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(cartReducer, initialState);

  // Cargar carrito desde localStorage al inicializar
  useEffect(() => {
    const loadCartFromStorage = () => {
      try {
        const savedCart = localStorage.getItem('cart');
        if (savedCart) {
          const parsedCart = JSON.parse(savedCart);
          // Verificar que el carrito tenga la estructura correcta
          if (parsedCart && Array.isArray(parsedCart.items)) {
            // Convertir fechas de string a Date y asegurar productImages
            parsedCart.lastUpdated = new Date(parsedCart.lastUpdated);
            parsedCart.items.forEach((item: CartItem) => {
              item.addedAt = new Date(item.addedAt);
              // Asegurar que productImages existe y es un array
              if (!item.productImages) {
                item.productImages = [];
              }
              // Si no hay imageUrl pero hay productImages, usar la primera
              if (!item.imageUrl && item.productImages.length > 0) {
                item.imageUrl = item.productImages[0].imageUrl;
              }
            });
            dispatch({ type: 'LOAD_CART', payload: { cart: parsedCart } });
          }
        }
      } catch (error) {
        console.warn('Error loading cart from localStorage:', error);
        // Si hay error, limpiar el localStorage corrupto
        try {
          localStorage.removeItem('cart');
        } catch (e) {
          console.warn('Error clearing corrupted cart from localStorage:', e);
        }
      }
    };

    // Cargar inmediatamente
    loadCartFromStorage();

    // También escuchar cambios en localStorage desde otras pestañas
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'cart' && e.newValue) {
        try {
          const parsedCart = JSON.parse(e.newValue);
          if (parsedCart && Array.isArray(parsedCart.items)) {
            parsedCart.lastUpdated = new Date(parsedCart.lastUpdated);
            parsedCart.items.forEach((item: CartItem) => {
              item.addedAt = new Date(item.addedAt);
              // Asegurar que productImages existe y es un array
              if (!item.productImages) {
                item.productImages = [];
              }
              // Si no hay imageUrl pero hay productImages, usar la primera
              if (!item.imageUrl && item.productImages.length > 0) {
                item.imageUrl = item.productImages[0].imageUrl;
              }
            });
            dispatch({ type: 'LOAD_CART', payload: { cart: parsedCart } });
          }
        } catch (error) {
          console.warn('Error loading cart from storage event:', error);
        }
      }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  // Guardar carrito en localStorage cuando cambie
  useEffect(() => {
    try {
      localStorage.setItem('cart', JSON.stringify(state.cart));
    } catch (error) {
      console.warn('Error saving cart to localStorage:', error);
    }
  }, [state.cart]);

  // Función helper para registrar actividades del carrito
  const recordCartActivity = async (activityType: 'PRODUCT_ADDED_TO_CART' | 'PRODUCT_REMOVED_FROM_CART', productId: string) => {
    try {
      const response = await fetch('/api/catalog/customer/activities', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          activityType,
          productId,
        }),
      });

      // Si no está autenticado o hay error, guardar en localStorage
      if (!response.ok) {
        const { saveActivityToLocalStorage } = await import('@/lib/catalog/localStorage-activities');
        saveActivityToLocalStorage({
          activityType,
          productId,
        });
      }
    } catch (error) {
      // Si falla (cliente no autenticado o error de red), guardar en localStorage
      const { saveActivityToLocalStorage } = await import('@/lib/catalog/localStorage-activities');
      saveActivityToLocalStorage({
        activityType,
        productId,
      });
    }
  };

  // Funciones del contexto
  const addToCart = (product: any, quantity: number = 1) => {
    dispatch({ type: 'ADD_TO_CART', payload: { product, quantity } });
    // Registrar actividad (asíncrono, no bloquea)
    recordCartActivity('PRODUCT_ADDED_TO_CART', product.id);
  };

  const removeFromCart = (productId: string) => {
    dispatch({ type: 'REMOVE_FROM_CART', payload: { productId } });
    // Registrar actividad (asíncrono, no bloquea)
    recordCartActivity('PRODUCT_REMOVED_FROM_CART', productId);
  };

  const updateQuantity = (productId: string, quantity: number) => {
    dispatch({ type: 'UPDATE_QUANTITY', payload: { productId, quantity } });
    // Si la cantidad llega a 0, se eliminará en el reducer, pero también registrar la actividad
    if (quantity <= 0) {
      recordCartActivity('PRODUCT_REMOVED_FROM_CART', productId);
    }
  };

  const clearCart = () => {
    dispatch({ type: 'CLEAR_CART' });
  };

  const isInCart = (productId: string): boolean => {
    return state.cart.items.some(item => item.productId === productId);
  };

  const getItemQuantity = (productId: string): number => {
    const item = state.cart.items.find(item => item.productId === productId);
    return item ? item.quantity : 0;
  };

  const toggleCart = () => {
    dispatch({ type: 'TOGGLE_CART' });
  };

  const closeCart = () => {
    dispatch({ type: 'CLOSE_CART' });
  };

  const adjustCartForStock = (stockErrors: Array<{ productId: string; available: number }>) => {
    stockErrors.forEach(({ productId, available }) => {
      const item = state.cart.items.find(item => item.productId === productId);
      if (item) {
        if (available <= 0) {
          // Si no hay stock disponible, eliminar el producto del carrito
          removeFromCart(productId);
        } else if (item.quantity > available) {
          // Si la cantidad solicitada excede el stock disponible, ajustar a la cantidad disponible
          updateQuantity(productId, available);
        }
      }
    });
  };

  const value: CartContextType = {
    cart: state.cart,
    addToCart,
    removeFromCart,
    updateQuantity,
    clearCart,
    isInCart,
    getItemQuantity,
    isCartOpen: state.isCartOpen,
    toggleCart,
    closeCart,
    adjustCartForStock
  };

  return (
    <CartContext.Provider value={value}>
      {children}
    </CartContext.Provider>
  );
}

// Hook para usar el carrito
export function useCart() {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}
