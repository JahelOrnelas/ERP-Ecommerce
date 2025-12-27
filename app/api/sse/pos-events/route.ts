import { NextRequest } from 'next/server';
import { getSessionFromCookie } from '@/lib/auth/session';
import { getOrSetActiveBranch } from '@/lib/auth/branch-context';
import { getEventManager } from '@/lib/sse/event-manager';
import type { SSEClient } from '@/lib/sse/event-manager';
import { prisma } from '@/lib/prisma';

/**
 * API Route para conexiones SSE del POS
 * GET /api/sse/pos-events
 * 
 * Establece una conexión Server-Sent Events para recibir actualizaciones en tiempo real
 * de productos, stock y caja
 */
export async function GET(request: NextRequest) {
  try {
    // Verificar autenticación
    const session = await getSessionFromCookie();
    
    if (!session) {
      console.error('[SSE] No hay sesión autenticada');
      return new Response(
        JSON.stringify({ error: 'No autenticado' }),
        { 
          status: 401,
          headers: { 'Content-Type': 'application/json' }
        }
      );
    }

    const userId = session.userId;
    const tenantUserId = session.tenantUserId;
    let tenantId: string | null = null;
    let branchId: string | undefined = undefined;

    // Obtener tenant y sucursal según el scope
    if (session.scope === 'PLATFORM') {
      // Para usuarios platform, buscar su tenant
      const user = await prisma.user.findUnique({
        where: { id: userId! },
        select: { id: true, isSuperAdmin: true }
      });

      if (!user) {
        console.error('[SSE] Usuario platform no encontrado:', userId);
        return new Response(
          JSON.stringify({ error: 'Usuario no encontrado' }),
          { 
            status: 404,
            headers: { 'Content-Type': 'application/json' }
          }
        );
      }

      // Si es superAdmin, no requiere tenant (puede acceder sin tenant)
      if (user.isSuperAdmin) {
        // SuperAdmin puede usar SSE sin tenant, usar null
        tenantId = null;
      } else {
        const tenant = await prisma.tenant.findFirst({
          where: { ownerUserId: user.id },
          select: { id: true }
        });

        if (tenant) {
          tenantId = tenant.id;
          const activeBranch = await getOrSetActiveBranch(session, tenant.id);
          branchId = activeBranch?.id;
        }
      }
    } else if (session.scope === 'TENANT') {
      // Para usuarios de tenant, necesitamos obtener el tenantId desde el tenantUser
      const tenantUser = await prisma.tenantUser.findUnique({
        where: { id: tenantUserId! },
        select: { tenantId: true }
      });

      if (!tenantUser) {
        console.error('[SSE] TenantUser no encontrado:', tenantUserId);
        return new Response(
          JSON.stringify({ error: 'TenantUser no encontrado' }),
          { 
            status: 404,
            headers: { 'Content-Type': 'application/json' }
          }
        );
      }

      tenantId = tenantUser.tenantId;
      const activeBranch = await getOrSetActiveBranch(session, tenantId);
      branchId = activeBranch?.id;
    }

    // Solo requerir tenant si no es superAdmin de PLATFORM
    if (!tenantId && session.scope !== 'PLATFORM') {
      console.error('[SSE] Tenant no encontrado para sesión:', session.id, session.scope);
      return new Response(
        JSON.stringify({ error: 'Tenant no encontrado' }),
        { 
          status: 400,
          headers: { 'Content-Type': 'application/json' }
        }
      );
    }

    // Crear un ReadableStream para SSE
    const stream = new ReadableStream({
      start(controller) {
        const actualUserId = userId || tenantUserId || 'unknown';
        const clientId = `${actualUserId}-${Date.now()}`;
        const eventManager = getEventManager();

        // Registrar el cliente
        const client: SSEClient = {
          id: clientId,
          userId: userId || tenantUserId || 'unknown',
          tenantId,
          branchId,
          controller,
          createdAt: new Date(),
        };

        eventManager.addClient(client);

        // Enviar mensaje de conexión exitosa
        const welcomeMessage = `event: connected\ndata: ${JSON.stringify({
          message: 'Conectado a eventos POS',
          clientId,
          userId: userId || tenantUserId || 'unknown',
          tenantId,
          branchId,
          timestamp: new Date().toISOString(),
        })}\n\n`;
        
        controller.enqueue(new TextEncoder().encode(welcomeMessage));

        // Configurar heartbeat cada 30 segundos
        const heartbeatInterval = setInterval(() => {
          try {
            // Verificar que el controller no esté cerrado antes de enviar
            if (controller.desiredSize === null) {
              // Controller está cerrado, limpiar intervalo
              clearInterval(heartbeatInterval);
              eventManager.removeClient(clientId);
              return;
            }
            
            const heartbeat = `: heartbeat ${new Date().toISOString()}\n\n`;
            controller.enqueue(new TextEncoder().encode(heartbeat));
          } catch (error: any) {
            // Solo mostrar error si no es un error de estado cerrado
            if (error?.code !== 'ERR_INVALID_STATE' && error?.name !== 'InvalidStateError') {
              console.error(`[SSE] Error enviando heartbeat a cliente ${clientId}:`, error);
            }
            clearInterval(heartbeatInterval);
            eventManager.removeClient(clientId);
          }
        }, 30000);

        // Manejar cierre de conexión
        request.signal.addEventListener('abort', () => {
          clearInterval(heartbeatInterval);
          eventManager.removeClient(clientId);
        });
      },

      cancel() {
        // Se llama cuando el cliente cierra la conexión
      },
    });

    // Retornar respuesta con headers apropiados para SSE
    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        'Connection': 'keep-alive',
        'X-Accel-Buffering': 'no', // Nginx
      },
    });

  } catch (error) {
    console.error('[SSE] Error en endpoint SSE:', error);
    return new Response(
      JSON.stringify({ 
        error: 'Error interno del servidor',
        details: error instanceof Error ? error.message : 'Unknown error'
      }),
      { 
        status: 500,
        headers: { 'Content-Type': 'application/json' }
      }
    );
  }
}

// Configuración de Next.js para streaming
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

