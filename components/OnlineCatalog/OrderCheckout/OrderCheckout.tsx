'use client';

import React, { useState, useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useCart } from '@/contexts/CartContext';
import { CreateOrderRequest, CreateOrderResponse } from '@/types/order';
import { Customer } from '@/hooks/useCustomerAuth';
import { CustomerAddress, ShippingAddress } from '@/types/address';
import { AddressSelector } from '../AddressSelector';
import OnlinePaymentCheckout from '../OnlinePaymentCheckout';
import ShippingQuoteSelector from '../ShippingQuoteSelector/ShippingQuoteSelector';
import { ArrowLeft, ShoppingBag, MapPin, X, CreditCard, CheckCircle } from 'lucide-react';
import styles from './OrderCheckout.module.css';

type CheckoutStep = 'address' | 'payment' | 'success';

interface OrderCheckoutProps {
  subdomain?: string;
  customer: Customer;
  shippingAddress: CustomerAddress;
  onBack?: () => void;
  onChangeAddress?: (address: CustomerAddress) => void;
  onOrderSuccess?: (orderNumber: string) => void;
  primaryColor?: string;
  secondaryColor?: string;
}

export function OrderCheckout({ 
  subdomain, 
  customer, 
  shippingAddress: initialShippingAddress, 
  onBack,
  onChangeAddress,
  onOrderSuccess, 
  primaryColor, 
  secondaryColor 
}: OrderCheckoutProps) {
  const router = useRouter();
  const { cart, clearCart, adjustCartForStock } = useCart();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [showAddressSelector, setShowAddressSelector] = useState(false);
  const [shippingAddress, setShippingAddress] = useState<CustomerAddress>(initialShippingAddress);
  
  // Estado para pagos online
  const [step, setStep] = useState<CheckoutStep>('address');
  const [hasOnlinePayments, setHasOnlinePayments] = useState(false);
  const [checkingPayments, setCheckingPayments] = useState(true);
  const [createdOrderId, setCreatedOrderId] = useState<string | null>(null);
  const [createdOrderNumber, setCreatedOrderNumber] = useState<string | null>(null);
  // Datos del pedido para crear cuando se confirme el pago
  const [pendingOrderData, setPendingOrderData] = useState<CreateOrderRequest | null>(null);
  // Comisiones de pago online
  const [paymentFees, setPaymentFees] = useState<{
    stripeFee: number;
    platformFee: number;
    totalFees: number;
  } | null>(null);
  const [validatingStock, setValidatingStock] = useState(false);
  const [stockErrors, setStockErrors] = useState<Array<{
    productId: string;
    productName: string;
    sku: string;
    requested: number;
    available: number;
    message: string;
  }>>([]);
  // Estado para envíos EnvioClick
  const [hasShippingEnabled, setHasShippingEnabled] = useState(false);
  const [checkingShipping, setCheckingShipping] = useState(true);
  const [selectedShippingRates, setSelectedShippingRates] = useState<Array<{
    idRate: number;
    carrier: string;
    product: string;
    cost: number;
  }>>([]);
  const [shippingCost, setShippingCost] = useState(0);

  // Verificar si el comercio tiene pagos online habilitados y obtener comisiones
  useEffect(() => {
    const checkOnlinePayments = async () => {
      if (!subdomain) {
        setCheckingPayments(false);
        return;
      }

      try {
        const response = await fetch(`/api/shop/${subdomain}/payment-status`);
        if (response.ok) {
          const data = await response.json();
          const hasPayments = data.enabled === true;
          setHasOnlinePayments(hasPayments);

          // Si tiene pagos online, obtener las comisiones
          if (hasPayments && cart.items.length > 0) {
            const subtotal = cart.totalAmount;
            const tax = subtotal * 0.16;
            const productTotal = subtotal + tax;

            try {
              const feesResponse = await fetch(
                `/api/online-payments/create-intent?subtotal=${subtotal}&tax=${tax}&shippingCost=${shippingCost}`
              );
              if (feesResponse.ok) {
                const feesData = await feesResponse.json();
                setPaymentFees({
                  stripeFee: feesData.stripeFee || 0,
                  platformFee: feesData.platformFee || 0,
                  totalFees: feesData.totalFees || 0,
                });
              }
            } catch (feesErr) {
              console.error('Error obteniendo comisiones:', feesErr);
            }
          }
        }
      } catch (err) {
        console.error('Error checking payment status:', err);
      } finally {
        setCheckingPayments(false);
      }
    };

    checkOnlinePayments();
  }, [subdomain, cart.items.length, cart.totalAmount, shippingCost]);

  // Verificar si el comercio tiene envíos habilitados
  useEffect(() => {
    const checkShipping = async () => {
      if (!subdomain) {
        setCheckingShipping(false);
        return;
      }

      try {
        // Verificar si el catálogo tiene envíos habilitados
        // Esto se puede hacer verificando si hay configuración de shipping
        const response = await fetch('/api/shipping/config');
        if (response.ok) {
          const data = await response.json();
          setHasShippingEnabled(data.config?.isEnabled === true);
        }
      } catch (err) {
        console.error('Error checking shipping:', err);
      } finally {
        setCheckingShipping(false);
      }
    };

    checkShipping();
  }, [subdomain]);

  // Memoizar la función de selección de dirección para evitar re-renders
  const handleAddressSelected = useCallback((address: CustomerAddress) => {
    setShippingAddress(address);
    setShowAddressSelector(false);
    if (onChangeAddress) {
      onChangeAddress(address);
    }
  }, [onChangeAddress]);

  const formatAddress = () => {
    const parts = [
      shippingAddress.street,
      shippingAddress.numberExterior,
      shippingAddress.numberInterior,
    ].filter(Boolean);

    const line1 = parts.join(' ');
    const line2 = [shippingAddress.colony, shippingAddress.city, shippingAddress.state].filter(Boolean).join(', ');
    const line3 = `C.P. ${shippingAddress.postalCode}`;

    return { line1, line2, line3 };
  };

  const createOrder = async (): Promise<{ orderId: string; orderNumber: string } | null> => {
    // Obtener teléfono del cliente o de la dirección como fallback
    const customerPhone = customer.phone || shippingAddress.phone || '';

    // Preparar dirección de envío en el formato correcto
    const shippingAddressData: ShippingAddress = {
      firstName: shippingAddress.firstName,
      lastName: shippingAddress.lastName,
      phone: shippingAddress.phone || customerPhone,
      street: shippingAddress.street,
      numberExterior: shippingAddress.numberExterior,
      numberInterior: shippingAddress.numberInterior,
      colony: shippingAddress.colony,
      city: shippingAddress.city,
      state: shippingAddress.state,
      postalCode: shippingAddress.postalCode,
      references: shippingAddress.references,
    };

    const orderData: CreateOrderRequest = {
      source: 'ONLINE',
      customerName: customer.name,
      customerEmail: customer.email || '',
      customerPhone: customerPhone,
      customerAddress: `${shippingAddress.street} ${shippingAddress.numberExterior || ''}, ${shippingAddress.city}`,
      customerId: customer.id,
      customerAddressId: shippingAddress.id,
      shippingAddress: shippingAddressData,
      notes: notes.trim() || undefined,
      items: cart.items.map(item => ({
        productId: item.productId,
        qty: item.quantity,
        price: item.price,
      })),
    };

    const response = await fetch('/api/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(orderData),
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error || 'Error al crear el pedido');
    }

    const result: CreateOrderResponse = await response.json();

    if (result.success && result.order) {
      return { orderId: result.order.id, orderNumber: result.order.orderNumber };
    }

    throw new Error(result.error || 'Error al crear el pedido');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStockErrors([]);

    if (cart.items.length === 0) {
      setError('El carrito está vacío');
      return;
    }

    setIsSubmitting(true);
    setValidatingStock(true);

    try {
      // Validar stock antes de continuar
      if (subdomain) {
        const stockValidationResponse = await fetch(
          `/api/shop/${subdomain}/validate-cart-stock`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              items: cart.items.map(item => ({
                productId: item.productId,
                qty: item.quantity,
              })),
            }),
          }
        );

        if (!stockValidationResponse.ok) {
          throw new Error('Error al validar el stock del carrito');
        }

        const stockValidation = await stockValidationResponse.json();

        if (!stockValidation.isValid) {
          setStockErrors(stockValidation.errors || []);
          
          // Ajustar el carrito automáticamente según el stock disponible
          adjustCartForStock(
            stockValidation.errors.map((err: any) => ({
              productId: err.productId,
              available: err.available,
            }))
          );
          
          // Construir mensaje de error detallado
          const errorMessages = stockValidation.errors.map((err: any) => {
            if (err.available <= 0) {
              return `${err.productName} (SKU: ${err.sku}): Sin stock disponible - eliminado del carrito`;
            } else {
              return `${err.productName} (SKU: ${err.sku}): Cantidad ajustada de ${err.requested} a ${err.available}`;
            }
          }).join('; ');
          
          setError(`El stock de algunos productos ha cambiado. ${errorMessages}. Por favor, revisa tu carrito y vuelve a intentar.`);
          setIsSubmitting(false);
          setValidatingStock(false);
          return;
        }
      }

      setValidatingStock(false);

      // Preparar datos del pedido
      const shippingAddressData: ShippingAddress = {
        recipientName: shippingAddress.recipientName,
        phone: shippingAddress.phone || '',
        street: shippingAddress.street,
        numberExterior: shippingAddress.numberExterior,
        numberInterior: shippingAddress.numberInterior,
        colony: shippingAddress.colony,
        city: shippingAddress.city,
        state: shippingAddress.state,
        postalCode: shippingAddress.postalCode,
        references: shippingAddress.references,
      };

      // Obtener teléfono del cliente o de la dirección como fallback
      const customerPhone = customer.phone || shippingAddress.phone || '';

      // Validar datos del cliente antes de crear el pedido
      const missingCustomerFields: string[] = [];
      if (!customer.name) missingCustomerFields.push('nombre');
      if (!customer.email) missingCustomerFields.push('email');
      if (!customerPhone) missingCustomerFields.push('teléfono');
      if (!shippingAddress.street || !shippingAddress.city) missingCustomerFields.push('dirección de envío');

      if (missingCustomerFields.length > 0) {
        const fieldsText = missingCustomerFields.length === 1 
          ? missingCustomerFields[0] 
          : missingCustomerFields.slice(0, -1).join(', ') + ' y ' + missingCustomerFields[missingCustomerFields.length - 1];
        setError(`Por favor completa los siguientes datos: ${fieldsText}. Puedes actualizar tu información en tu perfil.`);
        setIsSubmitting(false);
        setValidatingStock(false);
        return;
      }

      const orderData: CreateOrderRequest = {
        source: 'ONLINE',
        customerName: customer.name,
        customerEmail: customer.email || '',
        customerPhone: customerPhone,
        customerAddress: `${shippingAddress.street} ${shippingAddress.numberExterior || ''}, ${shippingAddress.city}`,
        customerId: customer.id,
        customerAddressId: shippingAddress.id,
        shippingAddress: shippingAddressData,
        notes: notes.trim() || undefined,
        items: cart.items.map(item => ({
          productId: item.productId,
          qty: item.quantity,
          price: item.price,
        })),
      };

      // Si tiene pagos online, NO crear el pedido todavía, solo guardar datos y pasar al paso de pago
      if (hasOnlinePayments) {
        // Validar que si tiene envíos habilitados, se haya seleccionado una opción
        if (hasShippingEnabled && selectedShippingRates.length === 0) {
          setError('Debes seleccionar una opción de envío');
          setIsSubmitting(false);
          setValidatingStock(false);
          return;
        }
        setPendingOrderData(orderData);
        setStep('payment');
        setIsSubmitting(false);
      } else {
        // Sin pagos online, crear el pedido y venta (con status PENDING, sin pago)
        const result = await createOrder();
        
        if (!result) {
          throw new Error('Error al crear el pedido');
        }

        clearCart();
        if (onOrderSuccess) {
          onOrderSuccess(result.orderNumber);
        }
      }
    } catch (err) {
      console.error('Error al crear pedido:', err);
      setError(err instanceof Error ? err.message : 'Error de conexión. Por favor, intenta de nuevo.');
      setIsSubmitting(false);
      setValidatingStock(false);
    }
  };

  const handlePaymentSuccess = (orderNumber: string) => {
    // Establecer el número de pedido primero para que CheckoutClient muestre el mensaje de éxito
    setStep('success');
    setCreatedOrderNumber(orderNumber);
    
    // Notificar inmediatamente para que CheckoutClient muestre el mensaje de éxito
    if (onOrderSuccess) {
      onOrderSuccess(orderNumber);
    }
    
    // Limpiar el carrito después de un pequeño delay para que el usuario vea el mensaje
    setTimeout(() => {
      clearCart();
    }, 100);
  };

  const handlePaymentCancel = () => {
    // Volver al paso de dirección
    setStep('address');
    setPendingOrderData(null);
    setCreatedOrderId(null);
    setCreatedOrderNumber(null);
    setError('El pago fue cancelado. Puedes intentarlo de nuevo.');
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN'
    }).format(price);
  };

  const subtotal = cart.totalAmount;
  const tax = subtotal * 0.16; // 16% IVA
  const productTotal = subtotal + tax;
  // Si tiene pagos online, incluir comisiones en el total
  const serviceFee = hasOnlinePayments && paymentFees ? paymentFees.totalFees : 0;
  const total = productTotal + serviceFee + shippingCost;

  // Pantalla de éxito del pago
  if (step === 'success') {
    return (
      <div
        className={styles.container}
        style={{
          '--primary-color': primaryColor || '#007bff',
          '--secondary-color': secondaryColor || '#6c757d',
        } as React.CSSProperties}
      >
        <div className={styles.successContainer}>
          <div className={styles.successIcon}>
            <CheckCircle size={64} />
          </div>
          <h1 className={styles.successTitle}>¡Pago Exitoso!</h1>
          <p className={styles.successMessage}>
            Tu pedido <strong>#{createdOrderNumber}</strong> ha sido confirmado y pagado.
          </p>
          <p className={styles.successSubtext}>
            Recibirás un correo electrónico con los detalles de tu pedido.
          </p>
        </div>
      </div>
    );
  }

  // Pantalla de pago
  if (step === 'payment' && pendingOrderData && subdomain) {
    return (
      <div
        className={styles.container}
        style={{
          '--primary-color': primaryColor || '#007bff',
          '--secondary-color': secondaryColor || '#6c757d',
        } as React.CSSProperties}
      >
        <div className={styles.header}>
          <button 
            type="button"
            className={styles.backButton} 
            onClick={handlePaymentCancel}
          >
            <ArrowLeft size={20} />
            Volver
          </button>
          <h1 className={styles.title}>
            <CreditCard size={24} />
            Pagar Pedido
          </h1>
        </div>

        <div className={styles.paymentWrapper}>
          <OnlinePaymentCheckout
            subdomain={subdomain}
            orderData={pendingOrderData}
            subtotal={subtotal}
            tax={tax}
            shippingCost={shippingCost}
            selectedShippingRates={selectedShippingRates}
            customerName={customer.name}
            customerEmail={customer.email || undefined}
            primaryColor={primaryColor}
            onSuccess={handlePaymentSuccess}
            onCancel={handlePaymentCancel}
          />
        </div>
      </div>
    );
  }

  return (
    <div
      className={styles.container}
      style={{
        '--primary-color': primaryColor || '#007bff',
        '--secondary-color': secondaryColor || '#6c757d',
      } as React.CSSProperties}
    >
      {/* Header */}
      <div className={styles.header}>
        <button 
          type="button"
          className={styles.backButton} 
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (subdomain) {
              router.push(`/shop/${subdomain}`);
            } else if (onBack) {
              onBack();
            }
          }}
        >
          <ArrowLeft size={20} />
          Volver al Catálogo
        </button>
        <h1 className={styles.title}>Realizar Pedido</h1>
      </div>

      <div className={styles.content}>
        {/* Resumen del Pedido */}
        <div className={styles.orderSummary}>
          <h2 className={styles.sectionTitle}>
            <ShoppingBag size={20} />
            Resumen del Pedido
          </h2>

          <div className={styles.itemsList}>
            {cart.items.map((item) => (
              <div key={item.id} className={styles.orderItem}>
                <div className={styles.itemImage}>
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className={styles.productImage}
                    />
                  ) : (
                    <div className={styles.placeholderImage}>
                      <ShoppingBag size={24} />
                    </div>
                  )}
                </div>

                <div className={styles.itemDetails}>
                  <h4 className={styles.itemName}>{item.name}</h4>
                  <p className={styles.itemSku}>SKU: {item.sku}</p>
                  <div className={styles.itemQuantity}>
                    Cantidad: {item.quantity}
                  </div>
                </div>

                <div className={styles.itemPrice}>
                  {formatPrice(item.price * item.quantity)}
                </div>
              </div>
            ))}
          </div>

          <div className={styles.priceSummary}>
            <div className={styles.priceRow}>
              <span>Subtotal:</span>
              <span>{formatPrice(subtotal)}</span>
            </div>
            <div className={styles.priceRow}>
              <span>IVA (16%):</span>
              <span>{formatPrice(tax)}</span>
            </div>
            <div className={styles.priceRow}>
              <span>Total productos:</span>
              <span>{formatPrice(productTotal)}</span>
            </div>
            {hasOnlinePayments && paymentFees && paymentFees.totalFees > 0 && (
              <div className={styles.priceRow}>
                <span className={styles.feeLabel}>
                  Comisión de servicio
                  <span className={styles.feeTooltip} title="Incluye procesamiento de pago con tarjeta">ⓘ</span>
                </span>
                <span>{formatPrice(paymentFees.totalFees)}</span>
              </div>
            )}
            {hasShippingEnabled && shippingCost > 0 && (
              <div className={styles.priceRow}>
                <span>Envío:</span>
                <span>{formatPrice(shippingCost)}</span>
              </div>
            )}
            <div className={styles.priceRowTotal}>
              <span>Total{hasOnlinePayments ? ' a pagar' : ''}:</span>
              <span>{formatPrice(total)}</span>
            </div>
          </div>
        </div>

        {/* Información de Envío y Confirmación */}
        <form onSubmit={handleSubmit} className={styles.form}>
          <h2 className={styles.sectionTitle}>
            <MapPin size={20} />
            Dirección de Envío
          </h2>

          {error && (
            <div className={styles.errorMessage}>
              {error}
              {stockErrors.length > 0 && (
                <div style={{ marginTop: '12px' }}>
                  <strong>Productos con problemas de stock:</strong>
                  <ul style={{ marginTop: '8px', paddingLeft: '20px' }}>
                    {stockErrors.map((err, idx) => (
                      <li key={idx} style={{ marginBottom: '4px' }}>
                        <strong>{err.productName}</strong> (SKU: {err.sku}): 
                        Solicitado {err.requested}, Disponible {err.available}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          <div className={styles.addressCard}>
            <div className={styles.addressCardHeader}>
              <MapPin size={18} className={styles.addressIcon} />
              <h3 className={styles.addressCardTitle}>Dirección de Envío</h3>
            </div>
            
            <div className={styles.addressContent}>
              <div className={styles.addressLabel}>{shippingAddress.label}</div>
              <div className={styles.addressRecipient}>
                <strong>{shippingAddress.firstName} {shippingAddress.lastName}</strong>
              </div>
              <div className={styles.addressDetails}>
                <div className={styles.addressLine}>{formatAddress().line1}</div>
                <div className={styles.addressLine}>{formatAddress().line2}</div>
                <div className={styles.addressLine}>{formatAddress().line3}</div>
                {shippingAddress.references && (
                  <div className={styles.addressReferences}>
                    <span className={styles.addressRefLabel}>Referencias:</span> {shippingAddress.references}
                  </div>
                )}
                {shippingAddress.phone && (
                  <div className={styles.addressPhone}>
                    <span className={styles.addressPhoneLabel}>Teléfono:</span> {shippingAddress.phone}
                  </div>
                )}
              </div>
            </div>

            <div className={styles.addressActions}>
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setShowAddressSelector(true);
                }}
                className={styles.changeAddressButton}
                disabled={isSubmitting}
              >
                Cambiar Dirección
              </button>
            </div>
          </div>

          {/* Selector de envío EnvioClick */}
          {hasShippingEnabled && !checkingShipping && hasOnlinePayments && (
            <div className={styles.shippingSection}>
              <ShippingQuoteSelector
                subdomain={subdomain || ''}
                cartItems={cart.items.map(item => ({
                  productId: item.productId,
                  qty: item.quantity,
                }))}
                destinationAddress={{
                  street: shippingAddress.street,
                  numberExterior: shippingAddress.numberExterior,
                  postalCode: shippingAddress.postalCode,
                  colony: shippingAddress.colony,
                }}
                onSelect={(rates) => {
                  setSelectedShippingRates(rates);
                  const totalShipping = rates.reduce((sum, r) => sum + r.cost, 0);
                  setShippingCost(totalShipping);
                }}
                selectedRates={selectedShippingRates}
                primaryColor={primaryColor}
              />
            </div>
          )}

          <div className={styles.formGroup}>
            <label htmlFor="notes" className={styles.label}>
              Notas Adicionales (Opcional)
            </label>
            <textarea
              id="notes"
              name="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className={styles.textarea}
              placeholder="Instrucciones especiales para tu pedido..."
              rows={3}
            />
          </div>

          <div className={styles.formActions}>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (subdomain) {
                  router.push(`/shop/${subdomain}`);
                } else if (onBack) {
                  onBack();
                }
              }}
              className={styles.cancelButton}
              disabled={isSubmitting}
            >
              <ArrowLeft size={16} />
              Volver al Catálogo
            </button>
            <button
              type="submit"
              className={styles.submitButton}
              disabled={isSubmitting || cart.items.length === 0 || checkingPayments || validatingStock}
            >
              {isSubmitting || checkingPayments || validatingStock ? (
                <>
                  <div className={styles.spinner} />
                  {checkingPayments ? 'Verificando...' : validatingStock ? 'Validando stock...' : 'Procesando...'}
                </>
              ) : hasOnlinePayments ? (
                <>
                  <CreditCard size={16} />
                  Continuar al Pago
                </>
              ) : (
                <>
                  Confirmar Pedido
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Modal para seleccionar/cambiar dirección */}
      {showAddressSelector && (
        <div 
          className={styles.addressModalOverlay}
          onClick={(e) => {
            // Cerrar modal solo si se hace clic en el overlay, no en el contenido
            if (e.target === e.currentTarget) {
              setShowAddressSelector(false);
            }
          }}
        >
          <div 
            className={styles.addressModalContent}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.addressModalHeader}>
              <h2 className={styles.addressModalTitle}>Seleccionar Dirección de Envío</h2>
              <button
                type="button"
                onClick={() => setShowAddressSelector(false)}
                className={styles.addressModalClose}
              >
                <X size={24} />
              </button>
            </div>
            <div className={styles.addressModalBody}>
              <AddressSelector
                key={`address-selector-${showAddressSelector}`}
                customerId={customer.id}
                onAddressSelected={handleAddressSelected}
                primaryColor={primaryColor}
                hideHeader={true}
                hideDescription={true}
                autoSelectDefault={false}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
