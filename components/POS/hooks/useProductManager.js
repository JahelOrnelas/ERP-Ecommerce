import { useState, useCallback, useEffect, useMemo } from 'react';
import { useSSEProducts } from '../../../hooks/useSSEProducts';
import { useUser } from '../../../contexts/UserContext';

export const useProductManager = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const { user, activeBranch } = useUser();

  // Obtener productos desde la API real con SSE
  const {
    products: productosAPI,
    loading: loadingProducts,
    error: errorProducts,
    getProductStock,
    getProductPrice,
    refetch,
    isConnected: isSSEConnected,
  } = useSSEProducts({
    isActive: true,
  });

  // Transformar productos de la API a formato esperado por el POS
  // Usar useMemo para recalcular cuando cambie la sucursal activa o los productos
  const filteredProducts = useMemo(() => {
    return productosAPI
      .filter(producto => {
        // Filtrar por término de búsqueda si existe
        if (!searchTerm) return true;

        const term = searchTerm.toLowerCase();
        return (
          producto.name.toLowerCase().includes(term) ||
          producto.sku.toLowerCase().includes(term) ||
          (producto.barcode && producto.barcode.toLowerCase().includes(term))
        );
      })
      .map(producto => {
        // Obtener stock de la sucursal activa directamente
        const branchId = activeBranch?.id || null;
        const stock = getProductStock(producto, branchId);
        const defaultPrice = getProductPrice(producto);

        // Mapear precios a formato del POS (validar que exista y sea array)
        // La API devuelve "prices", no "productPrices"
        const pricesList = producto.prices || producto.productPrices || [];
        const prices = (pricesList && Array.isArray(pricesList))
          ? pricesList
            .filter(pp => pp && pp.priceList && pp.price !== undefined && pp.price !== null)
            .map(pp => ({
              id: pp.priceList.id,
              amount: typeof pp.price === 'number'
                ? pp.price
                : parseFloat(pp.price.toString() || '0'),
              label: pp.priceList.name || 'Público'
            }))
          : [];

        // Obtener apartado del producto si está disponible
        // getProductStock devuelve el stock total de la BD, no el disponible
        const apartado = producto.apartado || 0;
        const stockTotalNum = typeof stock === 'number' ? stock : (parseFloat(stock) || 0);
        const apartadoNum = typeof apartado === 'number' ? apartado : (parseFloat(apartado) || 0);
        const stockTotal = stockTotalNum; // El stock que viene es el total
        const stockDisponible = Math.max(0, stockTotalNum - apartadoNum); // Stock disponible = total - apartados

        return {
          id: producto.id,
          idTemporal: producto.id,
          name: producto.name,
          sku: producto.sku,
          barcode: producto.barcode,
          price: defaultPrice,
          stock: stockDisponible, // Stock disponible (total - apartados)
          stockTotal: stockTotal, // Stock total de la BD
          stockApartados: apartadoNum, // Cantidad apartada
          prices: prices.length > 0 ? prices : [{ id: 'default', amount: defaultPrice, label: 'Público' }],
          imageUrl: producto.imageUrl,
          category: producto.category,
          hasTax: producto.hasTax,
          ivaRate: producto.ivaRate,
          iepsRate: producto.iepsRate,
        };
      });
  }, [productosAPI, searchTerm, activeBranch?.id, getProductStock, getProductPrice]);

  // Función para buscar productos por código o nombre
  const searchProducts = useCallback((term) => {
    setSearchTerm(term);
  }, []);

  // Refrescar productos cuando cambie la sucursal activa del usuario
  useEffect(() => {
    if (activeBranch?.id) {
      refetch();
    }
  }, [activeBranch?.id, refetch]);

  // Función para obtener producto por ID
  const getProductById = useCallback((productId) => {
    return filteredProducts.find(p => p.id === productId);
  }, [filteredProducts]);

  // Función para obtener producto por SKU
  const getProductBySku = useCallback((sku) => {
    return filteredProducts.find(p => p.sku === sku);
  }, [filteredProducts]);

  // Función para validar stock disponible
  const validateStock = useCallback((productId, requestedQuantity) => {
    const product = getProductById(productId);
    if (!product) return { valid: false, available: 0, message: 'Producto no encontrado' };

    const available = product.stock || 0;
    if (requestedQuantity > available) {
      return {
        valid: false,
        available,
        message: `Stock insuficiente. Disponible: ${available}, Solicitado: ${requestedQuantity}`
      };
    }

    return { valid: true, available, message: 'Stock disponible' };
  }, [getProductById]);

  return {
    // Estados
    searchTerm,
    filteredProducts,
    loadingProducts,
    errorProducts,
    isSSEConnected,

    // Acciones
    setSearchTerm,
    searchProducts,
    getProductById,
    getProductBySku,
    validateStock,
    refetchProducts: refetch,

    // Datos originales (para compatibilidad)
    productos: productosAPI
  };
};
