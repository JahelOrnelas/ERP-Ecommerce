/**
 * Utilidades para persistencia del estado del POS en localStorage
 */

const POS_STORAGE_KEY = 'pos_state';
const PENDING_TICKETS_KEY = 'pos_pending_tickets';
const ACTIVE_TICKET_KEY = 'pos_active_ticket_id';

/**
 * Guardar el estado actual del POS
 */
export const savePOSState = (state) => {
  try {
    const dataToSave = {
      currentTicket: state.currentTicket,
      timestamp: new Date().toISOString(),
    };
    localStorage.setItem(POS_STORAGE_KEY, JSON.stringify(dataToSave));
  } catch (error) {
    console.error('Error guardando estado del POS:', error);
  }
};

/**
 * Cargar el estado guardado del POS
 */
export const loadPOSState = () => {
  try {
    const saved = localStorage.getItem(POS_STORAGE_KEY);
    if (!saved) return null;

    const data = JSON.parse(saved);
    
    // Verificar que no sea muy antiguo (más de 24 horas)
    const savedTime = new Date(data.timestamp);
    const now = new Date();
    const hoursDiff = (now - savedTime) / (1000 * 60 * 60);
    
    if (hoursDiff > 24) {
      // Estado muy antiguo, limpiarlo
      clearPOSState();
      return null;
    }

    return data.currentTicket;
  } catch (error) {
    console.error('Error cargando estado del POS:', error);
    return null;
  }
};

/**
 * Limpiar el estado guardado del POS
 */
export const clearPOSState = () => {
  try {
    localStorage.removeItem(POS_STORAGE_KEY);
  } catch (error) {
    console.error('Error limpiando estado del POS:', error);
  }
};

/**
 * Guardar tickets pendientes
 */
export const savePendingTickets = (tickets) => {
  try {
    const dataToSave = {
      tickets,
      timestamp: new Date().toISOString(),
    };
    localStorage.setItem(PENDING_TICKETS_KEY, JSON.stringify(dataToSave));
  } catch (error) {
    console.error('Error guardando tickets pendientes:', error);
  }
};

/**
 * Cargar tickets pendientes
 */
export const loadPendingTickets = () => {
  try {
    const saved = localStorage.getItem(PENDING_TICKETS_KEY);
    if (!saved) return [];

    const data = JSON.parse(saved);
    
    // Verificar que no sean muy antiguos (más de 7 días)
    const savedTime = new Date(data.timestamp);
    const now = new Date();
    const daysDiff = (now - savedTime) / (1000 * 60 * 60 * 24);
    
    if (daysDiff > 7) {
      // Tickets muy antiguos, limpiarlos
      clearPendingTickets();
      return [];
    }

    return data.tickets || [];
  } catch (error) {
    console.error('Error cargando tickets pendientes:', error);
    return [];
  }
};

/**
 * Limpiar tickets pendientes
 */
export const clearPendingTickets = () => {
  try {
    localStorage.removeItem(PENDING_TICKETS_KEY);
  } catch (error) {
    console.error('Error limpiando tickets pendientes:', error);
  }
};

/**
 * Guardar el ID del ticket activo
 */
export const saveActiveTicketId = (ticketId) => {
  try {
    if (!ticketId) {
      localStorage.removeItem(ACTIVE_TICKET_KEY);
      return;
    }
    localStorage.setItem(ACTIVE_TICKET_KEY, ticketId);
  } catch (error) {
    console.error('Error guardando ticket activo:', error);
  }
};

/**
 * Cargar el ID del ticket activo
 */
export const loadActiveTicketId = () => {
  try {
    return localStorage.getItem(ACTIVE_TICKET_KEY) || null;
  } catch (error) {
    console.error('Error cargando ticket activo:', error);
    return null;
  }
};

/**
 * Limpiar el ID del ticket activo
 */
export const clearActiveTicketId = () => {
  try {
    localStorage.removeItem(ACTIVE_TICKET_KEY);
  } catch (error) {
    console.error('Error limpiando ticket activo:', error);
  }
};

/**
 * Agregar un ticket pendiente
 */
export const addPendingTicket = (ticket) => {
  try {
    const tickets = loadPendingTickets();
    tickets.push({
      ...ticket,
      savedAt: new Date().toISOString(),
    });
    savePendingTickets(tickets);
  } catch (error) {
    console.error('Error agregando ticket pendiente:', error);
  }
};

/**
 * Eliminar un ticket pendiente por ID
 */
export const removePendingTicket = (ticketId) => {
  try {
    const tickets = loadPendingTickets();
    const filtered = tickets.filter(t => t.id !== ticketId);
    savePendingTickets(filtered);
  } catch (error) {
    console.error('Error eliminando ticket pendiente:', error);
  }
};

