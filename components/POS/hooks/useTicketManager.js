import { useState, useCallback, useEffect, useRef } from 'react';
import { useMockAlert } from '../../../hooks/useMockPOS';
import {
  loadPOSState,
  savePOSState,
  clearPOSState,
  loadPendingTickets,
  savePendingTickets,
  saveActiveTicketId,
  loadActiveTicketId,
  clearActiveTicketId,
} from '../utils/localStorage';

const TICKET_SEQUENCE_STORAGE_KEY = 'pos_pending_ticket_sequence_counter';

const formatTicketNumber = (sequence) => {
  const normalized = Number(sequence) || 0;
  return `#${String(normalized).padStart(4, '0')}`;
};

const generateTicketId = () => `ticket-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

const getNextPendingTicketSequence = () => {
  if (typeof window === 'undefined') {
    return Date.now();
  }

  try {
    const currentRaw = window.localStorage.getItem(TICKET_SEQUENCE_STORAGE_KEY);
    const current = Number(currentRaw) || 0;
    const next = current + 1;
    window.localStorage.setItem(TICKET_SEQUENCE_STORAGE_KEY, String(next));
    return next;
  } catch (error) {
    console.error('Error generando secuencia de ticket pendiente:', error);
    return Date.now();
  }
};

const normalizePendingTicketOnLoad = (ticket) => {
  const base = ticket || {};
  const createdAt = base.createdAt || new Date().toISOString();
  const sequence = typeof base.sequence === 'number'
    ? base.sequence
    : getNextPendingTicketSequence();

  return {
    ...base,
    id: base.id || generateTicketId(),
    sequence,
    number: base.number || formatTicketNumber(sequence),
    createdAt,
    updatedAt: base.updatedAt || createdAt,
    status: base.status || 'pending',
    autoSaved: Boolean(base.autoSaved),
  };
};

// Función para cargar el cliente por defecto "PÚBLICO GENERAL"
const loadDefaultCustomer = async () => {
  try {
    const response = await fetch('/api/customers?search=PÚBLICO GENERAL&limit=50');
    if (response.ok) {
      const data = await response.json();
      const publicCustomer = data.customers.find(c => c.isSystem);
      if (publicCustomer) {
        return publicCustomer;
      }
    }
  } catch (error) {
    console.error('Error cargando cliente por defecto:', error);
  }
  // Fallback: cliente genérico si no se puede cargar
  return {
    id: 'default',
    name: 'PÚBLICO GENERAL',
    email: null,
    phone: null,
    isSystem: true
  };
};

export const useTicketManager = () => {
  const alertHook = useMockAlert();
  const [defaultCustomer, setDefaultCustomer] = useState(null);
  const [isLoadingDefault, setIsLoadingDefault] = useState(true);

  // Cargar cliente por defecto al montar
  useEffect(() => {
    const initializeDefaultCustomer = async () => {
      const customer = await loadDefaultCustomer();
      setDefaultCustomer(customer);
      setIsLoadingDefault(false);
      
      // Si no hay ticket guardado, inicializar con el cliente por defecto
      const savedState = loadPOSState();
      if (!savedState || !savedState.items || savedState.items.length === 0) {
        setCurrentTicket(prev => ({
          ...prev,
          items: Array.isArray(prev.items) ? prev.items : [],
          customer: customer,
          operationType: prev.operationType || 'sale'
        }));
      }
    };
    initializeDefaultCustomer();
  }, []);

  // Estado del ticket actual - cargar desde localStorage si existe
  const initialDataRef = useRef(null);

  if (initialDataRef.current === null) {
    const storedPending = loadPendingTickets();
    const normalizedPending = Array.isArray(storedPending)
      ? storedPending.map(normalizePendingTicketOnLoad)
      : [];

    const savedState = loadPOSState();
    const savedActiveId = loadActiveTicketId();

    const selectTicketFromPending = (ticket) => {
      if (!ticket) return null;
      return {
        id: ticket.id || generateTicketId(),
        sequence: ticket.sequence,
        number: ticket.number,
        items: Array.isArray(ticket.items) ? ticket.items : [],
        customer: ticket.customer || null,
        operationType: ticket.operationType || 'sale',
        createdAt: ticket.createdAt || new Date().toISOString(),
        updatedAt: ticket.updatedAt || ticket.createdAt || new Date().toISOString(),
        status: ticket.status || 'pending',
        autoSaved: ticket.autoSaved ?? true
      };
    };

    let initialTicket = null;

    if (savedState && Array.isArray(savedState.items) && savedState.items.length > 0) {
      initialTicket = {
        ...savedState,
        id: savedState.id || generateTicketId(),
        createdAt: savedState.createdAt || new Date().toISOString()
      };
    }

    if (!initialTicket) {
      let candidate = null;
      if (savedActiveId) {
        candidate = normalizedPending.find(ticket => ticket.id === savedActiveId) || null;
      }
      if (!candidate && normalizedPending.length > 0) {
        candidate = normalizedPending[normalizedPending.length - 1];
      }
      if (candidate) {
        initialTicket = selectTicketFromPending(candidate);
      }
    }

    if (!initialTicket) {
      initialTicket = {
        id: generateTicketId(),
        items: [],
        customer: null,
        operationType: 'sale',
        createdAt: new Date().toISOString()
      };
    }

    const initialActiveId = (() => {
      if (savedActiveId && normalizedPending.some(ticket => ticket.id === savedActiveId)) {
        return savedActiveId;
      }
      return initialTicket.id;
    })();

    if (initialActiveId) {
      saveActiveTicketId(initialActiveId);
    } else {
      clearActiveTicketId();
    }

    initialDataRef.current = {
      pendingTickets: normalizedPending,
      currentTicket: initialTicket,
      activeTicketId: initialActiveId
    };
  }

  const [pendingTickets, setPendingTickets] = useState(initialDataRef.current.pendingTickets);
  const [currentTicket, setCurrentTicket] = useState(initialDataRef.current.currentTicket);
  const [activeTicketId, setActiveTicketIdState] = useState(initialDataRef.current.activeTicketId);

  const setActiveTicketId = useCallback((ticketId) => {
    setActiveTicketIdState(ticketId);
    if (ticketId) {
      saveActiveTicketId(ticketId);
    } else {
      clearActiveTicketId();
    }
  }, [setActiveTicketIdState]);
  
  const [isInitialized, setIsInitialized] = useState(false);
  const lastSyncedTicketSnapshot = useRef(null);
  const isRemovingTicketRef = useRef(false);

  // Estado para controlar la limpieza de la tabla
  const [clearTable, setClearTable] = useState(false);

  // Marcar como inicializado
  useEffect(() => {
    setIsInitialized(true);
  }, []);

  // Persistir estado del ticket actual cuando cambia (solo después de inicializar)
  useEffect(() => {
    if (!isInitialized) return;

    // Guardar automáticamente si hay items en el ticket
    if (currentTicket.items && currentTicket.items.length > 0) {
      savePOSState({ currentTicket });
    } else {
      // Limpiar si no hay items
      clearPOSState();
    }
    if (currentTicket?.id) {
      saveActiveTicketId(currentTicket.id);
    } else {
      clearActiveTicketId();
    }
  }, [currentTicket, isInitialized]);

  // Persistir tickets pendientes cuando cambian (solo después de inicializar)
  useEffect(() => {
    if (!isInitialized) return;
    savePendingTickets(pendingTickets);
  }, [pendingTickets, isInitialized]);

  // Función para limpiar la tabla de conceptos
  const clearTicketsTable = useCallback(() => {
    setClearTable(true);
  }, []);

  // Función llamada cuando la tabla fue limpiada
  const onTableCleared = useCallback(() => {
    setClearTable(false);
  }, []);

  const focusTicketsTable = useCallback(() => {
    setTimeout(() => {
      const ticketsTable = document.querySelector('[data-area="tickets-table"]');
      if (ticketsTable) {
        ticketsTable.scrollIntoView({ behavior: 'smooth', block: 'start' });
        const firstCodeInput = ticketsTable.querySelector('input[data-codigo-input="true"]');
        if (firstCodeInput) {
          firstCodeInput.focus();
        }
      }
    }, 400);
  }, []);

  // Función para cambiar el tipo de operación y resetear la tabla
  const changeOperationType = useCallback((newOperationType) => {
    if (currentTicket.operationType !== newOperationType) {
      const nextTicket = {
        id: generateTicketId(),
        items: [],
        customer: defaultCustomer || currentTicket.customer,
        operationType: newOperationType,
        createdAt: new Date().toISOString()
      };

      setCurrentTicket(nextTicket);
      setActiveTicketId(nextTicket.id);

      clearTicketsTable();
      focusTicketsTable();
    }
  }, [currentTicket.operationType, defaultCustomer, currentTicket.customer, clearTicketsTable, focusTicketsTable, setActiveTicketId]);

  // Función para agregar productos al ticket
  const addToTicket = useCallback((product, priceId = 'retail', quantity = 1) => {
    const selectedPrice = product.prices?.find(p => p.id === priceId) ||
      { id: 'retail', amount: product.price };

    // Validar stock disponible antes de agregar
    const availableStock = product.stock || 0;
    const currentQuantityInTicket = currentTicket.items
      .filter(item => item.productId === product.id && item.priceId === priceId)
      .reduce((total, item) => total + item.quantity, 0);

    const totalRequestedQuantity = currentQuantityInTicket + quantity;

    if (totalRequestedQuantity > availableStock) {
      const maxCanAdd = Math.max(0, availableStock - currentQuantityInTicket);
      if (maxCanAdd === 0) {
        alertHook.showWarning(
          'Stock insuficiente',
          `${product.name} no tiene stock disponible. Stock total: ${product.stockTotal || 0}, Apartados: ${product.stockApartados || 0}, Disponible: ${availableStock}`
        );
        return;
      } else {
        alertHook.showWarning(
          'Cantidad ajustada',
          `Solo se pueden agregar ${maxCanAdd} unidades de ${product.name}. Stock disponible: ${availableStock}`
        );
        quantity = maxCanAdd;
      }
    }

    setCurrentTicket(prev => {
      const existingItemIndex = prev.items.findIndex(
        item => item.productId === product.id && item.priceId === priceId
      );

      let newItems;
      if (existingItemIndex >= 0) {
        // Merge: suma cantidad
        newItems = prev.items.map((item, index) =>
          index === existingItemIndex
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
      } else {
        // Nuevo item
        const newItem = {
          id: `${product.id}-${priceId}-${Date.now()}`,
          productId: product.id,
          productIdTemporal: product.idTemporal || null,
          priceId,
          name: product.name,
          sku: product.sku,
          unitPrice: selectedPrice.amount,
          quantity,
          subtotal: selectedPrice.amount * quantity,
          // Incluir información de impuestos del producto
          hasTax: product.hasTax || false,
          ivaRate: product.ivaRate || 0,
          iepsRate: product.iepsRate || 0
        };
        newItems = [...prev.items, newItem];
      }

      return { ...prev, items: newItems };
    });
  }, [currentTicket.items]); // Removido alertHook de las dependencias

  // Función para actualizar cantidad de un item
  const updateItemQuantity = useCallback((itemId, newQuantity, filteredProducts) => {
    if (newQuantity <= 0) {
      removeFromTicket(itemId);
      return;
    }

    // Validar que la nueva cantidad no exceda el stock disponible
    setCurrentTicket(prev => {
      const item = prev.items.find(i => i.id === itemId);
      if (!item) return prev;

      // Buscar el producto en filteredProducts para obtener stock disponible
      const product = filteredProducts.find(p => p.id === item.productId);
      if (!product) return prev;

      const availableStock = product.stock || 0;

      if (newQuantity > availableStock) {
        alertHook.showWarning(
          'Cantidad excedida',
          `No se puede vender ${newQuantity} unidades de ${item.name}. Stock disponible: ${availableStock}`
        );
        return prev;
      }

      return {
        ...prev,
        items: prev.items.map(item =>
          item.id === itemId
            ? { ...item, quantity: newQuantity, subtotal: item.unitPrice * newQuantity }
            : item
        )
      };
    });
  }, []); // Removido alertHook de las dependencias

  // Función para actualizar precio de un item
  const updateItemPrice = useCallback((itemId, newPriceId, filteredProducts) => {
    setCurrentTicket(prev => {
      const item = prev.items.find(i => i.id === itemId);
      if (!item) return prev;

      const product = filteredProducts.find(p => p.id === item.productId);
      const newPrice = product?.prices?.find(p => p.id === newPriceId) ||
        { id: 'retail', amount: product?.price || 0 };

      return {
        ...prev,
        items: prev.items.map(i =>
          i.id === itemId
            ? {
              ...i,
              priceId: newPriceId,
              unitPrice: newPrice.amount,
              subtotal: newPrice.amount * i.quantity
            }
            : i
        )
      };
    });
  }, []);

  // Función para remover item del ticket
  const removeFromTicket = useCallback((itemId) => {
    setCurrentTicket(prev => ({
      ...prev,
      items: prev.items.filter(item => item.id !== itemId)
    }));
  }, []);

  // Calcular totales (usando la función correcta que respeta hasTax de cada producto)
  const calculateTotals = useCallback((items) => {
    let subtotal = 0;
    let tax = 0;

    items.forEach(item => {
      const itemSubtotal = parseFloat(item.subtotal) || 0;
      subtotal += itemSubtotal;

      if (item.hasTax) {
        const ivaRate = item.ivaRate ? parseFloat(item.ivaRate) : 0;
        const iepsRate = item.iepsRate ? parseFloat(item.iepsRate) : 0;
        const itemTax = itemSubtotal * (ivaRate + iepsRate);
        tax += itemTax;
      }
    });

    const total = subtotal + tax;

    return {
      subtotal,
      iva: tax,
      total
    };
  }, []);

  const buildPendingTicket = useCallback((ticket, options = {}) => {
    const allowEmpty = Boolean(options.allowEmpty);

    if (!ticket || !Array.isArray(ticket.items)) {
      if (!allowEmpty) {
        return null;
      }
    }

    const items = Array.isArray(ticket?.items) ? ticket.items : [];
    if (!allowEmpty && items.length === 0) {
      return null;
    }

    const nowISO = new Date().toISOString();
    const desiredSequence = options.sequence ?? ticket?.sequence;
    const existingSequence = typeof desiredSequence === 'number'
      ? desiredSequence
      : getNextPendingTicketSequence();

    const desiredId = options.id ?? ticket?.id;
    const id = desiredId || generateTicketId();

    const createdAt = options.createdAt || ticket?.createdAt || nowISO;

    const updatedAt = options.updatedAt || nowISO;

    return {
      id,
      sequence: existingSequence,
      number: options.number || ticket?.number || formatTicketNumber(existingSequence),
      items,
      customer: ticket?.customer || null,
      operationType: ticket?.operationType || 'sale',
      createdAt,
      updatedAt,
      totals: calculateTotals(items),
      status: options.status || ticket?.status || 'pending',
      autoSaved: options.autoSaved ?? ticket?.autoSaved ?? false
    };
  }, [calculateTotals]);

  const upsertPendingTicket = useCallback((ticketData) => {
    if (!ticketData) return ticketData;

    setPendingTickets(prev => {
      const existingIndex = prev.findIndex(item => item.id === ticketData.id);
      const nextList = existingIndex >= 0
        ? prev.map(item => (item.id === ticketData.id ? ticketData : item))
        : [...prev, ticketData];

      return nextList
        .slice()
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    });

    return ticketData;
  }, []);

  const persistCurrentTicketAsPending = useCallback((options = {}) => {
    const allowEmpty = Boolean(options.allowEmpty);

    if ((!currentTicket.items || currentTicket.items.length === 0) && !allowEmpty) {
      return null;
    }

    const pending = buildPendingTicket(currentTicket, {
      ...options,
      allowEmpty
    });
    if (!pending) return null;

    upsertPendingTicket(pending);

    setCurrentTicket(prev => {
      if (!prev || prev.id !== pending.id) {
        return prev;
      }
      const needsUpdate =
        prev.sequence !== pending.sequence ||
        prev.number !== pending.number ||
        prev.status !== pending.status ||
        prev.autoSaved !== pending.autoSaved ||
        prev.createdAt !== pending.createdAt;

      if (!needsUpdate) {
        return prev;
      }

      return {
        ...prev,
        sequence: pending.sequence,
        number: pending.number,
        status: pending.status,
        autoSaved: pending.autoSaved,
        createdAt: pending.createdAt
      };
    });

    return pending;
  }, [currentTicket, buildPendingTicket, upsertPendingTicket, setCurrentTicket]);

  // Asegurar que el ticket activo exista en la lista de pendientes (ej. ticket recién creado)
  useEffect(() => {
    if (!isInitialized || !currentTicket?.id) {
      return;
    }

    const snapshot = JSON.stringify({
      id: currentTicket.id,
      items: currentTicket.items,
      customer: currentTicket.customer,
      operationType: currentTicket.operationType
    });

    if (isRemovingTicketRef.current) {
      lastSyncedTicketSnapshot.current = snapshot;
      isRemovingTicketRef.current = false;
      return;
    }

    if (lastSyncedTicketSnapshot.current === snapshot) {
      return;
    }

    lastSyncedTicketSnapshot.current = snapshot;

    persistCurrentTicketAsPending({
      allowEmpty: true,
      autoSaved: currentTicket.autoSaved ?? true,
      sequence: currentTicket.sequence,
      number: currentTicket.number,
      status: currentTicket.status,
      createdAt: currentTicket.createdAt,
      updatedAt: new Date().toISOString()
    });
  }, [
    currentTicket,
    isInitialized,
    persistCurrentTicketAsPending
  ]);

  const savePendingTicket = useCallback(() => {
    if (!currentTicket.items || currentTicket.items.length === 0) {
      alertHook.showWarning(
        'Ticket vacío',
        'Agrega productos para guardar el ticket como pendiente.'
      );
      return;
    }

    const pending = persistCurrentTicketAsPending({ autoSaved: false });
    if (!pending) return;

    alertHook.showSuccess(
      `Ticket ${pending.number}`,
      'Ticket guardado como pendiente.',
      true,
      3000
    );

    const nextTicket = {
      id: generateTicketId(),
      items: [],
      customer: defaultCustomer || currentTicket.customer,
      operationType: currentTicket.operationType,
      createdAt: new Date().toISOString()
    };

    setCurrentTicket(nextTicket);
    setActiveTicketId(nextTicket.id);
    clearTicketsTable();
    focusTicketsTable();
  }, [currentTicket, defaultCustomer, persistCurrentTicketAsPending, alertHook, clearTicketsTable, focusTicketsTable]);

  const resumePendingTicket = useCallback((ticketId) => {
    if (!ticketId || ticketId === currentTicket.id) {
      return;
    }

    persistCurrentTicketAsPending({
      allowEmpty: true,
      autoSaved: currentTicket.autoSaved ?? true,
      sequence: currentTicket.sequence,
      number: currentTicket.number,
      status: currentTicket.status,
      createdAt: currentTicket.createdAt,
      updatedAt: new Date().toISOString()
    });

    const ticket = pendingTickets.find(t => t.id === ticketId);
    if (!ticket) return;

    clearTicketsTable();
    setActiveTicketId(ticketId);

    const refreshed = buildPendingTicket(ticket, {
      id: ticket.id,
      sequence: ticket.sequence,
      number: ticket.number,
      createdAt: ticket.createdAt,
      status: ticket.status,
      autoSaved: ticket.autoSaved
    });

    if (refreshed) {
      upsertPendingTicket({ ...refreshed, updatedAt: new Date().toISOString() });
    }

    setTimeout(() => {
      setCurrentTicket({
        ...ticket,
        id: ticket.id,
        sequence: ticket.sequence,
        number: ticket.number,
        items: ticket.items,
        customer: ticket.customer,
        operationType: ticket.operationType,
        createdAt: ticket.createdAt
      });
    }, 200);

    alertHook.showInfo(
      `Ticket ${ticket.number}`,
      'Ticket pendiente listo para continuar.',
      { autoClose: true, autoCloseMs: 3000 }
    );
  }, [
    pendingTickets,
    clearTicketsTable,
    buildPendingTicket,
    upsertPendingTicket,
    alertHook,
    currentTicket,
    persistCurrentTicketAsPending,
    setActiveTicketId
  ]);

  const newTicket = useCallback(() => {
    const autoSavedTicket = persistCurrentTicketAsPending({ autoSaved: true });

    if (autoSavedTicket) {
      alertHook.showInfo(
        `Ticket ${autoSavedTicket.number}`,
        'El ticket anterior se guardó automáticamente en pendientes.',
        { autoClose: true, autoCloseMs: 3000 }
      );
    } else {
      alertHook.showSuccess('Nuevo Ticket', 'Nuevo ticket iniciado', true, 2000);
    }

    const baseNextTicket = {
      id: generateTicketId(),
      items: [],
      customer: defaultCustomer || currentTicket.customer,
      operationType: currentTicket.operationType,
      createdAt: new Date().toISOString()
    };

    const pendingActiveTicket = buildPendingTicket(baseNextTicket, {
      id: baseNextTicket.id,
      allowEmpty: true,
      autoSaved: false,
      status: 'pending'
    });

    if (pendingActiveTicket) {
      upsertPendingTicket(pendingActiveTicket);
    }

    const nextTicket = pendingActiveTicket
      ? {
        ...baseNextTicket,
        sequence: pendingActiveTicket.sequence,
        number: pendingActiveTicket.number,
        status: pendingActiveTicket.status,
        autoSaved: pendingActiveTicket.autoSaved,
        createdAt: pendingActiveTicket.createdAt
      }
      : baseNextTicket;

    setCurrentTicket(nextTicket);
    setActiveTicketId(nextTicket.id);
    clearTicketsTable();
    focusTicketsTable();
  }, [
    currentTicket,
    defaultCustomer,
    persistCurrentTicketAsPending,
    alertHook,
    clearTicketsTable,
    focusTicketsTable,
    buildPendingTicket,
    upsertPendingTicket,
    setActiveTicketId
  ]);

  const clearCurrentTicket = useCallback(() => {
    if (isRemovingTicketRef.current) {
      return;
    }

    const nextTicket = {
      id: generateTicketId(),
      items: [],
      customer: defaultCustomer || currentTicket.customer,
      operationType: currentTicket.operationType,
      createdAt: new Date().toISOString()
    };

    setCurrentTicket(nextTicket);
    setActiveTicketId(nextTicket.id);
    clearTicketsTable();
  }, [currentTicket.operationType, currentTicket.customer, defaultCustomer, clearTicketsTable, setActiveTicketId]);

  const removePendingTicket = useCallback((ticketId) => {
    if (!ticketId) {
      return;
    }

    const remainingTickets = pendingTickets.filter(ticket => ticket.id !== ticketId);
    const isRemovingCurrent = ticketId === currentTicket.id;
    const isRemovingActiveTab = ticketId === activeTicketId && !isRemovingCurrent;

    setPendingTickets(remainingTickets);

    if (isRemovingCurrent) {
      isRemovingTicketRef.current = true;
      lastSyncedTicketSnapshot.current = null;

      if (remainingTickets.length > 0) {
        const nextTicket = remainingTickets[remainingTickets.length - 1];
        setActiveTicketId(nextTicket.id);
        clearTicketsTable();

        setTimeout(() => {
          setCurrentTicket({
            ...nextTicket,
            id: nextTicket.id,
            sequence: nextTicket.sequence,
            number: nextTicket.number,
            items: Array.isArray(nextTicket.items) ? nextTicket.items : [],
            customer: nextTicket.customer || defaultCustomer || null,
            operationType: nextTicket.operationType || 'sale',
            createdAt: nextTicket.createdAt || new Date().toISOString(),
            updatedAt: nextTicket.updatedAt || nextTicket.createdAt || new Date().toISOString(),
            status: nextTicket.status || 'pending',
            autoSaved: nextTicket.autoSaved ?? true
          });
        }, 0);
      } else {
        clearPOSState();
        clearActiveTicketId();

        const freshTicket = {
          id: generateTicketId(),
          items: [],
          customer: defaultCustomer || null,
          operationType: currentTicket.operationType || 'sale',
          createdAt: new Date().toISOString()
        };

        setActiveTicketId(freshTicket.id);
        setCurrentTicket(freshTicket);
        clearTicketsTable();
      }

      return;
    }

    if (isRemovingActiveTab) {
      if (remainingTickets.length > 0) {
        const nextTicket = remainingTickets[remainingTickets.length - 1];
        setActiveTicketId(nextTicket.id);
      } else {
        setActiveTicketId(currentTicket.id);
      }
    }
  }, [
    activeTicketId,
    clearActiveTicketId,
    clearPOSState,
    clearTicketsTable,
    currentTicket.id,
    currentTicket.operationType,
    defaultCustomer,
    pendingTickets,
    setActiveTicketId,
    setCurrentTicket
  ]);

  return {
    // Estados
    currentTicket,
    pendingTickets,
    activeTicketId,
    clearTable,
    isInitialized,

    // Acciones de ticket
    setCurrentTicket,
    changeOperationType,
    addToTicket,
    updateItemQuantity,
    updateItemPrice,
    removeFromTicket,
    calculateTotals,
    clearCurrentTicket,

    // Acciones de tickets pendientes
    savePendingTicket,
    resumePendingTicket,
    newTicket,
    removePendingTicket,

    // Acciones de tabla
    clearTicketsTable,
    onTableCleared,

    // Estados de loading
    isLoadingDefault
  };
};
