'use client';

import React, { useMemo, useEffect, useRef } from 'react';
import { 
  ArrowLeft, 
  Package, 
  DollarSign,
  TrendingUp,
  Calendar, 
  Clock, 
  Edit,
  Trash2,
  CheckCircle,
  XCircle,
  AlertCircle,
  ShoppingCart,
  ShoppingBag,
  FileText,
  BarChart3,
  Warehouse,
  Tag,
  Image as ImageIcon,
  Weight,
  Ruler,
  Barcode,
  Globe,
  Eye,
  EyeOff,
  User,
  Activity,
  RotateCcw,
  Truck,
  ExternalLink,
  Receipt
} from 'lucide-react';
import Avatar from '../../UI/Avatar/Avatar';
import Card from '../../UI/Card/Card';
import Button from '../../UI/Button/Button';
import { useProductDetails } from '@/hooks/useProductDetails';
import { useNavigationContext } from '../../MenuLayout/context/NavigationContext';
import { useGlobalToast } from '@/contexts/ToastContext';
import ProductActionsBar from './ProductActionsBar';
import styles from './ProductDetails.module.css';

const ProductDetails = ({ productId: propProductId, onBack }) => {
  const navigation = useNavigationContext();
  const { showError, showSuccess } = useGlobalToast();
  
  // Obtener productId desde props o desde navegación
  const screenProps = navigation.getCurrentScreenProps();
  const productIdFromNav = screenProps?.productId;
  const productId = propProductId || productIdFromNav;
  
  // Usar hooks para cargar datos reales
  const { 
    product, 
    history, 
    metrics, 
    sales, 
    purchases,
    orders,
    loading, 
    error, 
    refetch 
  } = useProductDetails(productId);

  // Ref para rastrear si venimos de editar
  const previousScreenRef = useRef(null);
  const isMountedRef = useRef(false);
  
  // Obtener la pila actual para detectar cambios
  const pilaActual = navigation.obtenerPilaActual();
  const currentScreenId = pilaActual.length > 0 ? pilaActual[pilaActual.length - 1]?.id : null;

  // Detectar cuando se regresa de editar el producto
  useEffect(() => {
    if (!isMountedRef.current) {
      // Primera vez que se monta, solo guardar el estado
      isMountedRef.current = true;
      previousScreenRef.current = currentScreenId;
      return;
    }

    const previousScreenId = previousScreenRef.current;

    // Si veníamos de product-form y ahora estamos en product-details, hacer refetch
    if (previousScreenId === 'product-form' && currentScreenId === 'product-details') {
      if (productId) {
        console.log('🔄 Regresando de editar producto, haciendo refetch...');
        // Pequeño delay para asegurar que la navegación se complete
        setTimeout(() => {
          refetch();
        }, 100);
      }
    }

    // Actualizar el ref con la pantalla actual
    previousScreenRef.current = currentScreenId;
  }, [currentScreenId, productId, refetch]);

  // Escuchar eventos de actualización de productos (más robusto)
  useEffect(() => {
    if (!productId) return;

    const handleProductsUpdated = () => {
      // Verificar que estamos en la pantalla correcta
      const pila = navigation.obtenerPilaActual();
      const screenId = pila.length > 0 ? pila[pila.length - 1]?.id : null;
      
      if (screenId === 'product-details') {
        console.log('🔄 Evento productsUpdated recibido, haciendo refetch...');
        // Pequeño delay para asegurar que el evento se procese correctamente
        setTimeout(() => {
          refetch();
        }, 100);
      }
    };

    // Escuchar evento específico de producto actualizado
    const handleProductUpdated = (event) => {
      const updatedProductId = event.detail?.productId;
      
      // Si el producto actualizado es el que estamos viendo, hacer refetch
      if (updatedProductId === productId) {
        console.log('🔄 Evento productUpdated recibido para este producto, haciendo refetch...');
        setTimeout(() => {
          refetch();
        }, 100);
      }
    };

    window.addEventListener('productsUpdated', handleProductsUpdated);
    window.addEventListener('productUpdated', handleProductUpdated);

    return () => {
      window.removeEventListener('productsUpdated', handleProductsUpdated);
      window.removeEventListener('productUpdated', handleProductUpdated);
    };
  }, [productId, navigation, refetch]);

  // Función para volver a la lista usando navegación
  const handleBackToList = () => {
    if (onBack) {
      onBack();
    } else {
      // Usar navegación del contexto si no hay callback
      const pilaActual = navigation.obtenerPilaActual();
      if (pilaActual.length > 1) {
        navigation.navegarAPantalla(pilaActual.length - 2);
      } else {
        navigation.navegarAPantallaPorId('products-list');
      }
    }
  };

  // Función para formatear fecha
  const formatDate = (date) => {
    if (!date) return 'N/A';
    return new Date(date).toLocaleDateString('es-MX', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Función para formatear moneda
  const formatCurrency = (amount) => {
    if (amount === null || amount === undefined) return '$0.00';
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN'
    }).format(amount);
  };

  // Función para obtener icono de acción del historial
  const getActionIcon = (action) => {
    const icons = {
      'CREAR_PRODUCTO': CheckCircle,
      'ACTUALIZAR_PRODUCTO': Edit,
      'ACTUALIZAR_PRECIO': DollarSign,
      'ACTUALIZAR_STOCK': Warehouse,
      'CAMBIAR_ESTADO': RotateCcw,
      'ELIMINAR_PRODUCTO': XCircle,
      'CAMBIAR_CATEGORIA': Tag,
      'ACTUALIZAR_CARACTERISTICAS': BarChart3,
      'CAMBIAR_ESTADO_ONLINE': Globe,
    };
    return icons[action] || Activity;
  };

  // Función para obtener clase de marcador según acción
  const getActionMarkerClass = (action) => {
    const classes = {
      'CREAR_PRODUCTO': 'marker-success',
      'ACTUALIZAR_PRODUCTO': 'marker-info',
      'ACTUALIZAR_PRECIO': 'marker-warning',
      'ACTUALIZAR_STOCK': 'marker-info',
      'CAMBIAR_ESTADO': 'marker-warning',
      'ELIMINAR_PRODUCTO': 'marker-error',
      'CAMBIAR_CATEGORIA': 'marker-info',
      'ACTUALIZAR_CARACTERISTICAS': 'marker-info',
      'CAMBIAR_ESTADO_ONLINE': 'marker-info',
    };
    return classes[action] || 'marker-info';
  };

  // Función para obtener etiqueta de acción del historial
  const getActionLabel = (action, meta) => {
    if (action === 'ACTUALIZAR_PRECIO' && meta?.oldPrice && meta?.newPrice) {
      return `Precio: ${formatCurrency(meta.oldPrice)} → ${formatCurrency(meta.newPrice)}`;
    }
    if (action === 'ACTUALIZAR_STOCK' && meta?.oldStock !== undefined && meta?.newStock !== undefined) {
      return `Stock: ${meta.oldStock} → ${meta.newStock}`;
    }
    if (action === 'CAMBIAR_ESTADO' && meta?.changes?.isActive) {
      const oldState = meta.changes.isActive.old ? 'Activo' : 'Inactivo';
      const newState = meta.changes.isActive.new ? 'Activo' : 'Inactivo';
      return `Estado: ${oldState} → ${newState}`;
    }
    
    const actionLabels = {
      'CREAR_PRODUCTO': 'Producto creado',
      'ACTUALIZAR_PRODUCTO': 'Producto actualizado',
      'ACTUALIZAR_PRECIO': 'Precio actualizado',
      'ACTUALIZAR_STOCK': 'Stock actualizado',
      'CAMBIAR_ESTADO': 'Estado modificado',
      'ELIMINAR_PRODUCTO': 'Producto eliminado',
      'CAMBIAR_CATEGORIA': 'Categoría cambiada',
      'ACTUALIZAR_CARACTERISTICAS': 'Características actualizadas',
      'CAMBIAR_ESTADO_ONLINE': 'Estado online modificado',
    };
    return actionLabels[action] || action;
  };

  // Función para navegar a detalles de venta
  const handleViewSale = (saleId) => {
    const event = new CustomEvent('navigateToOption', {
      detail: {
        optionId: 'movements',
        screenId: 'sale-details',
        props: { saleId }
      }
    });
    window.dispatchEvent(event);
  };

  // Función para navegar a detalles de pedido
  const handleViewOrder = (orderId) => {
    const event = new CustomEvent('navigateToOption', {
      detail: {
        optionId: 'orders',
        screenId: 'order-details',
        props: { orderId }
      }
    });
    window.dispatchEvent(event);
  };

  // Función para obtener etiqueta de estado de pedido
  const getOrderStatusLabel = (status) => {
    const statusLabels = {
      'PENDING': 'Pendiente',
      'CONFIRMED': 'Confirmado',
      'PREPARING': 'Preparando',
      'READY': 'Listo',
      'DELIVERED': 'Entregado',
      'CANCELLED': 'Cancelado'
    };
    return statusLabels[status] || status;
  };

  // Función para obtener color de estado de pedido
  const getOrderStatusColor = (status) => {
    const statusColors = {
      'PENDING': 'warning',
      'CONFIRMED': 'info',
      'PREPARING': 'blue',
      'READY': 'success',
      'DELIVERED': 'success',
      'CANCELLED': 'error'
    };
    return statusColors[status] || 'gray';
  };

  // Manejar edición de producto
  const handleEditProduct = () => {
    navigation.navegarAPantallaPorId('product-form', {
      productId: product.id,
      mode: 'edit'
    });
  };

  // Manejar toggle de estado activo/inactivo
  const handleToggleActive = async (newStatus) => {
    if (!product) return;
    
    try {
      const response = await fetch(`/api/products/${product.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...product,
          isActive: newStatus,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al actualizar producto');
      }

      await refetch();
    } catch (error) {
      throw error;
    }
  };

  // Manejar eliminación de producto
  const handleDeleteProduct = async () => {
    if (!product) return;
    
    try {
      const response = await fetch(`/api/products/${product.id}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al eliminar producto');
      }

      // Navegar de vuelta a la lista después de eliminar
      handleBackToList();
    } catch (error) {
      throw error;
    }
  };

  // Loading state
  if (loading) {
    return (
      <div className={styles.container}>
        <div className={styles.skeletonHeader}>
          <div className={styles.skeletonBackButton}></div>
          <div className={styles.skeletonTitle}></div>
          <div className={styles.skeletonStatusBadge}></div>
        </div>
        <div className={styles.skeletonContent}>
          <div className={styles.skeletonCard}></div>
          <div className={styles.skeletonCard}></div>
          <div className={styles.skeletonCard}></div>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className={styles.container}>
        <div className={styles.errorContainer}>
          <AlertCircle size={48} className={styles.errorIcon} />
          <h2>Error al cargar producto</h2>
          <p>{error}</p>
          <Button onClick={handleBackToList}>
            <ArrowLeft size={18} />
            Volver a Productos
          </Button>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className={styles.container}>
        <div className={styles.errorContainer}>
          <AlertCircle size={48} className={styles.errorIcon} />
          <h2>Producto no encontrado</h2>
          <p>No se pudo encontrar el producto solicitado.</p>
          <Button onClick={handleBackToList}>
            <ArrowLeft size={18} />
            Volver a Productos
          </Button>
        </div>
      </div>
    );
  }

  // Obtener imagen principal del producto
  const mainImage = product.productImages && product.productImages.length > 0 
    ? product.productImages[0].imageUrl 
    : product.imageUrl;

  return (
    <div className={styles.container}>
      {/* Header */}
      <div className={styles.header}>
        <button onClick={handleBackToList} className={styles.backButton}>
          <ArrowLeft size={20} />
          Volver
        </button>
        <div className={styles.headerInfo}>
          <h1 className={styles.title}>{product.name}</h1>
          <div className={`${styles.statusBadge} ${product.isActive ? styles.success : styles.error}`}>
            {product.isActive ? <CheckCircle size={16} /> : <XCircle size={16} />}
            {product.isActive ? 'Activo' : 'Inactivo'}
          </div>
        </div>
      </div>

      {/* Tarjeta Principal del Producto */}
      <Card className={styles.productHeaderCard}>
        <div className={styles.productHeaderContent}>
          <Avatar
            src={mainImage}
            name={product.name}
            size="xl"
            variant="circle"
          />
          <div className={styles.productHeaderInfo}>
            <div className={styles.productNameRow}>
              <h1 className={styles.productName}>{product.name}</h1>
              {product.includeOnline && (
                <span className={styles.sourceBadge}>
                  <Globe size={12} />
                  Online
                </span>
              )}
            </div>
            <div className={styles.productMeta}>
              <div className={styles.metaItem}>
                <Barcode size={16} />
                <span><strong>SKU:</strong> {product.sku}</span>
              </div>
              {product.barcode && (
                <div className={styles.metaItem}>
                  <Barcode size={16} />
                  <span><strong>Código de Barras:</strong> {product.barcode}</span>
                </div>
              )}
              {product.category && (
                <div className={styles.metaItem}>
                  <Tag size={16} />
                  <span><strong>Categoría:</strong> {product.category.name}</span>
                </div>
              )}
              <div className={styles.metaItem}>
                <Calendar size={16} />
                <span>Producto creado el {formatDate(product.createdAt)}</span>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Barra de Acciones */}
      <ProductActionsBar
        product={product}
        onEdit={handleEditProduct}
        onToggleActive={handleToggleActive}
        onDelete={handleDeleteProduct}
        loading={loading}
      />

      {/* Grid de Métricas/KPIs */}
      {metrics && (
        <div className={styles.metricsGrid}>
          <Card className={styles.metricCard}>
            <div className={styles.metricIcon} style={{ background: 'rgba(34, 197, 94, 0.1)', color: '#22c55e' }}>
              <ShoppingCart size={24} />
            </div>
            <div className={styles.metricContent}>
              <div className={styles.metricLabel}>Ventas Este Mes</div>
              <div className={styles.metricValue}>{metrics.salesThisMonth}</div>
              <div className={styles.metricSubtext}>
                {metrics.lastSaleDate ? `Última venta: ${formatDate(metrics.lastSaleDate)}` : 'Sin ventas recientes'}
              </div>
            </div>
          </Card>

          <Card className={styles.metricCard}>
            <div className={styles.metricIcon} style={{ background: 'rgba(34, 197, 94, 0.1)', color: '#22c55e' }}>
              <DollarSign size={24} />
            </div>
            <div className={styles.metricContent}>
              <div className={styles.metricLabel}>Ingresos Totales</div>
              <div className={styles.metricValue}>{formatCurrency(metrics.totalRevenue)}</div>
              <div className={styles.metricSubtext}>Ingresos acumulados</div>
            </div>
          </Card>

          <Card className={styles.metricCard}>
            <div className={styles.metricIcon} style={{ background: 'rgba(168, 85, 247, 0.1)', color: '#a855f7' }}>
              <Warehouse size={24} />
            </div>
            <div className={styles.metricContent}>
              <div className={styles.metricLabel}>Stock Total</div>
              <div className={styles.metricValue}>{metrics.totalStock}</div>
              <div className={styles.metricSubtext}>En todas las sucursales</div>
            </div>
          </Card>

          <Card className={styles.metricCard}>
            <div className={styles.metricIcon} style={{ background: 'rgba(251, 146, 60, 0.1)', color: '#fb923c' }}>
              <BarChart3 size={24} />
            </div>
            <div className={styles.metricContent}>
              <div className={styles.metricLabel}>Sucursales con Stock</div>
              <div className={styles.metricValue}>{metrics.branchesWithStock}</div>
              <div className={styles.metricSubtext}>Sucursales activas</div>
            </div>
          </Card>

          <Card className={styles.metricCard}>
            <div className={styles.metricIcon} style={{ background: 'rgba(59, 130, 246, 0.1)', color: '#3b82f6' }}>
              <TrendingUp size={24} />
            </div>
            <div className={styles.metricContent}>
              <div className={styles.metricLabel}>Precio Promedio</div>
              <div className={styles.metricValue}>{formatCurrency(metrics.averagePrice)}</div>
              <div className={styles.metricSubtext}>Precio promedio de venta</div>
            </div>
          </Card>
        </div>
      )}

      {/* Sección de Información del Producto */}
      <Card className={styles.tableCard}>
        <div className={styles.sectionTitle}>
          <Package size={20} />
          <span>Información del Producto</span>
        </div>
        <div className={styles.infoGrid}>
          <div className={styles.infoItem}>
            <span className={styles.infoLabel}>SKU</span>
            <span className={styles.infoValue}>{product.sku}</span>
          </div>
          {product.barcode && (
            <div className={styles.infoItem}>
              <span className={styles.infoLabel}>Código de Barras</span>
              <span className={styles.infoValue}>{product.barcode}</span>
            </div>
          )}
          {product.category && (
            <div className={styles.infoItem}>
              <span className={styles.infoLabel}>Categoría</span>
              <span className={styles.infoValue}>{product.category.name}</span>
            </div>
          )}
          {product.description && (
            <div className={styles.infoItem}>
              <span className={styles.infoLabel}>Descripción</span>
              <span className={styles.infoValue}>{product.description}</span>
            </div>
          )}
          <div className={styles.infoItem}>
            <span className={styles.infoLabel}>Costo</span>
            <span className={styles.infoValue}>
              {product.cost ? formatCurrency(product.cost) : 'No definido'}
            </span>
          </div>
          <div className={styles.infoItem}>
            <span className={styles.infoLabel}>Impuestos</span>
            <span className={styles.infoValue}>
              {product.hasTax ? 'Sí' : 'No'}
            </span>
          </div>
          {product.hasTax && product.ivaRate && (
            <div className={styles.infoItem}>
              <span className={styles.infoLabel}>IVA</span>
              <span className={styles.infoValue}>
                {(product.ivaRate * 100).toFixed(2)}%
              </span>
            </div>
          )}
          {product.hasTax && product.iepsRate && (
            <div className={styles.infoItem}>
              <span className={styles.infoLabel}>IEPS</span>
              <span className={styles.infoValue}>
                {(product.iepsRate * 100).toFixed(2)}%
              </span>
            </div>
          )}
          {product.weight && (
            <div className={styles.infoItem}>
              <span className={styles.infoLabel}>Peso</span>
              <span className={styles.infoValue}>
                <Weight size={14} />
                {product.weight} kg
              </span>
            </div>
          )}
          {product.dimensions && (
            <div className={styles.infoItem}>
              <span className={styles.infoLabel}>Dimensiones</span>
              <span className={styles.infoValue}>
                <Ruler size={14} />
                {JSON.stringify(product.dimensions)}
              </span>
            </div>
          )}
          {product.claveSat && (
            <div className={styles.infoItem}>
              <span className={styles.infoLabel}>Clave SAT</span>
              <span className={styles.infoValue}>{product.claveSat}</span>
            </div>
          )}
          {product.claveUnidad && (
            <div className={styles.infoItem}>
              <span className={styles.infoLabel}>Clave Unidad</span>
              <span className={styles.infoValue}>{product.claveUnidad}</span>
            </div>
          )}
          <div className={styles.infoItem}>
            <span className={styles.infoLabel}>Incluir Online</span>
            <span className={styles.infoValue}>
              {product.includeOnline ? (
                <><Globe size={14} /> Sí</>
              ) : (
                <><EyeOff size={14} /> No</>
              )}
            </span>
          </div>
          <div className={styles.infoItem}>
            <span className={styles.infoLabel}>Fecha de Creación</span>
            <span className={styles.infoValue}>
              <Calendar size={14} />
              {formatDate(product.createdAt)}
            </span>
          </div>
          <div className={styles.infoItem}>
            <span className={styles.infoLabel}>Última Actualización</span>
            <span className={styles.infoValue}>
              <Clock size={14} />
              {formatDate(product.updatedAt)}
            </span>
          </div>
        </div>
      </Card>

      {/* Características */}
      {(product.productYears?.length > 0 || product.productBrands?.length > 0 || 
        product.productModels?.length > 0 || product.productColors?.length > 0 || 
        product.productSizes?.length > 0) && (
        <Card className={styles.tableCard}>
          <div className={styles.sectionTitle}>
            <BarChart3 size={20} />
            <span>Características</span>
          </div>
          <div className={styles.characteristicsGrid}>
            {product.productYears?.length > 0 && (
              <div className={styles.characteristicGroup}>
                <h4>Años</h4>
                <div className={styles.tags}>
                  {product.productYears.map((py, index) => (
                    <span key={index} className={styles.tag}>
                      {py.year.value}
                    </span>
                  ))}
                </div>
              </div>
            )}
            
            {product.productBrands?.length > 0 && (
              <div className={styles.characteristicGroup}>
                <h4>Marcas</h4>
                <div className={styles.tags}>
                  {product.productBrands.map((pb, index) => (
                    <span key={index} className={styles.tag}>
                      {pb.brand.name}
                    </span>
                  ))}
                </div>
              </div>
            )}
            
            {product.productModels?.length > 0 && (
              <div className={styles.characteristicGroup}>
                <h4>Modelos</h4>
                <div className={styles.tags}>
                  {product.productModels.map((pm, index) => (
                    <span key={index} className={styles.tag}>
                      {pm.model.name}
                    </span>
                  ))}
                </div>
              </div>
            )}
            
            {product.productColors?.length > 0 && (
              <div className={styles.characteristicGroup}>
                <h4>Colores</h4>
                <div className={styles.tags}>
                  {product.productColors.map((pc, index) => (
                    <span key={index} className={styles.tag}>
                      {pc.color.name}
                    </span>
                  ))}
                </div>
              </div>
            )}
            
            {product.productSizes?.length > 0 && (
              <div className={styles.characteristicGroup}>
                <h4>Tallas</h4>
                <div className={styles.tags}>
                  {product.productSizes.map((ps, index) => (
                    <span key={index} className={styles.tag}>
                      {ps.size.name}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </Card>
      )}

      {/* Lista de Precios */}
      {product.productPrices?.length > 0 && (
        <Card className={styles.tableCard}>
          <div className={styles.sectionTitle}>
            <DollarSign size={20} />
            <span>Lista de Precios</span>
          </div>
          <div className={styles.tableContainer}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Lista de Precio</th>
                  <th>Precio</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {product.productPrices.map((price, index) => (
                  <tr key={price.id || price.priceList?.id || `price-${index}`}>
                    <td>
                      <div className={styles.priceListName}>
                        {price.priceList.name}
                        {price.priceList.isDefault && (
                          <span className={styles.defaultBadge}>Por defecto</span>
                        )}
                      </div>
                    </td>
                    <td className={styles.amountCell}>{formatCurrency(price.price)}</td>
                    <td>
                      <span className={`${styles.statusBadge} ${price.priceList.isActive ? styles.success : styles.error}`}>
                        {price.priceList.isActive ? 'Activa' : 'Inactiva'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Stock por Sucursal */}
      {product.stocks?.length > 0 && (
        <Card className={styles.tableCard}>
          <div className={styles.sectionTitle}>
            <Warehouse size={20} />
            <span>Stock por Sucursal</span>
          </div>
          <div className={styles.tableContainer}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Sucursal</th>
                  <th>Stock</th>
                  <th>Stock Mínimo</th>
                </tr>
              </thead>
              <tbody>
                {product.stocks.map((stock, index) => {
                  const isLowStock = stock.minStock !== null && stock.stock <= stock.minStock;
                  return (
                    <tr key={stock.id || stock.branch?.id || `stock-${index}`}>
                      <td>
                        <div className={styles.productCell}>
                          <div>
                            <div className={styles.productName}>{stock.branch.name}</div>
                            <div className={styles.productSku}>Código: {stock.branch.code}</div>
                          </div>
                        </div>
                      </td>
                      <td className={styles.amountCell}>
                        <span className={isLowStock ? styles.lowStock : ''}>
                          {stock.stock}
                        </span>
                      </td>
                      <td className={styles.amountCell}>
                        {stock.minStock !== null ? stock.minStock : 'No definido'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Historial del Producto */}
      <Card className={styles.tableCard}>
        <div className={styles.sectionTitle}>
          <Activity size={20} />
          <span>Historial del Producto</span>
        </div>
        {history && history.length > 0 ? (
          <div className={styles.timelineContainer}>
            <div className={styles.timeline}>
              {history.map((historyItem, index) => {
                const ActionIcon = getActionIcon(historyItem.action);
                return (
                  <div key={historyItem.id || `history-${index}`} className={styles.timelineItem}>
                    <div className={styles.timelineMarker}>
                      <div className={`${styles.marker} ${styles[getActionMarkerClass(historyItem.action)]}`}>
                        <ActionIcon size={16} />
                      </div>
                      {index < history.length - 1 && (
                        <div className={styles.timelineLine}></div>
                      )}
                    </div>
                    <div className={styles.timelineContent}>
                      <div className={styles.timelineHeader}>
                        <span className={styles.timelineStatus}>
                          {getActionLabel(historyItem.action, historyItem.meta)}
                        </span>
                        <span className={styles.timelineDate}>
                          {formatDate(historyItem.timestamp)}
                        </span>
                      </div>
                      <div className={styles.timelineUser}>
                        <User size={12} />
                        <span>Por: {historyItem.userName}</span>
                      </div>
                      {historyItem.meta?.notes && (
                        <div className={styles.timelineNotes}>
                          {historyItem.meta.notes}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className={styles.emptyCard}>
            <Activity size={48} className={styles.emptyIcon} />
            <h3>Sin historial</h3>
            <p>Este producto aún no tiene actividades registradas</p>
          </div>
        )}
      </Card>

      {/* Ventas del Producto */}
      {sales.length > 0 && (
        <Card className={styles.tableCard}>
          <div className={styles.sectionTitle}>
            <ShoppingCart size={20} />
            <span>Últimas Ventas</span>
          </div>
          <div className={styles.tableContainer}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Cantidad</th>
                  <th>Precio Unitario</th>
                  <th>Total</th>
                  <th>Sucursal</th>
                  <th>Cliente</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {sales.slice(0, 10).map((sale, index) => (
                  <tr key={sale.id || `sale-${index}`}>
                    <td>{formatDate(new Date(sale.saleDate))}</td>
                    <td>{sale.quantity}</td>
                    <td className={styles.amountCell}>{formatCurrency(sale.unitPrice)}</td>
                    <td className={styles.amountCell}>{formatCurrency(sale.total)}</td>
                    <td>{sale.branch.name}</td>
                    <td>{sale.sale?.customerName || 'N/A'}</td>
                    <td>
                      <Button
                        variant="ghost"
                        size="small"
                        onClick={() => handleViewSale(sale.saleId)}
                        icon={<ExternalLink size={16} />}
                      >
                        Ver Venta
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Compras del Producto */}
      {purchases.length > 0 && (
        <Card className={styles.tableCard}>
          <div className={styles.sectionTitle}>
            <ShoppingBag size={20} />
            <span>Últimas Compras</span>
          </div>
          <div className={styles.tableContainer}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Cantidad</th>
                  <th>Costo Unitario</th>
                  <th>Total</th>
                  <th>Sucursal</th>
                  <th>Proveedor</th>
                </tr>
              </thead>
              <tbody>
                {purchases.slice(0, 10).map((purchase, index) => (
                  <tr key={purchase.id || `purchase-${index}`}>
                    <td>{formatDate(new Date(purchase.purchaseDate))}</td>
                    <td>{purchase.quantity}</td>
                    <td className={styles.amountCell}>{formatCurrency(purchase.unitPrice)}</td>
                    <td className={styles.amountCell}>{formatCurrency(purchase.total)}</td>
                    <td>{purchase.branch.name}</td>
                    <td>{purchase.purchase?.supplierName || 'N/A'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Pedidos Relacionados */}
      {orders && orders.length > 0 && (
        <Card className={styles.tableCard}>
          <div className={styles.sectionTitle}>
            <Truck size={20} />
            <span>Pedidos Relacionados</span>
          </div>
          <div className={styles.tableContainer}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Número de Pedido</th>
                  <th>Cantidad</th>
                  <th>Precio Unitario</th>
                  <th>Total</th>
                  <th>Estado</th>
                  <th>Cliente</th>
                  <th>Sucursal</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {orders.slice(0, 10).map((order, index) => (
                  <tr key={order.id || `order-${index}`}>
                    <td>{formatDate(new Date(order.orderDate))}</td>
                    <td>{order.order.orderNumber}</td>
                    <td>{order.quantity}</td>
                    <td className={styles.amountCell}>{formatCurrency(order.unitPrice)}</td>
                    <td className={styles.amountCell}>{formatCurrency(order.total)}</td>
                    <td>
                      <span className={`${styles.statusBadge} ${styles[getOrderStatusColor(order.order.status)]}`}>
                        {getOrderStatusLabel(order.order.status)}
                      </span>
                    </td>
                    <td>{order.order.customerName}</td>
                    <td>{order.branch.name}</td>
                    <td>
                      <Button
                        variant="ghost"
                        size="small"
                        onClick={() => handleViewOrder(order.orderId)}
                        icon={<ExternalLink size={16} />}
                      >
                        Ver Pedido
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
};

export default ProductDetails;
