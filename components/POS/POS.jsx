'use client';

import { usePOS } from './usePOS';
import { useEffect, useState, useCallback } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import PendingTicketsBar from './PendingTicketsBar';
import TicketsConcept from './TicketsConcept';
import ProductSearchList from './ProductSearchList';
import CheckoutPanel from './CheckoutPanel';
import KeyboardShortcutsHelp from './KeyboardShortcutsHelp';
import QRTicketModal from './QRTicketModal/QRTicketModal';
import Toast from '../UI/Toast/Toast';
import SimpleConfirm from '../UI/SimpleConfirm/SimpleConfirm';
import ModuleAccessDenied from '../UI/ModuleAccessDenied/ModuleAccessDenied';
import { usePlanPermissions } from '../../hooks/usePlanPermissions';
import { SkeletonTable, SkeletonCard, SkeletonLine, SkeletonBox } from '../UI/Skeleton/Skeleton';
import styles from './POS.module.css';

const POS = () => {
  const {
    currentTicket,
    pendingTickets,
    activePendingTicketId,
    searchTerm,
    toasts,
    dismissToast,
    filteredProducts,
    cashSession,
    clearTable,
    alert,
    confirmation,
    closeAlert,
    closeConfirmation,
    showError,
    showWarning,
    showInfo,
    showSuccess,
    setCurrentTicket,
    changeOperationType,
    setSearchTerm,
    addToTicket,
    updateItemQuantity,
    updateItemPrice,
    removeFromTicket,
    finalizeTicket,
    savePendingTicket,
    resumePendingTicket,
    newTicket,
    removePendingTicket,
    calculateTotals,
    onTableCleared,
    openCashSession,
    addCashMovement,
    closeCashSession,
    refetchProducts,
    mockCustomers,
    hasCashRegisterOpen,
    checkingCashRegister,
    loadingProducts,
    isLoadingTicket
  } = usePOS();

  const totals = calculateTotals(currentTicket.items);

  // Estado para mostrar ayuda de atajos
  const [showKeyboardHelp, setShowKeyboardHelp] = useState(false);

  // Estado para mostrar modal QR
  const [showQRModal, setShowQRModal] = useState(false);

  // Estado para colapsar/expandir el catálogo
  const [isCatalogCollapsed, setIsCatalogCollapsed] = useState(false);

  // Verificar permisos del plan
  const { hasModuleAccess, isLoading: isLoadingPermissions } = usePlanPermissions();

  // Callback para actualizar items del ticket
  const handleTicketsConceptChange = useCallback((items) => {
    // Actualizar el ticket con los nuevos items
    setCurrentTicket(prev => ({ ...prev, items }));
  }, [setCurrentTicket]);

  // Ref para el panel de checkout


  // Exponer funciones de alerta a componentes hijos (catálogo y tabla)
  useEffect(() => {
    window.uiAlert = {
      error: showError,
      warning: showWarning,
      info: showInfo,
      success: showSuccess
    };
    return () => {
      if (window.uiAlert) {
        delete window.uiAlert;
      }
    };
  }, [showError, showWarning, showInfo, showSuccess]);

  // Refrescar productos cuando la ventana se vuelve visible
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        // Cuando la ventana vuelve a ser visible, refrescar productos
        refetchProducts();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [refetchProducts]);

  // Escuchar eventos de actualización de productos desde otras pantallas
  useEffect(() => {
    const handleProductsUpdated = () => {
      // Cuando se edita o elimina un producto en otra pantalla, refrescar productos
      refetchProducts();
    };

    window.addEventListener('productsUpdated', handleProductsUpdated);

    return () => {
      window.removeEventListener('productsUpdated', handleProductsUpdated);
    };
  }, [refetchProducts]);

  // Operación siempre es venta (sin toggle de compra)

  const handleCustomerChange = (customer) => {
    setCurrentTicket(prev => ({ ...prev, customer }));
  };

  // Escuchar eventos para seleccionar cliente desde otras pantallas
  useEffect(() => {
    const handlePosSelectCustomer = async (event) => {
      const { customerId } = event.detail;
      if (!customerId) return;

      try {
        // Cargar cliente desde la API
        const response = await fetch(`/api/customers/${customerId}`);
        if (response.ok) {
          const data = await response.json();
          if (data.customer) {
            // Formatear cliente para el formato que espera el POS
            const customer = {
              id: data.customer.id,
              name: data.customer.name,
              email: data.customer.email,
              phone: data.customer.phone,
            };
            handleCustomerChange(customer);
            showSuccess('Cliente seleccionado', `Cliente "${customer.name}" seleccionado para la venta`);
          }
        }
      } catch (error) {
        console.error('Error loading customer:', error);
        showError('Error', 'No se pudo cargar el cliente seleccionado');
      }
    };

    window.addEventListener('posSelectCustomer', handlePosSelectCustomer);

    return () => {
      window.removeEventListener('posSelectCustomer', handlePosSelectCustomer);
    };
  }, [handleCustomerChange, showSuccess, showError]);

  const handleQRLiquidateSuccess = (transaccion) => {
    showSuccess(`Ticket ${transaccion.id_temporal} liquidado exitosamente`);
    // Podrías agregar lógica adicional aquí si es necesario
  };

  const handleQRAutocompletePOS = (recetaData) => {
    // Limpiar ticket actual
    newTicket();

    // Agregar productos al ticket
    recetaData.productos.forEach(producto => {
      addToTicket({
        id: producto.producto,
        codigo: producto.codigo,
        nombre: producto.nombre,
        precio_venta: producto.precio,
        cantidad_disponible: 999 // Asumir que hay stock suficiente
      }, producto.cantidad);
    });

    // Establecer cliente si existe
    if (recetaData.cliente) {
      setCurrentTicket(prev => ({
        ...prev,
        customer: recetaData.cliente
      }));
    }

    showSuccess(`Receta ${recetaData.recetaId} cargada en el punto de venta`);
  };

  // Ref para la tabla de conceptos


  // Atajos de teclado globales del POS
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Evitar procesar si estamos escribiendo en un input
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
        // Permitir F2, F6, F8, F9, F7 incluso en inputs
        if (['F2', 'F6', 'F8', 'F9', 'F7'].includes(e.key)) {
          e.preventDefault();

          if (e.key === 'F2') {
            const isInTicketsTable = e.target.closest('[data-area="tickets-table"]');
            const isInCheckout = e.target.closest('[data-area="checkout"]');

            if (isInTicketsTable) {
              // En tabla de conceptos: buscar producto en la fila actual
              if (window.openProductSearchInCurrentRow) {
                window.openProductSearchInCurrentRow();
              }
            } else if (isInCheckout) {
              // En checkout: buscar cliente
              if (window.openCustomerSearch) {
                window.openCustomerSearch();
              }
            }
          } else if (e.key === 'F6') {
            // Focus en monto recibido (solo si el método de pago es efectivo)
            const checkoutArea = document.querySelector('[data-area="checkout"]');
            if (checkoutArea) {
              // Buscar el botón de efectivo
              const buttons = checkoutArea.querySelectorAll('button');
              const cashButton = Array.from(buttons).find(btn => btn.textContent.includes('Efectivo'));
              if (cashButton && !cashButton.classList.contains('active')) {
                cashButton.click();
              }

              // Buscar específicamente el input de currency (monto)
              setTimeout(() => {
                const amountInput = checkoutArea.querySelector('input[data-currency-input="true"]');
                if (amountInput) {
                  amountInput.focus();
                }
              }, 100);
            }
          } else if (e.key === 'F8') {
            // Ir al área de checkout
            const checkoutArea = document.querySelector('[data-area="checkout"]');
            if (checkoutArea) {
              checkoutArea.scrollIntoView({ behavior: 'smooth', block: 'start' });
              if (currentTicket.operationType === 'purchase') {
                const finalizeBtn = Array.from(checkoutArea.querySelectorAll('button')).find(btn => btn.textContent.includes('Finalizar'));
                if (finalizeBtn) {
                  setTimeout(() => finalizeBtn.focus(), 200);
                }
              } else {
                // Asegurar que el método de pago sea efectivo
                const buttons = checkoutArea.querySelectorAll('button');
                const cashButton = Array.from(buttons).find(btn => btn.textContent.includes('Efectivo'));
                if (cashButton && !cashButton.classList.contains('active')) {
                  cashButton.click();
                }

                // Buscar específicamente el input de currency (monto)
                setTimeout(() => {
                  const amountInput = checkoutArea.querySelector('input[data-currency-input="true"]');
                  if (amountInput) {
                    amountInput.focus();
                  }
                }, 300);
              }
            }
          } else if (e.key === 'F9' || e.key === 'F7') {
            // Focus en tabla de conceptos
            const ticketsTable = document.querySelector('[data-area="tickets-table"]');
            if (ticketsTable) {
              ticketsTable.scrollIntoView({ behavior: 'smooth', block: 'start' });
              // Buscar el primer input de código disponible
              const firstCodeInput = ticketsTable.querySelector('input[data-codigo-input="true"]');
              if (firstCodeInput) {
                setTimeout(() => firstCodeInput.focus(), 200);
              }
            }
          }
        }
        return;
      }

      // Verificar si estamos dentro de la tabla de conceptos
      const isInTicketsTable = e.target.closest('[data-area="tickets-table"]');

      switch (e.key) {
        case 'F8':
          e.preventDefault();
          // Ir al área de checkout y enfocar el campo de monto
          const checkoutArea = document.querySelector('[data-area="checkout"]');
          if (checkoutArea) {
            checkoutArea.scrollIntoView({ behavior: 'smooth', block: 'start' });

            // Asegurar que el método de pago sea efectivo
            const buttons = checkoutArea.querySelectorAll('button');
            const cashButton = Array.from(buttons).find(btn => btn.textContent.includes('Efectivo'));
            if (cashButton && !cashButton.classList.contains('active')) {
              cashButton.click();
            }

            // Buscar específicamente el input de currency (monto)
            setTimeout(() => {
              const amountInput = checkoutArea.querySelector('input[data-currency-input="true"]');
              if (amountInput) {
                amountInput.focus();
              }
            }, 300);
          }
          break;



        case 'F6':
          e.preventDefault();
          // Focus en monto recibido (solo si el método de pago es efectivo)
          const checkoutAreaForF6 = document.querySelector('[data-area="checkout"]');
          if (checkoutAreaForF6) {
            // Buscar el botón de efectivo
            const buttons = checkoutAreaForF6.querySelectorAll('button');
            const cashButton = Array.from(buttons).find(btn => btn.textContent.includes('Efectivo'));
            if (cashButton && !cashButton.classList.contains('active')) {
              cashButton.click();
            }

            // Buscar específicamente el input de currency (monto)
            setTimeout(() => {
              const amountInput = checkoutAreaForF6.querySelector('input[data-currency-input="true"]');
              if (amountInput) {
                amountInput.focus();
              }
            }, 100);
          }
          break;

        case 'F7':
          e.preventDefault();
          // Focus en la tabla de conceptos para agregar productos
          const ticketsTable = document.querySelector('[data-area="tickets-table"]');
          if (ticketsTable) {
            ticketsTable.scrollIntoView({ behavior: 'smooth', block: 'start' });
            // Focus en el primer input de código
            const firstCodeInput = ticketsTable.querySelector('input[data-codigo-input="true"]');
            if (firstCodeInput) {
              setTimeout(() => firstCodeInput.focus(), 200);
            }
          }
          break;

        case 'F9':
          e.preventDefault();
          // Focus global en tabla de conceptos (siempre disponible)
          const globalTicketsTable = document.querySelector('[data-area="tickets-table"]');
          if (globalTicketsTable) {
            globalTicketsTable.scrollIntoView({ behavior: 'smooth', block: 'start' });
            const firstCodeInput = globalTicketsTable.querySelector('input[data-codigo-input="true"]');
            if (firstCodeInput) {
              setTimeout(() => firstCodeInput.focus(), 200);
            }
          }
          break;

        case 'n':
        case 'N':
          if (e.ctrlKey) {
            e.preventDefault();
            // Nuevo ticket
            newTicket();
          }
          break;

        case 'F11':
          e.preventDefault();
          // Mostrar/ocultar ayuda de atajos
          setShowKeyboardHelp(prev => !prev);
          break;

        case 'Escape':
          e.preventDefault();
          // Cerrar ayuda si está abierta
          if (showKeyboardHelp) {
            setShowKeyboardHelp(false);
          }
          break;



        default:
          break;
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [newTicket, showKeyboardHelp]);

  // Verificar permisos después de todos los hooks
  // IMPORTANTE: Este return debe ir DESPUÉS de todos los hooks
  if (!isLoadingPermissions && !hasModuleAccess('POS_ENABLED')) {
    return (
      <ModuleAccessDenied
        moduleName="Punto de Venta"
        message="El módulo de punto de venta no está disponible en tu plan actual."
        moduleCode="POS_ENABLED"
      />
    );
  }

  // Mostrar skeleton completo del POS mientras se cargan los permisos o datos iniciales
  const isInitialLoading = isLoadingPermissions || isLoadingTicket || loadingProducts || checkingCashRegister;

  if (isInitialLoading && (isLoadingPermissions || isLoadingTicket)) {
    return (
      <div className={`${styles.posContainer} ${isCatalogCollapsed ? styles.catalogCollapsedContainer : ''}`}>
        {/* Skeleton de barra de tickets pendientes */}
        <div className={styles.pendingBar}>
          <div style={{ padding: '12px 16px' }}>
            <SkeletonLine width="200px" height="20px" />
          </div>
        </div>

        {/* Skeleton de área de items del ticket */}
        <div className={styles.itemsArea}>
          <div style={{ padding: '16px' }}>
            <SkeletonTable columns={7} rows={5} showHeader={true} />
          </div>
        </div>

        {/* Skeleton de área del catálogo de productos */}
        <div className={`${styles.catalogArea} ${isCatalogCollapsed ? styles.catalogCollapsed : ''}`}>
          <div style={{ padding: '12px' }}>
            <SkeletonLine width="100%" height="40px" style={{ marginBottom: '16px' }} />
            <SkeletonTable columns={4} rows={6} showHeader={true} />
          </div>
        </div>

        {/* Skeleton del panel de checkout */}
        <div className={styles.checkoutArea}>
          <div style={{ padding: '16px' }}>
            {/* Skeleton del header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px' }}>
              <SkeletonCard showIcon={true} showSubtitle={false} />
              <SkeletonBox width="120px" height="40px" />
            </div>

            {/* Skeleton del cliente */}
            <SkeletonCard showIcon={true} showSubtitle={true} style={{ marginBottom: '24px' }} />

            {/* Skeleton de métodos de pago */}
            <div style={{ marginBottom: '24px' }}>
              <SkeletonLine width="180px" height="20px" style={{ marginBottom: '16px' }} />
              <SkeletonCard showIcon={true} showSubtitle={false} />
              <div style={{ marginTop: '12px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '12px' }}>
                <SkeletonCard showIcon={true} showSubtitle={false} />
                <SkeletonCard showIcon={true} showSubtitle={false} />
                <SkeletonCard showIcon={true} showSubtitle={false} />
              </div>
            </div>

            {/* Skeleton de totales */}
            <div style={{ marginBottom: '24px', padding: '16px', background: 'var(--md-surface-50)', borderRadius: '8px' }}>
              <SkeletonLine width="100px" height="20px" style={{ marginBottom: '16px' }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
                <SkeletonLine width="120px" height="16px" />
                <SkeletonLine width="80px" height="16px" />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
                <SkeletonLine width="100px" height="16px" />
                <SkeletonLine width="70px" height="16px" />
              </div>
              <div style={{ marginTop: '16px', paddingTop: '16px', borderTop: '1px solid var(--md-divider)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <SkeletonLine width="80px" height="24px" />
                  <SkeletonLine width="100px" height="24px" />
                </div>
              </div>
            </div>

            {/* Skeleton de botones */}
            <div style={{ display: 'flex', gap: '12px' }}>
              <SkeletonBox width="100%" height="48px" />
              <SkeletonBox width="100%" height="48px" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`${styles.posContainer} ${isCatalogCollapsed ? styles.catalogCollapsedContainer : ''}`}>
      {/* Barra de tickets pendientes - sticky top (siempre visible) */}
      <div className={styles.pendingBar}>
        <PendingTicketsBar
          pendingTickets={pendingTickets}
          activeTicketId={activePendingTicketId}
          onResumeTicket={resumePendingTicket}
          onNewTicket={newTicket}
          onRemoveTicket={removePendingTicket}
          onShowQRModal={() => setShowQRModal(true)}
          onShowKeyboardHelp={() => setShowKeyboardHelp(true)}
        />
      </div>

      {/* Área de items del ticket */}
      <div className={styles.itemsArea} data-area="tickets-table">
        <TicketsConcept
          items={currentTicket.items}
          products={filteredProducts}
          operationType={currentTicket.operationType}
          onChange={handleTicketsConceptChange}
          onAddProduct={(addProductFunction) => {
            // Guardar la función para usarla en ProductSearchList
            window.addProductToTicket = addProductFunction;
          }}
          clearTable={clearTable}
          onTableCleared={onTableCleared}
          loading={isLoadingTicket || loadingProducts}
        />
      </div>

      {/* Botón para colapsar/expandir catálogo */}
      <div className={styles.catalogToggleContainer}>
        <button
          className={styles.catalogCollapseButton}
          onClick={() => setIsCatalogCollapsed(!isCatalogCollapsed)}
          type="button"
          title={isCatalogCollapsed ? 'Expandir catálogo' : 'Colapsar catálogo'}
          aria-label={isCatalogCollapsed ? 'Expandir catálogo' : 'Colapsar catálogo'}
        >
          {isCatalogCollapsed ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>
      </div>

      {/* Área del catálogo de productos */}
      <div className={`${styles.catalogArea} ${isCatalogCollapsed ? styles.catalogCollapsed : ''}`}>
        <ProductSearchList
          products={filteredProducts}
          searchTerm={searchTerm}
          operationType={currentTicket.operationType}
          onSearchChange={setSearchTerm}
          onAddProduct={addToTicket}
          onNewTicket={newTicket}
          loading={loadingProducts}
        />
      </div>

      {/* Panel de checkout */}
      <div className={styles.checkoutArea} data-area="checkout">
        <CheckoutPanel
          ticket={currentTicket}
          totals={totals}
          cashSession={cashSession}
          hasCashRegisterOpen={hasCashRegisterOpen}
          checkingCashRegister={checkingCashRegister}
          onCustomerChange={handleCustomerChange}
          onFinalize={finalizeTicket}
          onSavePending={savePendingTicket}
          onOpenCashSession={openCashSession}
          onAddCashMovement={addCashMovement}
          onCloseCashSession={closeCashSession}
          loading={isLoadingTicket || loadingProducts || checkingCashRegister}
        />
      </div>

      {/* Toasts */}
      {(alert.open || toasts.length > 0) && (
        <div className={styles.toastContainer}>
          {alert.open && (
            <Toast
              id={`alert-${alert.type}`}
              type={alert.type}
              title={alert.title}
              message={alert.message}
              autoClose={alert.autoClose || Boolean(alert.autoCloseMs)}
              autoCloseMs={alert.autoCloseMs}
              onClose={() => closeAlert()}
            />
          )}
          {toasts.map(toast => (
            <Toast
              key={toast.id}
              id={toast.id}
              type={toast.type}
              message={toast.message}
              autoClose
              autoCloseMs={3000}
              onClose={dismissToast}
            />
          ))}
        </div>
      )}

      {/* Ayuda de atajos de teclado */}
      <KeyboardShortcutsHelp
        isVisible={showKeyboardHelp}
        onClose={() => setShowKeyboardHelp(false)}
      />

      {/* Modal QR para liquidar tickets */}
      <QRTicketModal
        isOpen={showQRModal}
        onClose={() => setShowQRModal(false)}
        onLiquidateSuccess={handleQRLiquidateSuccess}
        onAutocompletePOS={handleQRAutocompletePOS}
      />

      {/* Modal de confirmación */}
      <SimpleConfirm
        open={confirmation.open}
        title={confirmation.title}
        message={confirmation.message}
        onConfirm={confirmation.onConfirm}
        onCancel={confirmation.onCancel}
        confirmText="Confirmar"
        cancelText="Cancelar"
      />
    </div>
  );
};

export default POS;