/**
 * Cliente HTTP para EnvioClick API
 * Documentación: https://apidoc.envioclickpro.com
 */

import {
  QuotationRequest,
  QuotationResponse,
  ShipmentRequest,
  ShipmentResponse,
  CancellationRequest,
  CancellationResponse,
  EnvioClickError,
} from './types';

const ENVIOCLICK_API_BASE_URL = 'https://api.envioclickpro.com/api/v2';
const ENVIOCLICK_SANDBOX_URL = 'https://api.envioclickpro.com/api/v2/sandbox';

export interface EnvioClickClientConfig {
  useSandbox?: boolean;
}

export class EnvioClickClient {
  private apiKey: string;
  private userAgent: string;
  private baseUrl: string;

  constructor(config?: EnvioClickClientConfig) {
    // Obtener API key del .env (compartida para todos los tenants)
    const apiKey = process.env.ENVIOCLICK_API_KEY;
    if (!apiKey) {
      throw new Error('ENVIOCLICK_API_KEY no está configurada en las variables de entorno');
    }
    this.apiKey = apiKey;

    // Obtener EcUserAgent del .env (valor proporcionado por EnvioClick)
    const userAgent = process.env.ENVIOCLICK_USER_AGENT;
    if (!userAgent) {
      throw new Error('ENVIOCLICK_USER_AGENT no está configurada en las variables de entorno');
    }
    this.userAgent = userAgent;

    this.baseUrl = config?.useSandbox ? ENVIOCLICK_SANDBOX_URL : ENVIOCLICK_API_BASE_URL;
  }

  /**
   * Headers comunes para todas las peticiones
   * Según documentación de EnvioClick:
   * - Authorization: API key directamente (sin "Bearer")
   * - Content-Type: application/json
   * - EcUserAgent: Valor obtenido previamente de EnvioClick
   */
  private getHeaders(): HeadersInit {
    return {
      'Authorization': this.apiKey,
      'Content-Type': 'application/json',
      'EcUserAgent': this.userAgent,
    };
  }

  /**
   * Manejo de errores HTTP
   */
  private async handleResponse<T>(response: Response): Promise<T> {
    if (!response.ok) {
      const errorText = await response.text();
      let errorMessage = `EnvioClick API Error: ${response.status}`;
      let errorDetails: any = null;

      try {
        const errorData = JSON.parse(errorText);
        errorDetails = errorData;
        errorMessage = errorData.error || errorData.message || errorData.status_messages?.[0]?.request || errorMessage;
        
        // Log detallado del error
        const statusMessages = errorData.status_messages || [];
        const errorMessages = statusMessages.map((msg: any) => 
          typeof msg === 'string' ? msg : msg?.request || JSON.stringify(msg)
        ).join('; ');
        
        console.error('[EnvioClick] Error detallado:', {
          status: response.status,
          statusText: response.statusText,
          errorData: JSON.stringify(errorData, null, 2),
          status_messages: errorMessages || 'Sin mensajes',
          errorMessage,
        });
        
        // Actualizar errorMessage con los mensajes detallados
        if (errorMessages) {
          errorMessage = `${errorMessage}: ${errorMessages}`;
        }
      } catch {
        errorMessage = errorText || errorMessage;
        console.error('[EnvioClick] Error sin JSON:', {
          status: response.status,
          statusText: response.statusText,
          errorText,
        });
      }

      const fullError = new Error(errorMessage);
      (fullError as any).details = errorDetails;
      throw fullError;
    }

    const data = await response.json();

    // Verificar si EnvioClick devolvió un error en el payload
    if (data.status && data.status !== 'OK') {
      const errorMsg = data.status_messages?.[0]?.request || 'Error desconocido de EnvioClick';
      console.error('[EnvioClick] Error en respuesta:', {
        status: data.status,
        status_messages: data.status_messages,
        errorMsg,
      });
      throw new Error(errorMsg);
    }

    return data;
  }

  /**
   * Cotizar un envío
   * Endpoint: POST /api/v2/quotation
   * Nota: Las cotizaciones siempre usan el endpoint normal, no sandbox
   */
  async quotation(request: QuotationRequest): Promise<QuotationResponse> {
    try {
      // Las cotizaciones siempre usan el endpoint normal, incluso en sandbox
      const quotationUrl = this.baseUrl.includes('sandbox')
        ? `${ENVIOCLICK_API_BASE_URL}/quotation`
        : `${this.baseUrl}/quotation`;
      
      const response = await fetch(quotationUrl, {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify(request),
      });

      return await this.handleResponse<QuotationResponse>(response);
    } catch (error) {
      console.error('Error en quotation de EnvioClick:', error);
      throw error;
    }
  }

  /**
   * Crear guía de envío
   * Endpoint: POST /api/v2/shipment (o /sandbox/shipment)
   */
  async createShipment(request: ShipmentRequest): Promise<ShipmentResponse> {
    try {
      const endpoint = this.baseUrl.includes('sandbox') ? `${this.baseUrl}/shipment` : `${this.baseUrl}/shipment`;
      
      // Log del request antes de enviarlo (sin datos sensibles)
      console.log('[EnvioClick] Creando guía de envío:', {
        endpoint,
        idRate: request.idRate,
        myShipmentReference: request.myShipmentReference,
        requestPickup: request.requestPickup,
        insurance: request.insurance,
        package: {
          description: request.package.description,
          contentValue: request.package.contentValue,
          weight: request.package.weight,
          dimensions: `${request.package.length}x${request.package.height}x${request.package.width}`,
          itemsCount: request.package.items?.length || 0,
        },
        origin: {
          zipCode: request.origin.zipCode,
          street: request.origin.street,
          number: request.origin.number,
        },
        destination: {
          zipCode: request.destination.zipCode,
          street: request.destination.street,
          number: request.destination.number,
        },
      });
      
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify(request),
      });

      return await this.handleResponse<ShipmentResponse>(response);
    } catch (error) {
      console.error('Error en createShipment de EnvioClick:', error);
      throw error;
    }
  }

  /**
   * Cancelar guías de envío por lote
   * Endpoint: POST /api/v2/cancellation/batch/order
   */
  async cancelShipments(orderIds: number[]): Promise<CancellationResponse> {
    try {
      const request: CancellationRequest = {
        idOrders: orderIds,
      };

      const response = await fetch(`${this.baseUrl}/cancellation/batch/order`, {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify(request),
      });

      return await this.handleResponse<CancellationResponse>(response);
    } catch (error) {
      console.error('Error en cancelShipments de EnvioClick:', error);
      throw error;
    }
  }

  /**
   * Validar dirección (cotización de prueba)
   * Útil para validar que la dirección de recolección es válida
   */
  async validateAddress(
    street: string,
    number: string,
    zipCode: string,
    suburb: string
  ): Promise<boolean> {
    try {
      // Hacemos una cotización de prueba para validar que la dirección es válida
      const testRequest: QuotationRequest = {
        origin_address: street,
        origin_number: number,
        origin_zip_code: zipCode,
        origin_suburb: suburb,
        destination_address: 'Av. Juárez',
        destination_number: '100',
        destination_zip_code: '44100',
        destination_suburb: 'Centro',
        package: {
          description: 'Test package',
          contentValue: 100,
          weight: 1,
          length: 10,
          height: 10,
          width: 10,
        },
      };

      await this.quotation(testRequest);
      return true;
    } catch (error) {
      console.error('Error validando dirección:', error);
      return false;
    }
  }
}

/**
 * Factory para crear instancia del cliente
 * La API key se obtiene automáticamente del .env
 */
export function createEnvioClickClient(useSandbox: boolean = false): EnvioClickClient {
  return new EnvioClickClient({ useSandbox });
}

