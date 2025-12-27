/**
 * Event Manager para SSE (Server-Sent Events)
 * Gestiona conexiones de clientes y distribución de eventos en tiempo real
 */

export interface SSEClient {
  id: string;
  userId: string;
  tenantId: string;
  branchId?: string;
  controller: ReadableStreamDefaultController;
  createdAt: Date;
}

export interface SSEEvent {
  type: string;
  data: any;
  tenantId: string;
  branchId?: string;
  userId?: string; // Opcional: para eventos específicos de un usuario
}

class EventManager {
  private clients: Map<string, SSEClient> = new Map();
  private cleanupInterval: NodeJS.Timeout | null = null;

  constructor() {
    // Limpiar conexiones muertas cada 30 segundos
    this.cleanupInterval = setInterval(() => {
      this.cleanupStaleConnections();
    }, 30000);
  }

  /**
   * Registrar un nuevo cliente
   */
  addClient(client: SSEClient): void {
    this.clients.set(client.id, client);
  }

  /**
   * Desconectar un cliente
   */
  removeClient(clientId: string): void {
    const client = this.clients.get(clientId);
    if (client) {
      try {
        client.controller.close();
      } catch (error) {
        console.error(`[SSE] Error cerrando controlador del cliente ${clientId}:`, error);
      }
      this.clients.delete(clientId);
    }
  }

  /**
   * Obtener cliente por ID
   */
  getClient(clientId: string): SSEClient | undefined {
    return this.clients.get(clientId);
  }

  /**
   * Obtener todos los clientes
   */
  getClients(): SSEClient[] {
    return Array.from(this.clients.values());
  }

  /**
   * Obtener clientes filtrados
   */
  getFilteredClients(filter: {
    tenantId?: string;
    branchId?: string;
    userId?: string;
  }): SSEClient[] {
    return this.getClients().filter(client => {
      if (filter.tenantId && client.tenantId !== filter.tenantId) return false;
      if (filter.branchId && client.branchId !== filter.branchId) return false;
      if (filter.userId && client.userId !== filter.userId) return false;
      return true;
    });
  }

  /**
   * Enviar evento a un cliente específico
   */
  sendToClient(clientId: string, event: Omit<SSEEvent, 'tenantId' | 'branchId'>): boolean {
    const client = this.clients.get(clientId);
    if (!client) {
      console.warn(`[SSE] Cliente no encontrado: ${clientId}`);
      return false;
    }

    try {
      const eventData = `event: ${event.type}\ndata: ${JSON.stringify(event.data)}\n\n`;
      client.controller.enqueue(new TextEncoder().encode(eventData));
      return true;
    } catch (error) {
      console.error(`[SSE] Error enviando evento a cliente ${clientId}:`, error);
      this.removeClient(clientId);
      return false;
    }
  }

  /**
   * Broadcast: enviar evento a múltiples clientes según filtros
   */
  broadcast(event: SSEEvent): number {
    const targetClients = this.getFilteredClients({
      tenantId: event.tenantId,
      branchId: event.branchId,
      userId: event.userId,
    });

    let successCount = 0;

    for (const client of targetClients) {
      const success = this.sendToClient(client.id, {
        type: event.type,
        data: event.data,
      });
      if (success) successCount++;
    }

    return successCount;
  }

  /**
   * Enviar heartbeat (keep-alive) a todos los clientes
   */
  sendHeartbeat(): void {
    const clients = this.getClients();
    for (const client of clients) {
      try {
        const heartbeat = `: heartbeat\n\n`;
        client.controller.enqueue(new TextEncoder().encode(heartbeat));
      } catch (error) {
        console.error(`[SSE] Error enviando heartbeat a cliente ${client.id}:`, error);
        this.removeClient(client.id);
      }
    }
  }

  /**
   * Limpiar conexiones obsoletas
   */
  private cleanupStaleConnections(): void {
    const now = new Date();
    const maxAge = 5 * 60 * 1000; // 5 minutos

    for (const [clientId, client] of this.clients.entries()) {
      const age = now.getTime() - client.createdAt.getTime();
      if (age > maxAge) {
        this.removeClient(clientId);
      }
    }
  }

  /**
   * Destruir el event manager
   */
  destroy(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }

    // Cerrar todas las conexiones
    for (const clientId of this.clients.keys()) {
      this.removeClient(clientId);
    }
  }

  /**
   * Obtener estadísticas
   */
  getStats(): {
    totalClients: number;
    clientsByTenant: Record<string, number>;
    clientsByBranch: Record<string, number>;
  } {
    const clients = this.getClients();
    const stats = {
      totalClients: clients.length,
      clientsByTenant: {} as Record<string, number>,
      clientsByBranch: {} as Record<string, number>,
    };

    for (const client of clients) {
      // Contar por tenant
      stats.clientsByTenant[client.tenantId] = (stats.clientsByTenant[client.tenantId] || 0) + 1;

      // Contar por sucursal
      if (client.branchId) {
        stats.clientsByBranch[client.branchId] = (stats.clientsByBranch[client.branchId] || 0) + 1;
      }
    }

    return stats;
  }
}

// Singleton instance usando global para compartir entre workers
declare global {
  // eslint-disable-next-line no-var
  var __eventManager: EventManager | undefined;
}

export function getEventManager(): EventManager {
  // En desarrollo, hot reload crea nuevas instancias
  // Usar global para compartir entre workers/reinstancias
  if (!global.__eventManager) {
    global.__eventManager = new EventManager();
  }

  return global.__eventManager;
}

export function destroyEventManager(): void {
  if (global.__eventManager) {
    global.__eventManager.destroy();
    global.__eventManager = undefined;
  }
}

