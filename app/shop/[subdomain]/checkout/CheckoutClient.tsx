'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useCart } from '@/contexts/CartContext';
import { useCustomerAuth } from '@/contexts/CustomerAuthContext';
import { AuthRequired } from '@/components/OnlineCatalog/AuthRequired';
import { AddressSelector } from '@/components/OnlineCatalog/AddressSelector';
import { OrderCheckout } from '@/components/OnlineCatalog/OrderCheckout';
import { CheckCircle, ShoppingBag } from 'lucide-react';
import styles from './checkout.module.css';
import { CatalogConfigBasic } from '@/lib/catalog/getCatalogConfig';
import { CustomerAddress } from '@/types/address';

interface CheckoutClientProps {
  subdomain: string;
  catalogConfig: CatalogConfigBasic;
}

type CheckoutStep = 'auth' | 'address' | 'confirm';

export default function CheckoutClient({ subdomain, catalogConfig }: CheckoutClientProps) {
  const router = useRouter();
  const { cart } = useCart();
  const { customer, isLoading: isLoadingAuth } = useCustomerAuth();
  const [orderNumber, setOrderNumber] = useState<string | null>(null);
  const [selectedAddress, setSelectedAddress] = useState<CustomerAddress | null>(null);
  const [step, setStep] = useState<CheckoutStep>('auth');
  const [isLoading, setIsLoading] = useState(true);
  const [hasRedirected, setHasRedirected] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);
  const [cartLoaded, setCartLoaded] = useState(false);

  // Efecto para inicializar el componente
  useEffect(() => {
    // Dar más tiempo para que el carrito se cargue desde localStorage
    const timer = setTimeout(() => {
      setIsInitialized(true);
      setCartLoaded(true);
    }, 500);

    return () => clearTimeout(timer);
  }, []);

  // Efecto para determinar el paso inicial basado en la autenticación
  useEffect(() => {
    if (isLoadingAuth || !isInitialized || !cartLoaded) {
      setIsLoading(true);
      return;
    }

    // Si hay customer autenticado, ir directamente al paso de dirección
    if (customer) {
      // Solo cambiar el step si no hay dirección seleccionada aún
      if (!selectedAddress) {
        setStep('address');
      }
    }
    // Si no hay customer, el componente mostrará AuthRequired automáticamente
    // pero no cambiamos el step aquí para evitar parpadeos

    setIsLoading(false);
  }, [customer, isLoadingAuth, isInitialized, cartLoaded, selectedAddress]);

  // Efecto para manejar la lógica de redirección
  useEffect(() => {
    if (!isInitialized || !cartLoaded) return;

    // Solo redirigir si el carrito está vacío, no hemos redirigido antes, y no hay pedido completado
    if (cart.items.length === 0 && !hasRedirected && !orderNumber) {
      const redirectTimer = setTimeout(() => {
        if (subdomain) {
          setHasRedirected(true);
          router.push(`/shop/${subdomain}`);
        }
      }, 500);

      return () => clearTimeout(redirectTimer);
    }
  }, [cart.items.length, router, subdomain, hasRedirected, orderNumber, isInitialized, cartLoaded]);

  const handleBack = () => {
    // Si estamos en confirmación, volver a seleccionar dirección (pero mantener la selección)
    if (step === 'confirm' && selectedAddress) {
      setStep('address');
      // No limpiamos selectedAddress para que siga seleccionada en el selector
    } else if (subdomain) {
      // En cualquier otro caso, volver al catálogo
      router.push(`/shop/${subdomain}`);
    }
  };

  const handleAddressSelected = (address: CustomerAddress) => {
    setSelectedAddress(address);
    setStep('confirm');
  };

  const handleOrderSuccess = (newOrderNumber: string) => {
    setOrderNumber(newOrderNumber);
  };

  // Mostrar loading mientras se inicializa
  if (isLoading || isLoadingAuth || !isInitialized || !cartLoaded) {
    return (
      <div className={styles.skeletonContainer}>
        {/* Header Skeleton */}
        <div className={styles.skeletonHeader}>
          <div className={styles.skeletonBackButton}></div>
          <div className={styles.skeletonTitle}></div>
        </div>

        {/* Content Skeleton */}
        <div className={styles.skeletonContent}>
          <div className={styles.skeletonOrderSummary}>
            <div className={styles.skeletonSectionTitle}></div>
            {[1, 2, 3].map((i) => (
              <div key={i} className={styles.skeletonItem}>
                <div className={styles.skeletonItemImage}></div>
                <div className={styles.skeletonItemDetails}>
                  <div className={styles.skeletonItemName}></div>
                  <div className={styles.skeletonItemSku}></div>
                  <div className={styles.skeletonItemQuantity}></div>
                </div>
                <div className={styles.skeletonItemPrice}></div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Si el carrito está vacío y no hay pedido completado, mostrar mensaje
  if (cart.items.length === 0 && !orderNumber) {
    return (
      <div className={styles.emptyCartContainer}>
        <div className={styles.emptyCartContent}>
          <ShoppingBag size={64} className={styles.emptyCartIcon} />
          <h2>Tu carrito está vacío</h2>
          <p>No hay productos para realizar un pedido.</p>
          <button
            onClick={() => subdomain && router.push(`/shop/${subdomain}`)}
            className={styles.continueShoppingButton}
          >
            <ShoppingBag size={16} />
            Continuar Comprando
          </button>
        </div>
      </div>
    );
  }

  // Si el pedido fue exitoso, mostrar confirmación
  if (orderNumber) {
    return (
      <div className={styles.successContainer}>
        <div className={styles.successContent}>
          <div className={styles.successIcon}>
            <CheckCircle size={64} />
          </div>
          <h1 className={styles.successTitle}>¡Pedido Realizado con Éxito!</h1>
          <p className={styles.successMessage}>
            Tu pedido ha sido confirmado y pagado exitosamente. Recibirás un correo electrónico con los detalles de tu pedido.
          </p>
          <div className={styles.orderInfo}>
            <p className={styles.orderNumber}>
              <strong>Número de Pedido:</strong> #{orderNumber}
            </p>
            <p className={styles.orderNote}>
              Guarda este número para futuras referencias.
            </p>
          </div>
          <div className={styles.successActions}>
            <button
              onClick={() => subdomain && router.push(`/shop/${subdomain}`)}
              className={styles.continueButton}
            >
              <ShoppingBag size={16} />
              Continuar Comprando
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Si hay customer autenticado, mostrar el flujo normal
  if (customer) {
    // Paso 2: Seleccionar dirección de envío
    if (step === 'address' || !selectedAddress) {
      return (
        <div className={styles.pageContainer}>
          <AddressSelector
            customerId={customer.id}
            onAddressSelected={handleAddressSelected}
            primaryColor={catalogConfig.primaryColor}
          />
        </div>
      );
    }

    // Paso 3: Confirmar pedido
    if (step === 'confirm' && selectedAddress) {
      // Adaptar el customer del contexto al formato esperado por OrderCheckout
      const customerForCheckout = {
        id: customer.id,
        tenantId: customer.tenantId,
        name: customer.name,
        email: customer.email || undefined,
        phone: customer.phone || undefined,
        taxId: undefined,
        street: undefined,
        numberExterior: undefined,
        numberInterior: undefined,
        colony: undefined,
        city: undefined,
        state: undefined,
        postalCode: undefined,
        regimenFiscal: undefined,
        usoCFDI: undefined,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      return (
        <div className={styles.pageContainer}>
        <OrderCheckout
          subdomain={subdomain}
          customer={customerForCheckout}
          shippingAddress={selectedAddress}
          onBack={handleBack}
          onChangeAddress={(newAddress) => {
            setSelectedAddress(newAddress);
          }}
          onOrderSuccess={handleOrderSuccess}
          primaryColor={catalogConfig.primaryColor}
          secondaryColor={catalogConfig.secondaryColor}
        />
        </div>
      );
    }
  }

  // Paso 1: Requiere autenticación - SOLO mostrar si NO está cargando Y NO hay customer
  // Esta es la última verificación para evitar mostrar AuthRequired cuando hay sesión
  if (isLoadingAuth === false && customer === null) {
    return (
      <div className={styles.pageContainer}>
        <AuthRequired
          subdomain={subdomain}
          primaryColor={catalogConfig.primaryColor}
          onLoginSuccess={async () => {
            // El contexto se actualizará automáticamente después del login
            // Esperar un momento y refrescar el customer
            await new Promise(resolve => setTimeout(resolve, 200));
            setStep('address');
          }}
        />
      </div>
    );
  }

  // Si aún está cargando, mostrar skeleton (ya manejado arriba)
  // Si llegamos aquí sin customer pero isLoadingAuth es true, mostrar skeleton
  return (
    <div className={styles.skeletonContainer}>
      <div className={styles.skeletonHeader}>
        <div className={styles.skeletonBackButton}></div>
        <div className={styles.skeletonTitle}></div>
      </div>
      <div className={styles.skeletonContent}>
        <div className={styles.skeletonOrderSummary}>
          <div className={styles.skeletonSectionTitle}></div>
        </div>
      </div>
    </div>
  );
}

