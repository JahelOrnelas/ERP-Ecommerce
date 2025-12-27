'use client';

import React, { Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import MenuLayout from '../../components/MenuLayout/MenuLayout';

import POS from '../../components/POS/POS';
import SettingsMain from '../../components/Settings/SettingsMain';
import BranchesSettings from '../../components/Settings/Branches/BranchesSettings';
import BranchForm from '../../components/Settings/Branches/BranchForm';
import ProductsList from '../../components/Catalog/Products/ProductsList';
import ProductDetails from '../../components/Catalog/Products/ProductDetails';
import ProductForm from '../../components/Catalog/Products/ProductForm';
import CharacteristicsMain from '../../components/Catalog/Characteristics/CharacteristicsMain';
import ComingSoon from '../../components/UI/ComingSoon/ComingSoon';
import CustomersList from '../../components/Catalog/Customers/CustomersList';
import CustomerDetails from '../../components/Catalog/Customers/CustomerDetails';
import CustomerForm from '../../components/Catalog/Customers/CustomerForm';
import SalesList from '../../components/Catalog/Sales/SalesList';
import SuppliersList from '../../components/Catalog/Suppliers/SuppliersList';
import SupplierForm from '../../components/Catalog/Suppliers/SupplierForm';
import PurchasesList from '../../components/Catalog/Purchases/PurchasesList';
import CurrentCashbox from '../../components/Cashbox/CurrentCashbox/CurrentCashbox';
import CashboxClosuresHistory from '../../components/Cashbox/CashboxClosuresHistory/CashboxClosuresHistory';
import OrdersList from '../../components/Orders/OrdersList';
import SaleDetails from '../../components/POS/SaleDetails';
import OrderDetails from '../../components/Orders/OrderDetails';
import InvoicesBySales from '../../components/Billing/InvoicesBySales';
import GlobalInvoices from '../../components/Billing/GlobalInvoices';
import CreateInvoiceForm from '../../components/Billing/CreateInvoiceForm';

import { useUser } from '../../contexts/UserContext';
import { usePermissions } from '../../hooks/usePermissions';
import { usePlanPermissions } from '../../hooks/usePlanPermissions';
import { useBranding } from '../../hooks/useBranding';
import { useSubscription } from '../../hooks/useSubscription';
import { useGlobalToast } from '../../contexts/ToastContext';
import PermissionGate from '../../components/UI/PermissionGate/PermissionGate';
import ModuleAccessDenied from '../../components/UI/ModuleAccessDenied/ModuleAccessDenied';
import {
  Users, Shield, Settings, BarChart3, ShoppingCart, HelpCircle, LogOut, UserCircle, Monitor,
  Package, FolderTree, Sliders, CreditCard, TrendingUp, ShoppingBag, FileText, Box, Globe,
  Clock, Receipt, Truck, UserCheck, BarChart, Lock, Building2, Printer, Palette, DollarSign, Hash,
  Layers, ArrowLeftRight
} from 'lucide-react';
import ProtectedRoute from '../../components/auth/ProtectedRoute';
import HelpCenter from '../../components/Help/HelpCenter';

// Componente interno que usa useSearchParams
function POSPageContent() {
  const [showHelpCenter, setShowHelpCenter] = React.useState(false);
  const { user, tenant, scope, isLoading } = useUser();
  const { hasPermission } = usePermissions();
  const { hasModuleAccess, isLoading: isLoadingPermissions } = usePlanPermissions();
  const { branding } = useBranding();
  const { subscription, trialStatus, hasUnlimitedAccess, isLoading: subscriptionLoading } = useSubscription();
  const searchParams = useSearchParams();
  const router = useRouter();

  // Verificar si el usuario es superAdmin y redirigir a /administracion
  React.useEffect(() => {
    if (!isLoading && user && user.isSuperAdmin && scope === 'PLATFORM') {
      console.log('SuperAdmin detectado en /pos, redirigiendo a /administracion');
      window.location.href = '/administracion';
    }
  }, [user, scope, isLoading]);

  // Verificar si el tenant está deshabilitado
  React.useEffect(() => {
    if (!isLoading && scope === 'TENANT' && tenant) {
      // Verificar el estatus del tenant desde la respuesta de /api/auth/me
      // El tenant status viene en tenant.status
      if (tenant.status && tenant.status !== 'ACTIVE') {
        console.log('Tenant deshabilitado detectado, redirigiendo a /tenant-disabled');
        window.location.href = '/tenant-disabled';
      }
    }
  }, [tenant, scope, isLoading]);

  // Verificar si hay suscripción activa O trial activo (excepto si tiene acceso ilimitado)
  React.useEffect(() => {
    if (!isLoading && !subscriptionLoading && scope === 'TENANT' && !hasUnlimitedAccess) {
      // Verificar si tiene suscripción activa O trial activo
      const hasAccess = subscription?.hasActiveSubscription || trialStatus?.isActive;

      // Si no tiene acceso (ni suscripción ni trial), redirigir a la página de estado de suscripción
      if (!hasAccess) {
        console.log('No hay suscripción activa ni trial activo, redirigiendo a /subscription-status');
        window.location.href = '/subscription-status';
      }
    }
  }, [subscription, trialStatus, hasUnlimitedAccess, subscriptionLoading, isLoading, scope]);

  // Manejar parámetros de query string para compra de timbres y Stripe Connect
  const { showSuccess, showError, showInfo } = useGlobalToast();
  React.useEffect(() => {
    if (!searchParams) return;

    const stampPurchase = searchParams.get('stamp_purchase');
    const sessionId = searchParams.get('session_id');
    const connectSuccess = searchParams.get('connect_success');
    const connectRefresh = searchParams.get('connect_refresh');

    // Manejar compra de timbres
    if (stampPurchase === 'success' && sessionId) {
      // Mostrar mensaje de éxito
      showSuccess(
        '¡Compra exitosa!',
        'Tu paquete de timbres ha sido agregado a tu cuenta. Los timbres estarán disponibles en unos momentos.'
      );

      // Limpiar parámetros de la URL
      const url = new URL(window.location.href);
      url.searchParams.delete('stamp_purchase');
      url.searchParams.delete('session_id');
      router.replace(url.pathname + (url.search ? url.search : ''), { scroll: false });
    } else if (stampPurchase === 'cancelled') {
      // Mostrar mensaje de cancelación
      showError(
        'Compra cancelada',
        'La compra del paquete de timbres fue cancelada. Puedes intentar nuevamente cuando lo desees.'
      );

      // Limpiar parámetros de la URL
      const url = new URL(window.location.href);
      url.searchParams.delete('stamp_purchase');
      router.replace(url.pathname + (url.search ? url.search : ''), { scroll: false });
    }

    // Manejar retorno de Stripe Connect
    if (connectSuccess === 'true') {
      // Mostrar mensaje informativo sobre la validación de la cuenta
      showInfo(
        'Cuenta Connect en validación',
        'Hemos recibido tu información. Estamos validando tu cuenta Connect de Stripe. Te notificaremos cuando esté lista para recibir pagos.'
      );

      // Limpiar parámetros de la URL
      const url = new URL(window.location.href);
      url.searchParams.delete('connect_success');
      router.replace(url.pathname + (url.search ? url.search : ''), { scroll: false });
    } else if (connectRefresh === 'true') {
      // Si el usuario necesita completar más información
      showInfo(
        'Información adicional requerida',
        'Por favor, completa la información adicional requerida para activar tu cuenta Connect.'
      );

      // Limpiar parámetros de la URL
      const url = new URL(window.location.href);
      url.searchParams.delete('connect_refresh');
      router.replace(url.pathname + (url.search ? url.search : ''), { scroll: false });
    }
  }, [searchParams, router, showSuccess, showError, showInfo]);

  // Listener para navegación desde el botón de Caja en el POS
  React.useEffect(() => {
    const handleNavigateToCashier = () => {
      // Navegar a la pantalla de Caja Actual
      const event = new CustomEvent('navigateToOption', {
        detail: { optionId: 'cashier', screenId: 'cashier-current' }
      });
      window.dispatchEvent(event);
    };

    window.addEventListener('navigateToCashier', handleNavigateToCashier);

    return () => {
      window.removeEventListener('navigateToCashier', handleNavigateToCashier);
    };
  }, []);

  // Configuración del menú para la demostración
  const allMenuOptions: any[] = [
    {
      id: 'pos',
      label: 'Punto de Venta',
      icon: <ShoppingCart size={20} />,
      permission: ['POS_USE', 'SALES_CREATE'], // Requiere al menos uno
      screens: [
        {
          id: 'pos-main',
          title: 'Sistema POS',
          description: 'Punto de venta para realizar ventas rápidas y eficientes',
          icon: <ShoppingCart size={16} />,
          component: () => (
            <PermissionGate
              permission={['POS_USE', 'SALES_CREATE']}
              fallback={
                <div style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  height: '100%',
                  padding: '40px',
                  textAlign: 'center'
                }}>
                  <Lock size={48} style={{ marginBottom: '16px', opacity: 0.5 }} />
                  <h2 style={{ marginBottom: '8px' }}>Acceso Restringido</h2>
                  <p style={{ color: '#666', marginBottom: '16px' }}>
                    No tienes permiso para acceder al Punto de Venta
                  </p>
                  <p style={{ fontSize: '0.875rem', color: '#999' }}>
                    Contacta al administrador para obtener los permisos necesarios
                  </p>
                </div>
              }
            >
              <POS />
            </PermissionGate>
          ),
          noPadding: true
        }
      ]
    },
    {
      id: 'cashier',
      label: 'Caja',
      icon: <CreditCard size={20} />,
      screens: [
        {
          id: 'cashier-current',
          title: 'Caja Actual',
          description: 'Gestiona la sesión de caja actual, movimientos y cierres',
          icon: <CreditCard size={16} />,
          component: () => <CurrentCashbox />
        },
        {
          id: 'cashier-reports',
          title: 'Historial de cortes',
          description: 'Consulta el historial de cortes de caja y sesiones anteriores',
          icon: <Receipt size={16} />,
          permission: 'CASHBOXES_VIEW_HISTORY',
          component: () => (
            <PermissionGate
              permission="CASHBOXES_VIEW_HISTORY"
              fallback={
                <div style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  height: '100%',
                  padding: '40px',
                  textAlign: 'center'
                }}>
                  <Lock size={48} style={{ marginBottom: '16px', opacity: 0.5 }} />
                  <h2 style={{ marginBottom: '8px' }}>Acceso Restringido</h2>
                  <p style={{ color: '#666', marginBottom: '16px' }}>
                    No tienes permiso para ver el historial de cortes de caja
                  </p>
                  <p style={{ fontSize: '0.875rem', color: '#999' }}>
                    Contacta al administrador para obtener los permisos necesarios
                  </p>
                </div>
              }
            >
              <CashboxClosuresHistory />
            </PermissionGate>
          )
        }
      ]
    },
    {
      id: 'catalog',
      label: 'Catálogo',
      icon: <Package size={20} />,
      permission: ['PRODUCTS_VIEW', 'CATEGORIES_VIEW', 'CHARACTERISTICS_VIEW'], // Requiere al menos uno
      screens: [
        {
          id: 'products-list',
          title: 'Productos',
          description: 'Gestiona tu catálogo de productos, precios e inventario',
          icon: <Package size={16} />,
          permission: 'PRODUCTS_VIEW',
          component: ProductsList
        },
        {
          id: 'product-details',
          title: 'Detalles de Producto',
          description: 'Detalles de un producto específico',
          icon: <Package size={16} />,
          permission: 'PRODUCTS_VIEW',
          hidden: true,
          excludeFromSearch: true,
          component: ProductDetails
        },
        {
          id: 'product-form',
          title: 'Formulario de Producto',
          description: 'Crear o editar un producto',
          icon: <Package size={16} />,
          permission: ['PRODUCTS_CREATE', 'PRODUCTS_EDIT'],
          hidden: true,
          component: ProductForm
        },
        {
          id: 'characteristics-main',
          title: 'Características',
          description: 'Administra características y atributos de productos',
          icon: <Sliders size={16} />,
          permission: 'CHARACTERISTICS_VIEW',
          component: CharacteristicsMain
        },
        {
          id: 'kits',
          title: 'Kits',
          icon: <Layers size={16} />,
          component: () => (
            <ComingSoon
              title="Gestión de Kits"
              description="Creación y administración de kits de productos con precios especiales y descuentos."
              icon={<Layers size={48} />}
              features={[
                "Creación de kits de productos",
                "Precios especiales para kits",
                "Descuentos automáticos",
                "Gestión de inventario de kits",
                "Reportes de ventas de kits"
              ]}
            />
          )
        }
      ]
    },
    {
      id: 'movements',
      label: 'Ventas',
      icon: <TrendingUp size={20} />,
      permission: ['SALES_VIEW', 'ORDERS_VIEW'], // Requiere al menos uno de estos permisos
      screens: [
        {
          id: 'sales',
          title: 'Ventas',
          description: 'Consulta el historial de ventas realizadas',
          icon: <ShoppingCart size={16} />,
          permission: 'SALES_VIEW',
          component: () => (
            <PermissionGate
              permission="SALES_VIEW"
              fallback={
                <div style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  height: '100%',
                  padding: '40px',
                  textAlign: 'center'
                }}>
                  <Lock size={48} style={{ marginBottom: '16px', opacity: 0.5 }} />
                  <h2 style={{ marginBottom: '8px' }}>Acceso Restringido</h2>
                  <p style={{ color: '#666', marginBottom: '16px' }}>
                    No tienes permiso para ver la lista de ventas
                  </p>
                  <p style={{ fontSize: '0.875rem', color: '#999' }}>
                    Contacta al administrador para obtener los permisos necesarios
                  </p>
                </div>
              }
            >
              <SalesList />
            </PermissionGate>
          )
        },
        {
          id: 'quotations',
          title: 'Cotizaciones',
          icon: <FileText size={16} />,
          component: () => (
            <ComingSoon
              title="Sistema de Cotizaciones"
              description="Creación y gestión de cotizaciones para clientes con seguimiento y conversión a ventas."
              icon={<FileText size={48} />}
              features={[
                "Creación de cotizaciones",
                "Seguimiento de estado",
                "Conversión a ventas",
                "Plantillas personalizables",
                "Envío por email"
              ]}
            />
          )
        },
        {
          id: 'orders',
          title: 'Pedidos',
          description: 'Gestiona pedidos y órdenes de compra',
          icon: <Truck size={16} />,
          permission: 'ORDERS_VIEW',
          component: () => (
            <PermissionGate
              permission="ORDERS_VIEW"
              fallback={
                <div style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  height: '100%',
                  padding: '40px',
                  textAlign: 'center'
                }}>
                  <Lock size={48} style={{ marginBottom: '16px', opacity: 0.5 }} />
                  <h2 style={{ marginBottom: '8px' }}>Acceso Restringido</h2>
                  <p style={{ color: '#666', marginBottom: '16px' }}>
                    No tienes permiso para ver la lista de pedidos
                  </p>
                  <p style={{ fontSize: '0.875rem', color: '#999' }}>
                    Contacta al administrador para obtener los permisos necesarios
                  </p>
                </div>
              }
            >
              <OrdersList />
            </PermissionGate>
          )
        },
        {
          id: 'sale-details',
          title: 'Detalles de Venta',
          description: 'Detalles de una venta específica',
          icon: <Receipt size={16} />,
          permission: 'SALES_VIEW',
          hidden: true,
          excludeFromSearch: true,
          component: SaleDetails
        },
        {
          id: 'order-details',
          title: 'Detalles de Pedido',
          description: 'Detalles de un pedido específico',
          icon: <Truck size={16} />,
          permission: 'ORDERS_VIEW',
          hidden: true,
          excludeFromSearch: true,
          component: OrderDetails
        }
      ]
    },
    {
      id: 'purchases',
      label: 'Compras',
      icon: <ShoppingBag size={20} />,
      permission: ['PURCHASES_VIEW', 'SUPPLIERS_VIEW'], // Requiere al menos uno
      screens: [
        {
          id: 'purchases-main',
          title: 'Compras',
          description: 'Registra y gestiona compras de productos',
          icon: <ShoppingBag size={16} />,
          permission: 'PURCHASES_VIEW',
          component: () => (
            <PermissionGate
              permission="PURCHASES_VIEW"
              fallback={
                <div style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  height: '100%',
                  padding: '40px',
                  textAlign: 'center'
                }}>
                  <Lock size={48} style={{ marginBottom: '16px', opacity: 0.5 }} />
                  <h2 style={{ marginBottom: '8px' }}>Acceso Restringido</h2>
                  <p style={{ color: '#666', marginBottom: '16px' }}>
                    No tienes permiso para ver la lista de compras
                  </p>
                  <p style={{ fontSize: '0.875rem', color: '#999' }}>
                    Contacta al administrador para obtener los permisos necesarios
                  </p>
                </div>
              }
            >
              <PurchasesList />
            </PermissionGate>
          )
        },
        {
          id: 'transfers',
          title: 'Traspasos',
          icon: <ArrowLeftRight size={16} />,
          component: () => (
            <ComingSoon
              title="Traspasos entre Sucursales"
              description="Gestión de traspasos de mercancía entre diferentes sucursales de la empresa."
              icon={<ArrowLeftRight size={48} />}
              features={[
                "Solicitudes de traspaso",
                "Aprobación de movimientos",
                "Seguimiento de envíos",
                "Control de inventario",
                "Reportes de traspasos"
              ]}
            />
          )
        },
        {
          id: 'suppliers',
          title: 'Proveedores',
          description: 'Administra información de proveedores',
          icon: <UserCheck size={16} />,
          permission: 'SUPPLIERS_VIEW',
          component: () => (
            <PermissionGate
              permission="SUPPLIERS_VIEW"
              fallback={
                <div style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  height: '100%',
                  padding: '40px',
                  textAlign: 'center'
                }}>
                  <Lock size={48} style={{ marginBottom: '16px', opacity: 0.5 }} />
                  <h2 style={{ marginBottom: '8px' }}>Acceso Restringido</h2>
                  <p style={{ color: '#666', marginBottom: '16px' }}>
                    No tienes permiso para ver la lista de proveedores
                  </p>
                  <p style={{ fontSize: '0.875rem', color: '#999' }}>
                    Contacta al administrador para obtener los permisos necesarios
                  </p>
                </div>
              }
            >
              <SuppliersList />
            </PermissionGate>
          )
        },
        {
          id: 'supplier-form',
          title: 'Formulario de Proveedor',
          description: 'Crear o editar un proveedor',
          icon: <UserCheck size={16} />,
          permission: ['SUPPLIERS_CREATE', 'SUPPLIERS_EDIT'],
          hidden: true,
          component: SupplierForm
        }
      ]
    },
    {
      id: 'clients',
      label: 'Clientes',
      icon: <Users size={20} />,
      permission: 'CUSTOMERS_VIEW', // Requiere permiso para ver clientes
      screens: [
        {
          id: 'clients-main',
          title: 'Clientes',
          description: 'Gestiona tu base de datos de clientes',
          icon: <Users size={16} />,
          permission: 'CUSTOMERS_VIEW',
          component: () => (
            <PermissionGate
              permission="CUSTOMERS_VIEW"
              fallback={
                <div style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  height: '100%',
                  padding: '40px',
                  textAlign: 'center'
                }}>
                  <Lock size={48} style={{ marginBottom: '16px', opacity: 0.5 }} />
                  <h2 style={{ marginBottom: '8px' }}>Acceso Restringido</h2>
                  <p style={{ color: '#666', marginBottom: '16px' }}>
                    No tienes permiso para ver la lista de clientes
                  </p>
                  <p style={{ fontSize: '0.875rem', color: '#999' }}>
                    Contacta al administrador para obtener los permisos necesarios
                  </p>
                </div>
              }
            >
              <CustomersList />
            </PermissionGate>
          )
        },
        {
          id: 'customer-details',
          title: 'Detalles de Cliente',
          description: 'Detalles de un cliente específico',
          icon: <Users size={16} />,
          permission: 'CUSTOMERS_VIEW',
          hidden: true,
          excludeFromSearch: true,
          component: CustomerDetails
        },
        {
          id: 'customer-form',
          title: 'Formulario de Cliente',
          description: 'Crear o editar un cliente',
          icon: <Users size={16} />,
          permission: ['CUSTOMERS_CREATE', 'CUSTOMERS_EDIT'],
          hidden: true,
          component: CustomerForm
        },
        {
          id: 'client-portal',
          title: 'Portal de Clientes',
          icon: <Globe size={16} />,
          component: () => (
            <ComingSoon
              title="Portal de Clientes"
              description="Portal web donde los clientes pueden gestionar sus pedidos, ver historial y realizar consultas."
              icon={<Globe size={48} />}
              features={[
                "Acceso personalizado",
                "Historial de compras",
                "Seguimiento de pedidos",
                "Actualización de datos",
                "Soporte en línea"
              ]}
            />
          )
        }
      ]
    },
    {
      id: 'invoices',
      label: 'Facturación',
      icon: <Receipt size={20} />,
      permission: 'BILLING_VIEW', // Requiere permiso para ver facturas
      screens: [
        {
          id: 'invoices-by-sales',
          title: 'Facturas por ventas',
          description: 'Consulta y gestiona facturas generadas desde ventas',
          icon: <Receipt size={16} />,
          permission: 'BILLING_VIEW',
          component: () => (
            <PermissionGate
              permission="BILLING_VIEW"
              fallback={
                <div style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  height: '100%',
                  padding: '40px',
                  textAlign: 'center'
                }}>
                  <Lock size={48} style={{ marginBottom: '16px', opacity: 0.5 }} />
                  <h2 style={{ marginBottom: '8px' }}>Acceso Restringido</h2>
                  <p style={{ color: '#666', marginBottom: '16px' }}>
                    No tienes permiso para ver facturas
                  </p>
                  <p style={{ fontSize: '0.875rem', color: '#999' }}>
                    Contacta al administrador para obtener los permisos necesarios
                  </p>
                </div>
              }
            >
              {!isLoadingPermissions && !hasModuleAccess('BILLING_ENABLED') ? (
                <ModuleAccessDenied
                  moduleName="Facturación Electrónica"
                  message="El módulo de facturación electrónica no está disponible en tu plan actual."
                  moduleCode="BILLING_ENABLED"
                />
              ) : (
                <InvoicesBySales />
              )}
            </PermissionGate>
          )
        },
        {
          id: 'create-invoice-form',
          title: 'Crear Factura Manual',
          description: 'Crear una factura manualmente',
          icon: <Receipt size={16} />,
          permission: 'BILLING_CREATE',
          hidden: true,
          component: CreateInvoiceForm
        },
        {
          id: 'global-invoices',
          title: 'Facturas globales',
          description: 'Crea y gestiona facturas globales manualmente',
          icon: <FileText size={16} />,
          permission: 'BILLING_VIEW',
          component: () => (
            <PermissionGate
              permission="BILLING_VIEW"
              fallback={
                <div style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  height: '100%',
                  padding: '40px',
                  textAlign: 'center'
                }}>
                  <Lock size={48} style={{ marginBottom: '16px', opacity: 0.5 }} />
                  <h2 style={{ marginBottom: '8px' }}>Acceso Restringido</h2>
                  <p style={{ color: '#666', marginBottom: '16px' }}>
                    No tienes permiso para ver facturas globales
                  </p>
                  <p style={{ fontSize: '0.875rem', color: '#999' }}>
                    Contacta al administrador para obtener los permisos necesarios
                  </p>
                </div>
              }
            >
              {!isLoadingPermissions && !hasModuleAccess('BILLING_ENABLED') ? (
                <ModuleAccessDenied
                  moduleName="Facturación Electrónica"
                  message="El módulo de facturación electrónica no está disponible en tu plan actual."
                  moduleCode="BILLING_ENABLED"
                />
              ) : (
                <GlobalInvoices />
              )}
            </PermissionGate>
          )
        }
      ]
    },
    {
      id: 'reports',
      label: 'Reportes',
      icon: <BarChart size={20} />,
      screens: [
        {
          id: 'reports-main',
          title: 'Reportes',
          icon: <BarChart size={16} />,
          component: () => (
            <ComingSoon
              title="Sistema de Reportes"
              description="Reportes completos y análisis de datos para la toma de decisiones empresariales."
              icon={<BarChart size={48} />}
              features={[
                "Reportes de ventas",
                "Análisis de inventario",
                "Reportes financieros",
                "Dashboards interactivos",
                "Exportación de datos"
              ]}
            />
          )
        }
      ]
    }
  ];

  // Filtrar opciones del menú según permisos del usuario
  const menuOptions = allMenuOptions
    .map(option => {
      // Filtrar pantallas dentro de cada opción según permisos
      if (!option.screens) return option;

      const filteredScreens = option.screens.filter(screen => {
        // Si no tiene permiso definido, siempre mostrar
        if (!screen.permission) return true;

        // Si el permiso es un array, requiere al menos uno
        if (Array.isArray(screen.permission)) {
          return screen.permission.some((perm: string) => hasPermission(perm));
        }

        // Si es un string, verificar el permiso específico
        return hasPermission(screen.permission);
      });

      return {
        ...option,
        screens: filteredScreens
      };
    })
    .filter(option => {
      // Si no tiene pantallas después del filtrado, ocultar la opción
      if (option.screens && option.screens.length === 0) return false;

      // Si no tiene permiso definido a nivel de opción, verificar si tiene pantallas visibles
      if (!option.permission) {
        // Si tiene pantallas, mostrar (ya fueron filtradas arriba)
        return option.screens && option.screens.length > 0;
      }

      // Si el permiso es un array, requiere al menos uno
      if (Array.isArray(option.permission)) {
        return option.permission.some((perm: string) => hasPermission(perm));
      }

      // Si es un string, verificar el permiso específico
      return hasPermission(option.permission);
    });

  const profileOption = {
    label: 'Mi Perfil',
    screens: [
      {
        id: 'profile-main',
        title: 'Mi Perfil',
        component: () => (
          <div style={{ padding: '20px' }}>
            <h2>Mi Perfil</h2>
            <p>Información del usuario actual</p>
          </div>
        )
      }
    ]
  };

  // Configuración del footer del sidebar
  // Verificar si tiene al menos un permiso de configuración
  const hasAnySettingsPermission = hasPermission('SETTINGS_VIEW') ||
    hasPermission('BRANCHES_VIEW') ||
    hasPermission('CASHBOXES_VIEW') ||
    hasPermission('USERS_VIEW') ||
    hasPermission('ROLES_VIEW') ||
    hasPermission('PRICE_LISTS_VIEW') ||
    hasPermission('SETTINGS_PRINTERS_VIEW') ||
    hasPermission('SETTINGS_FOLIO_SERIES_VIEW') ||
    hasPermission('SETTINGS_ONLINE_CATALOG_VIEW') ||
    hasPermission('SETTINGS_BRANDING_VIEW') ||
    hasPermission('BILLING_MANAGE_CONFIG');

  const allFooterOptions = [
    {
      id: 'config',
      label: 'Configuración',
      icon: <Settings size={20} />,
      permission: hasAnySettingsPermission ? undefined : 'SETTINGS_VIEW', // Si tiene permisos, mostrar siempre
      onClick: () => {
        // Navegar a la pantalla de configuración usando el sistema de navegación
        const configOption = {
          id: 'config',
          label: 'Configuración',
          screens: [
            {
              id: 'config-main',
              title: 'Configuración',
              component: SettingsMain,
              noPadding: true
            },
            {
              id: 'branches-list',
              title: 'Sucursales',
              component: BranchesSettings
            },
            {
              id: 'branch-form',
              title: 'Formulario de Sucursal',
              component: BranchForm
            }
          ]
        };

        // Simular el click en la opción de configuración
        setTimeout(() => {
          const event = new CustomEvent('navigateToConfig', { detail: configOption });
          window.dispatchEvent(event);
        }, 100);
      }
    },
    {
      id: 'help',
      label: 'Ayuda',
      icon: <HelpCircle size={20} />,
      onClick: () => {
        setShowHelpCenter(true);
      }
    }
  ];

  // Filtrar opciones del footer según permisos
  const footerOptions = allFooterOptions.filter(option => {
    // Para la opción de configuración, verificar si tiene al menos un permiso de configuración
    if (option.id === 'config') {
      return hasAnySettingsPermission;
    }

    // Si no tiene permiso definido, siempre mostrar
    if (!option.permission) return true;

    // Si el permiso es un array, requiere al menos uno
    if (Array.isArray(option.permission)) {
      return option.permission.some((perm: string) => hasPermission(perm));
    }

    // Si es un string, verificar el permiso específico
    return hasPermission(option.permission);
  });

  // Configuración del menú de usuario
  const userMenuOptions = [
    {
      id: 'profile',
      label: 'Ver perfil',
      icon: <UserCircle size={16} />
    },
    {
      id: 'sessions',
      label: 'Mis sesiones',
      icon: <Monitor size={16} />
    },
    {
      id: 'logout',
      label: 'Cerrar sesión',
      icon: <LogOut size={16} />
    }
  ];

  // Manejar opciones del menú de usuario
  const handleUserMenuOptionClick = async (option: any, user: any) => {
    console.log('Opción seleccionada:', option.id, 'Usuario:', user);

    switch (option.id) {
      case 'profile':
        // Aquí podrías navegar a la pantalla de perfil o abrir un modal
        alert('Ir a perfil del usuario');
        break;
      case 'sessions':
        // Navegar a la página de sesiones (por ahora redirige a /login)
        window.location.href = '/login';
        break;
      case 'logout':
        // Manejar logout
        if (confirm('¿Estás seguro de que quieres cerrar sesión?')) {
          try {
            const response = await fetch('/api/auth/logout', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({})
            });

            if (response.ok) {
              // Limpiar localStorage también
              localStorage.removeItem('eureka_saved_sessions');
              window.location.href = '/login';
            } else {
              console.error('Error en logout:', response.status, response.statusText);
              // Aún así redirigir al login
              localStorage.removeItem('eureka_saved_sessions');
              window.location.href = '/login';
            }
          } catch (error) {
            console.error('Error cerrando sesión:', error);
            // Aún así redirigir al login
            localStorage.removeItem('eureka_saved_sessions');
            window.location.href = '/login';
          }
        }
        break;
      default:
        console.log('Opción no manejada:', option.id);
    }
  };

  // Obtener pantallas de Settings para el buscador
  const isOwner = scope === 'TENANT' && user?.role === 'OWNER';
  const settingsScreens = [
    {
      id: 'overview',
      title: 'Resumen',
      icon: <Settings size={20} />,
      description: 'Vista general de la configuración',
      permission: ['SETTINGS_VIEW', 'BRANCHES_VIEW', 'CASHBOXES_VIEW', 'USERS_VIEW', 'ROLES_VIEW', 'PRICE_LISTS_VIEW', 'SETTINGS_PRINTERS_VIEW', 'SETTINGS_FOLIO_SERIES_VIEW', 'SETTINGS_ONLINE_CATALOG_VIEW', 'SETTINGS_BRANDING_VIEW', 'BILLING_MANAGE_CONFIG']
    },
    {
      id: 'branches',
      title: 'Sucursales',
      icon: <Building2 size={20} />,
      description: 'Gestión de sucursales',
      permission: 'BRANCHES_VIEW'
    },
    {
      id: 'cashboxes',
      title: 'Cajas',
      icon: <CreditCard size={20} />,
      description: 'Gestión de cajas registradoras',
      permission: 'CASHBOXES_VIEW'
    },
    {
      id: 'printers',
      title: 'Impresoras',
      icon: <Printer size={20} />,
      description: 'Configuración de impresoras y dispositivos locales',
      permission: 'SETTINGS_PRINTERS_VIEW'
    },
    {
      id: 'users',
      title: 'Usuarios',
      icon: <Users size={20} />,
      description: 'Gestión de usuarios',
      permission: 'USERS_VIEW'
    },
    {
      id: 'roles',
      title: 'Roles',
      icon: <Shield size={20} />,
      description: 'Gestión de roles y permisos',
      permission: 'ROLES_VIEW'
    },
    {
      id: 'price-lists',
      title: 'Listas de Precios',
      icon: <DollarSign size={20} />,
      description: 'Gestión de listas de precios',
      permission: 'PRICE_LISTS_VIEW'
    },
    {
      id: 'online-catalog',
      title: 'Catálogo en Línea',
      icon: <Globe size={20} />,
      description: 'Configuración del catálogo público',
      permission: 'SETTINGS_ONLINE_CATALOG_VIEW'
    },
    {
      id: 'branding',
      title: 'Branding',
      icon: <Palette size={20} />,
      description: 'Personaliza la apariencia de tu POS',
      permission: 'SETTINGS_BRANDING_VIEW'
    },
    {
      id: 'billing',
      title: 'Facturación',
      icon: <FileText size={20} />,
      description: 'Configuración de facturación electrónica CFDI 4.0',
      permission: 'BILLING_MANAGE_CONFIG'
    },
    {
      id: 'folio-series',
      title: 'Series y Folios',
      icon: <Hash size={20} />,
      description: 'Configuración de series y folios consecutivos',
      permission: 'SETTINGS_FOLIO_SERIES_VIEW'
    },
    ...(isOwner && !hasUnlimitedAccess ? [{
      id: 'subscription',
      title: 'Mi Suscripción',
      icon: <CreditCard size={20} />,
      description: 'Gestiona tu plan y facturación',
      permission: 'SETTINGS_VIEW',
      ownerOnly: true
    }] : [])
  ];

  return (
    <ProtectedRoute>
      <MenuLayout
        company={{
          name: tenant?.name || "Sistema de Gestión",
          branch: "Sucursal Principal",
          logo: branding?.logoUrl || null
        }}
        user={{
          name: user?.displayName || "Usuario",
          avatar: null,
          role: user?.role || "Usuario",
          email: user?.email || "usuario@ejemplo.com"
        }}
        options={menuOptions}
        profileOption={profileOption}
        initialConfig={{
          defaultOption: 'pos'
        }}
        showActionHistory={false}
        showSearch={false}
        enableMobileMode={true}
        initialSidebarCollapsed={false}
        footerOptions={footerOptions}
        userMenuOptions={userMenuOptions}
        onUserMenuOptionClick={handleUserMenuOptionClick}
        settingsScreens={settingsScreens}
        settingsMainComponent={SettingsMain}
        systemVersion="0.1.5"
      />
      <HelpCenter isOpen={showHelpCenter} onClose={() => setShowHelpCenter(false)} />
    </ProtectedRoute>
  );
}

// Componente principal que envuelve en Suspense
export default function POSPage() {
  return (
    <Suspense fallback={
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100vh',
        width: '100vw'
      }}>
        <div>Cargando...</div>
      </div>
    }>
      <POSPageContent />
    </Suspense>
  );
}
