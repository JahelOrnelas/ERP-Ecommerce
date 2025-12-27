'use client';

import React, { useState } from 'react';
import InvoiceTemplatePreviewContent from './InvoiceTemplatePreviewContent';
import styles from './InvoiceTemplatePreview.module.css';

/**
 * Componente de preview de factura
 * Simula una hoja tamaño carta con el diseño de la factura
 */
const InvoiceTemplatePreview = ({ config, template }) => {
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [error, setError] = useState(null);

  // Datos mock para el preview con campos completos de CFDI 4.0
  const mockInvoiceData = {
    emisor: {
      rfc: 'ABC123456789',
      razonSocial: 'Mi Empresa S.A. de C.V.',
      nombreComercial: 'Mi Empresa',
      regimenFiscal: '601 - General de Ley Personas Morales',
      domicilioFiscal: '12345',
      telefono: '(55) 1234-5678',
      correo: 'contacto@miempresa.com'
    },
    receptor: {
      rfc: 'XYZ987654321',
      nombre: 'Cliente Ejemplo S.A. de C.V.',
      domicilioFiscal: '54321',
      regimenFiscal: '601 - General de Ley Personas Morales',
      usoCFDI: 'G01 - Adquisición de mercancías',
      calle: 'Av. Ejemplo',
      numeroExterior: '456',
      numeroInterior: 'Int. 2',
      colonia: 'Col. Industrial',
      municipio: 'Ciudad',
      estado: 'Estado',
      codigoPostal: '54321',
      pais: 'México',
      correo: 'cliente@ejemplo.com',
      telefono: '(55) 9876-5432'
    },
    comprobante: {
      uuid: '12345678-1234-1234-1234-123456789012',
      serie: 'A',
      folio: '0001',
      tipoComprobante: 'I - Ingreso',
      fecha: new Date().toLocaleDateString('es-MX', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      }),
      metodoPago: 'PUE - Pago en una exhibición',
      formaPago: '03 - Transferencia electrónica de fondos',
      lugarExpedicion: '12345',
      moneda: 'MXN',
      tipoCambio: null,
      condicionesPago: 'Contado',
      exportacion: '01 - No aplica'
    },
    conceptos: [
      {
        cantidad: 10,
        unidad: 'Pieza',
        claveUnidad: 'H87',
        claveProdServ: '01010101',
        descripcion: 'Producto de ejemplo con descripción detallada',
        valorUnitario: 100.00,
        importe: 1000.00,
        descuento: 0,
        objetoImp: '02',
        taxes: [
          {
            tipo: 'TRASLADO',
            base: 1000.00,
            impuesto: '002',
            tipoFactor: 'Tasa',
            tasaOCuota: '0.160000',
            importe: 160.00
          }
        ]
      },
      {
        cantidad: 5,
        unidad: 'Servicio',
        claveUnidad: 'E48',
        claveProdServ: '80101500',
        noIdentificacion: 'SERV-001',
        descripcion: 'Servicio de ejemplo profesional',
        valorUnitario: 200.00,
        importe: 1000.00,
        descuento: 50.00,
        objetoImp: '02',
        taxes: [
          {
            tipo: 'TRASLADO',
            base: 950.00,
            impuesto: '002',
            tipoFactor: 'Tasa',
            tasaOCuota: '0.160000',
            importe: 152.00
          },
          {
            tipo: 'TRASLADO',
            base: 950.00,
            impuesto: '003',
            tipoFactor: 'Tasa',
            tasaOCuota: '0.080000',
            importe: 76.00
          }
        ]
      },
      {
        cantidad: 2,
        unidad: 'Unidad',
        claveUnidad: 'C81',
        claveProdServ: '50151501',
        descripcion: 'Producto con IVA solamente',
        valorUnitario: 500.00,
        importe: 1000.00,
        descuento: 0,
        objetoImp: '02',
        taxes: [
          {
            tipo: 'TRASLADO',
            base: 1000.00,
            impuesto: '002',
            tipoFactor: 'Tasa',
            tasaOCuota: '0.160000',
            importe: 160.00
          }
        ]
      }
    ],
    subtotal: 3000.00,
    descuento: 50.00,
    total: 3428.00,
    totalConLetra: 'TRES MIL CUATROCIENTOS VEINTIOCHO PESOS 00/100 M.N.',
    impuestos: {
      traslados: [
        {
          nombre: 'IVA',
          impuesto: '002',
          tipoFactor: 'Tasa',
          tasaOCuota: '0.160000',
          importe: 472.00
        },
        {
          nombre: 'IEPS',
          impuesto: '003',
          tipoFactor: 'Tasa',
          tasaOCuota: '0.080000',
          importe: 76.00
        }
      ],
      retenciones: [],
      totalTraslados: 548.00,
      totalRetenciones: 0
    },
    relatedCfdis: [
      {
        tipoRelacion: '04 - Sustitución de CFDI previos',
        uuid: '98765432-4321-4321-4321-210987654321'
      }
    ],
    globalData: {
      periodicidad: '01 - Diario',
      meses: '12',
      anio: '2024'
    },
    certificados: {
      noCertificadoEmisor: '20001000000300022815',
      noCertificadoSAT: '00001000000504465028',
      fechaTimbrado: new Date().toLocaleDateString('es-MX', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      })
    },
    selloDigital: 'ABCD1234EFGH5678IJKL9012MNOP3456QRST7890UVWX1234YZAB5678CDEF9012GHIJ3456KLMN7890OPQR1234STUV5678WXYZ9012ABCD3456EFGH7890IJKL1234MNOP5678QRST9012',
    selloSAT: 'ZYXW9876VUTR5432PONM1098LKJI6543HGFE2109DCBA8765ZYXW4321VUTR0987PONM6543LKJI2109HGFE8765DCBA4321ZYXW0987VUTR6543PONM2109LKJI8765HGFE4321',
    cadenaOriginal: '||1.1|12345678-1234-1234-1234-123456789012|2024-12-03T19:30:00|ABC123456789|ABCD1234EFGH5678IJKL9012MNOP3456QRST7890|20001000000300022815||',
    qrCode: 'https://verificacfdi.facturaelectronica.sat.gob.mx/default.aspx?re=ABC123456789&rr=XYZ987654321&tt=3428.00&id=12345678-1234-1234-1234-123456789012'
  };

  // Función para generar PDF de prueba
  const handleGenerateTestPdf = async () => {
    if (!config || !config.layoutVariant || !config.primaryColor || !config.fontFamily) {
      setError('Configuración incompleta. Por favor, complete todos los campos requeridos.');
      return;
    }

    setIsGeneratingPdf(true);
    setError(null);

    try {
      // Normalizar layoutVariant para compatibilidad
      const normalizedLayoutVariant = config.layoutVariant === 'classic' 
        ? 'classic-vertical' 
        : (config.layoutVariant || 'classic-vertical');

      // Preparar la configuración del template (márgenes y fuentes son fijos)
      const templateConfig = {
        layoutVariant: normalizedLayoutVariant,
        primaryColor: config.primaryColor || '#000000',
        logoUrl: config.logoUrl || null,
        fontFamily: config.fontFamily || 'Arial, sans-serif',
        textAlignment: config.textAlignment || 'left',
        watermarkUrl: config.watermarkUrl || null,
        watermarkOpacity: config.watermarkOpacity ?? 0.3,
        watermarkPosition: config.watermarkPosition || 'center',
      };

      // Llamar al endpoint
      const response = await fetch('/api/billing/invoices/test-pdf', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          config: templateConfig,
          mockData: mockInvoiceData,
        }),
      });

      // Verificar el Content-Type antes de procesar
      const contentType = response.headers.get('Content-Type');
      
      if (!response.ok) {
        // Si la respuesta no es OK, intentar obtener el error
        let errorMessage = 'Error al generar el PDF';
        try {
          // Clonar la respuesta para poder leer el body
          const clonedResponse = response.clone();
          // Si es JSON, parsearlo
          if (contentType && contentType.includes('application/json')) {
            const errorData = await clonedResponse.json();
            errorMessage = errorData.error || errorData.message || errorMessage;
          } else {
            // Si no es JSON, obtener el texto
            const text = await clonedResponse.text();
            errorMessage = text || errorMessage;
          }
        } catch (e) {
          errorMessage = `Error ${response.status}: ${response.statusText}`;
        }
        throw new Error(errorMessage);
      }

      // Verificar que el Content-Type sea PDF
      if (contentType && !contentType.includes('application/pdf')) {
        // Si no es PDF, podría ser un error JSON que pasó como 200
        try {
          const clonedResponse = response.clone();
          const errorData = await clonedResponse.json();
          throw new Error(errorData.error || errorData.message || 'La respuesta no es un PDF válido');
        } catch (e) {
          if (e instanceof Error && !e.message.includes('JSON')) {
            throw e;
          }
          throw new Error('La respuesta no es un PDF válido');
        }
      }

      // Obtener el PDF como blob
      const blob = await response.blob();
      
      // Verificar que el blob sea válido
      if (!blob || blob.size === 0) {
        throw new Error('El PDF generado está vacío');
      }

      // Verificar que el blob sea realmente un PDF (debe empezar con %PDF)
      const arrayBuffer = await blob.slice(0, 4).arrayBuffer();
      const uint8Array = new Uint8Array(arrayBuffer);
      const header = String.fromCharCode(...uint8Array);
      
      if (header !== '%PDF') {
        // Si no es PDF, podría ser un error JSON codificado
        console.error('Header del blob:', header, 'Tamaño:', blob.size);
        throw new Error(`El archivo generado no es un PDF válido. Header recibido: ${header}`);
      }
      
      // Crear URL temporal y descargar
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      
      // Obtener el nombre del archivo del header Content-Disposition
      const contentDisposition = response.headers.get('Content-Disposition');
      let fileName = 'factura-prueba.pdf';
      if (contentDisposition) {
        const fileNameMatch = contentDisposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
        if (fileNameMatch && fileNameMatch[1]) {
          fileName = fileNameMatch[1].replace(/['"]/g, '');
          // Decodificar si está codificado
          try {
            fileName = decodeURIComponent(fileName);
          } catch (e) {
            // Si falla la decodificación, usar el nombre tal cual
          }
        }
      }
      
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      
      // Limpiar después de un pequeño delay
      setTimeout(() => {
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
      }, 100);
    } catch (err) {
      console.error('Error generando PDF de prueba:', err);
      setError(err instanceof Error ? err.message : 'Error desconocido al generar el PDF');
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  // Validar si la configuración es válida
  const isConfigValid = config && config.layoutVariant && config.primaryColor && config.fontFamily;

  return (
    <div className={styles.container}>
      <div className={styles.previewHeader}>
        <div className={styles.headerTop}>
          <div>
            <h3 className={styles.previewTitle}>Vista Previa</h3>
            <p className={styles.previewSubtitle}>
              Tamaño carta (8.5" x 11"). El PDF se dividirá automáticamente en múltiples páginas si el contenido excede una hoja.
            </p>
          </div>
          <button
            className={styles.generatePdfButton}
            onClick={handleGenerateTestPdf}
            disabled={!isConfigValid || isGeneratingPdf}
            title={!isConfigValid ? 'Complete la configuración del template para generar el PDF' : 'Generar PDF de prueba'}
          >
            {isGeneratingPdf ? (
              <>
                <span className={styles.spinner}></span>
                Generando...
              </>
            ) : (
              <>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                  <polyline points="7 10 12 15 17 10"></polyline>
                  <line x1="12" y1="15" x2="12" y2="3"></line>
                </svg>
                Generar PDF de Prueba
              </>
            )}
          </button>
        </div>
        {error && (
          <div className={styles.errorMessage}>
            <span>⚠️</span>
            <span>{error}</span>
          </div>
        )}
      </div>
      <div className={styles.paperContainer}>
        <div 
          className={styles.paper}
          style={{
            fontFamily: config.fontFamily,
            '--primary-color': config.primaryColor,
            '--font-size-header': '10pt', // Fijo: 10pt para headers
            '--font-size-body': '9pt', // Fijo: 9pt para body
            '--text-alignment': config.textAlignment,
            '--line-height': 1.3, // Fijo: 1.3
            paddingTop: '0.25in', // Fijo: 0.25in
            paddingRight: '0.25in', // Fijo: 0.25in
            paddingBottom: '0.25in', // Fijo: 0.25in
            paddingLeft: '0.25in', // Fijo: 0.25in
            position: 'relative',
          }}
        >
          {config.watermarkUrl && (
            <div 
              className={styles.watermark}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                backgroundImage: `url(${config.watermarkUrl})`,
                backgroundRepeat: config.watermarkPosition === 'repeat' ? 'repeat' : 'no-repeat',
                backgroundPosition: config.watermarkPosition === 'repeat' ? '0 0' : 'center',
                backgroundSize: config.watermarkPosition === 'repeat' ? 'auto' : 'contain',
                opacity: config.watermarkOpacity || 0.3,
                pointerEvents: 'none',
                zIndex: 0,
              }}
            />
          )}
          <div style={{
            fontFamily: config.fontFamily,
            fontSize: '9pt', // Fijo: 9pt
            textAlign: config.textAlignment,
            lineHeight: 1.3, // Fijo: 1.3
            position: 'relative',
            zIndex: 1,
            width: '100%',
            height: '100%',
            overflow: 'hidden', // Evitar desbordamiento
            boxSizing: 'border-box',
          }}>
            <InvoiceTemplatePreviewContent
              config={config}
              invoiceData={mockInvoiceData}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default InvoiceTemplatePreview;

