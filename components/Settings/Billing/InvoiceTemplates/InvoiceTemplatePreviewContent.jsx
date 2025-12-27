'use client';

import React from 'react';
import styles from './InvoiceTemplatePreviewContent.module.css';

/**
 * Helper para formatear impuestos en una columna
 */
const formatImpuestos = (taxes) => {
  if (!taxes || taxes.length === 0) return '-';
  
  const impuestos = taxes.map(tax => {
    let nombre = '';
    if (tax.impuesto === '001') nombre = 'ISR';
    else if (tax.impuesto === '002') nombre = 'IVA';
    else if (tax.impuesto === '003') nombre = 'IEPS';
    else nombre = `Imp.${tax.impuesto}`;
    
    const porcentaje = tax.tasaOCuota ? (parseFloat(tax.tasaOCuota) * 100).toFixed(0) : '0';
    return `${nombre} ${porcentaje}%`;
  });
  
  return impuestos.join(', ');
};

/**
 * Componente que renderiza el contenido de la factura según la variante de layout
 */
const InvoiceTemplatePreviewContent = ({ config, invoiceData }) => {
  
  // Variante 1: Clásica vertical
  const renderClassicVerticalLayout = () => (
    <div className={styles.classicVerticalLayout}>
      {/* Encabezado */}
      <div className={styles.header}>
        {config.logoUrl && (
          <div className={styles.logoContainer}>
            <img src={config.logoUrl} alt="Logo" className={styles.logo} />
          </div>
        )}
        <div className={styles.comprobanteInfo}>
          <h1 className={styles.tipoComprobante}>{invoiceData.comprobante.tipoComprobante}</h1>
          <p><strong>Serie:</strong> {invoiceData.comprobante.serie} <strong>Folio:</strong> {invoiceData.comprobante.folio}</p>
          <p><strong>Fecha de Emisión:</strong> {invoiceData.comprobante.fecha}</p>
          <p><strong>Lugar de Expedición:</strong> {invoiceData.comprobante.lugarExpedicion}</p>
          <p><strong>Moneda:</strong> {invoiceData.comprobante.moneda} {invoiceData.comprobante.tipoCambio && `(TC: ${invoiceData.comprobante.tipoCambio})`}</p>
        </div>
      </div>

      {/* Emisor */}
      <div className={styles.section}>
        <div className={styles.sectionTitle}>DATOS DEL EMISOR</div>
        <div className={styles.infoGrid}>
          <p><strong>Razón Social:</strong> {invoiceData.emisor.razonSocial}</p>
          <p><strong>RFC:</strong> {invoiceData.emisor.rfc}</p>
          <p><strong>Régimen Fiscal:</strong> {invoiceData.emisor.regimenFiscal}</p>
          <p><strong>Domicilio Fiscal:</strong> {invoiceData.emisor.domicilioFiscal}</p>
          {invoiceData.emisor.telefono && <p><strong>Teléfono:</strong> {invoiceData.emisor.telefono}</p>}
          {invoiceData.emisor.correo && <p><strong>Correo:</strong> {invoiceData.emisor.correo}</p>}
        </div>
      </div>

      {/* Receptor */}
      <div className={styles.section}>
        <div className={styles.sectionTitle}>DATOS DEL RECEPTOR</div>
        <div className={styles.infoGrid}>
          <p><strong>Nombre:</strong> {invoiceData.receptor.nombre}</p>
          <p><strong>RFC:</strong> {invoiceData.receptor.rfc}</p>
          <p><strong>Régimen Fiscal:</strong> {invoiceData.receptor.regimenFiscal}</p>
          <p><strong>Uso de CFDI:</strong> {invoiceData.receptor.usoCFDI}</p>
          <p><strong>Domicilio Fiscal:</strong> {invoiceData.receptor.domicilioFiscal}</p>
        </div>
      </div>

      {/* Conceptos */}
      <div className={styles.section}>
        <div className={styles.sectionTitle}>CONCEPTOS</div>
        <table className={styles.conceptosTable}>
          <thead>
            <tr>
              <th>Cant.</th>
              <th>Unidad</th>
              <th>Clave Unidad</th>
              <th>Clave SAT</th>
              <th>Descripción</th>
              <th className={styles.textRight}>Valor Unit.</th>
              <th className={styles.textRight}>Descuento</th>
              <th>Impuestos</th>
              <th className={styles.textRight}>Importe</th>
            </tr>
          </thead>
          <tbody>
            {invoiceData.conceptos.map((concepto, index) => (
              <tr key={index}>
                <td className={styles.textCenter}>{concepto.cantidad}</td>
                <td>{concepto.unidad}</td>
                <td className={styles.textCenter}>{concepto.claveUnidad}</td>
                <td className={styles.textCenter}>{concepto.claveProdServ}</td>
                <td>{concepto.descripcion}</td>
                <td className={styles.textRight}>${concepto.valorUnitario.toFixed(2)}</td>
                <td className={styles.textRight}>{concepto.descuento > 0 ? `$${concepto.descuento.toFixed(2)}` : '-'}</td>
                <td className={styles.textCenter}>{formatImpuestos(concepto.taxes)}</td>
                <td className={styles.textRight}>${concepto.importe.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* CFDI Relacionados y Total con Letra */}
      {(invoiceData.relatedCfdis?.length > 0 || invoiceData.totalConLetra) && (
        <div className={styles.relatedSection}>
          {invoiceData.relatedCfdis?.length > 0 && (
            <div className={styles.relatedCfdis}>
              <div className={styles.sectionTitle}>CFDI RELACIONADOS</div>
              {invoiceData.relatedCfdis.map((rc, idx) => (
                <p key={idx}><strong>{rc.tipoRelacion}:</strong> {rc.uuid}</p>
              ))}
            </div>
          )}
          {invoiceData.totalConLetra && (
            <div className={styles.totalLetra}>
              <strong>IMPORTE CON LETRA</strong><br />
              {invoiceData.totalConLetra}
            </div>
          )}
        </div>
      )}

      {/* Totales y QR */}
      <div className={styles.totalesSection}>
        <div className={styles.qrContainer}>
          {invoiceData.qrCodeBase64 ? (
            <img src={`data:image/png;base64,${invoiceData.qrCodeBase64}`} alt="QR" className={styles.qrImage} />
          ) : (
            <div className={styles.qrPlaceholder}>
              <p>Código QR</p>
              <p className={styles.qrHint}>Se generará automáticamente</p>
            </div>
          )}
        </div>
        <div className={styles.totalesBox}>
          <div className={styles.totalRow}>
            <span>Subtotal:</span>
            <span>${invoiceData.subtotal.toFixed(2)}</span>
          </div>
          {invoiceData.descuento > 0 && (
            <div className={styles.totalRow}>
              <span>Descuento:</span>
              <span>${invoiceData.descuento.toFixed(2)}</span>
            </div>
          )}
          {invoiceData.impuestos?.traslados?.map((imp, idx) => (
            <div key={idx} className={styles.totalRow}>
              <span>{imp.nombre || 'IVA'} ({imp.tasaOCuota ? (parseFloat(imp.tasaOCuota) * 100).toFixed(0) : '0'}%):</span>
              <span>${imp.importe.toFixed(2)}</span>
            </div>
          ))}
          {invoiceData.impuestos?.retenciones?.map((imp, idx) => (
            <div key={idx} className={styles.totalRow}>
              <span>Ret. {imp.nombre || imp.impuesto}:</span>
              <span>-${imp.importe.toFixed(2)}</span>
            </div>
          ))}
          <div className={`${styles.totalRow} ${styles.totalFinal}`}>
            <span>TOTAL:</span>
            <span>${invoiceData.total.toFixed(2)}</span>
          </div>
        </div>
      </div>

      {/* Pie con Certificados y Sellos */}
      <div className={styles.footer}>
        <div className={styles.certificadosSection}>
          <div className={styles.certificadoRow}>
            <strong>Folio Fiscal (UUID):</strong> {invoiceData.comprobante.uuid}
          </div>
          <div className={styles.certificadoRow}>
            <strong>No. Serie del Certificado del SAT:</strong> {invoiceData.certificados?.noCertificadoSAT || 'N/A'}
          </div>
          <div className={styles.certificadoRow}>
            <strong>No. Serie del Certificado del Emisor:</strong> {invoiceData.certificados?.noCertificadoEmisor || 'N/A'}
          </div>
          <div className={styles.certificadoRow}>
            <strong>Fecha y Hora de Certificación:</strong> {invoiceData.certificados?.fechaTimbrado || 'N/A'}
          </div>
        </div>
        
        <div className={styles.sellosSection}>
          <div className={styles.selloBox}>
            <div className={styles.selloLabel}>Sello Digital del CFDI:</div>
            <div className={styles.selloText}>{invoiceData.selloDigital || 'N/A'}</div>
          </div>
          <div className={styles.selloBox}>
            <div className={styles.selloLabel}>Sello Digital del SAT:</div>
            <div className={styles.selloText}>{invoiceData.selloSAT || 'N/A'}</div>
          </div>
          <div className={styles.selloBox}>
            <div className={styles.selloLabel}>Cadena Original del Complemento de Certificación Digital del SAT:</div>
            <div className={styles.selloText}>{invoiceData.cadenaOriginal || 'N/A'}</div>
          </div>
        </div>

        <div className={styles.leyenda}>
          Este documento es una representación impresa de un CFDI
        </div>
      </div>
    </div>
  );

  // Variante 2: Encabezado corporativo a color
  const renderCorporateColorLayout = () => (
    <div className={styles.corporateColorLayout}>
      {/* Banda superior a color */}
      <div className={styles.bandaSuperior} style={{ backgroundColor: config.primaryColor }}>
        <div className={styles.bandaLogo}>
          {config.logoUrl && <img src={config.logoUrl} alt="Logo" className={styles.logoWhite} />}
          <div className={styles.nombreComercial}>{invoiceData.emisor.nombreComercial || invoiceData.emisor.razonSocial}</div>
        </div>
        <div className={styles.bandaEmisor}>
          <h1>{invoiceData.emisor.razonSocial}</h1>
          <p><strong>RFC:</strong> {invoiceData.emisor.rfc}</p>
          <p><strong>Régimen:</strong> {invoiceData.emisor.regimenFiscal}</p>
          <p><strong>Lugar de Expedición:</strong> {invoiceData.comprobante.lugarExpedicion}</p>
        </div>
      </div>

      {/* Segunda banda */}
      <div className={styles.bandaDatos}>
        <div className={styles.datosPago}>
          <p><strong>Forma de Pago:</strong> {invoiceData.comprobante.formaPago}</p>
          <p><strong>Método de Pago:</strong> {invoiceData.comprobante.metodoPago}</p>
          <p><strong>Moneda:</strong> {invoiceData.comprobante.moneda} {invoiceData.comprobante.tipoCambio && `(TC: ${invoiceData.comprobante.tipoCambio})`}</p>
          {invoiceData.comprobante.exportacion && <p><strong>Exportación:</strong> {invoiceData.comprobante.exportacion}</p>}
        </div>
        <div className={styles.recuadroFolio} style={{ backgroundColor: config.primaryColor }}>
          <h2>{invoiceData.comprobante.tipoComprobante}</h2>
          <p><strong>{invoiceData.comprobante.serie}-{invoiceData.comprobante.folio}</strong></p>
          <p><strong>Fecha de Emisión:</strong></p>
          <p>{invoiceData.comprobante.fecha}</p>
        </div>
      </div>

      {/* Cliente */}
      <div className={styles.clienteSection}>
        <div className={styles.sectionTitle}>DATOS DEL CLIENTE</div>
        <div className={styles.infoGrid}>
          <p><strong>Nombre:</strong> {invoiceData.receptor.nombre}</p>
          <p><strong>RFC:</strong> {invoiceData.receptor.rfc}</p>
          <p><strong>Uso CFDI:</strong> {invoiceData.receptor.usoCFDI}</p>
          <p><strong>Domicilio Fiscal:</strong> {invoiceData.receptor.domicilioFiscal}</p>
          <p><strong>Régimen Fiscal:</strong> {invoiceData.receptor.regimenFiscal}</p>
        </div>
      </div>

      {/* Conceptos */}
      <table className={styles.conceptosTable}>
        <thead>
          <tr>
            <th>Cantidad</th>
            <th>Unidad</th>
            <th>Clave Unidad</th>
            <th>Clave SAT</th>
            <th>Descripción</th>
            <th className={styles.textRight}>Valor Unit.</th>
            <th className={styles.textRight}>Descuento</th>
            <th>Impuestos</th>
            <th className={styles.textRight}>Importe</th>
          </tr>
        </thead>
        <tbody>
          {invoiceData.conceptos.map((concepto, index) => (
            <tr key={index}>
              <td className={styles.textCenter}>{concepto.cantidad}</td>
              <td>{concepto.unidad}</td>
              <td className={styles.textCenter}>{concepto.claveUnidad}</td>
              <td className={styles.textCenter}>{concepto.claveProdServ}</td>
              <td>{concepto.descripcion}</td>
              <td className={styles.textRight}>${concepto.valorUnitario.toFixed(2)}</td>
              <td className={styles.textRight}>{concepto.descuento > 0 ? `$${concepto.descuento.toFixed(2)}` : '-'}</td>
              <td className={styles.textCenter}>{formatImpuestos(concepto.taxes)}</td>
              <td className={styles.textRight}>${concepto.importe.toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* CFDI Relacionados */}
      {invoiceData.relatedCfdis?.length > 0 && (
        <div className={styles.relatedBanda}>
          <div className={styles.relatedBandaTitle}>CFDI RELACIONADOS</div>
          {invoiceData.relatedCfdis.map((rc, idx) => (
            <p key={idx}><strong>{rc.tipoRelacion}:</strong> {rc.uuid}</p>
          ))}
        </div>
      )}

      {/* Importe con Letra y Totales */}
      <div className={styles.totalesSection}>
        <div className={styles.importeLetra}>
          <div className={styles.importeLetraTitle}>IMPORTE CON LETRA</div>
          {invoiceData.totalConLetra || '(Total con letra)'}
        </div>
        <div className={styles.totalesBox} style={{ backgroundColor: config.primaryColor }}>
          <div className={styles.totalRow}>
            <span>Subtotal:</span>
            <span>${invoiceData.subtotal.toFixed(2)}</span>
          </div>
          {invoiceData.descuento > 0 && (
            <div className={styles.totalRow}>
              <span>Descuento:</span>
              <span>${invoiceData.descuento.toFixed(2)}</span>
            </div>
          )}
          {invoiceData.impuestos?.traslados?.map((imp, idx) => (
            <div key={idx} className={styles.totalRow}>
              <span>{imp.nombre || 'IVA'} ({imp.tasaOCuota ? (parseFloat(imp.tasaOCuota) * 100).toFixed(0) : '0'}%):</span>
              <span>${imp.importe.toFixed(2)}</span>
            </div>
          ))}
          {invoiceData.impuestos?.retenciones?.map((imp, idx) => (
            <div key={idx} className={styles.totalRow}>
              <span>Ret. {imp.nombre || imp.impuesto}:</span>
              <span>-$${imp.importe.toFixed(2)}</span>
            </div>
          ))}
          <div className={`${styles.totalRow} ${styles.totalFinal}`}>
            <span>TOTAL:</span>
            <span>${invoiceData.total.toFixed(2)}</span>
          </div>
        </div>
      </div>

      {/* Pie con QR y Certificados */}
      <div className={styles.pieSection}>
        <div className={styles.qrContainer}>
          {invoiceData.qrCodeBase64 ? (
            <img src={`data:image/png;base64,${invoiceData.qrCodeBase64}`} alt="QR" className={styles.qrImage} />
          ) : (
            <div className={styles.qrPlaceholder}>
              <p>Código QR</p>
              <p className={styles.qrHint}>Se generará automáticamente</p>
            </div>
          )}
        </div>
        <div className={styles.certificadosInfo}>
          <div className={styles.certificadoRow}>
            <strong>Folio Fiscal (UUID):</strong> {invoiceData.comprobante.uuid}
          </div>
          <div className={styles.certificadoRow}>
            <strong>No. Serie del Certificado del Emisor:</strong> {invoiceData.certificados?.noCertificadoEmisor || 'N/A'}
          </div>
          <div className={styles.certificadoRow}>
            <strong>No. Serie del Certificado del SAT:</strong> {invoiceData.certificados?.noCertificadoSAT || 'N/A'}
          </div>
          <div className={styles.certificadoRow}>
            <strong>Fecha y Hora de Certificación:</strong> {invoiceData.certificados?.fechaTimbrado || 'N/A'}
          </div>
          <div className={styles.certificadoRow}>
            <strong>Sello Digital del CFDI:</strong><br />
            <span className={styles.selloText}>{invoiceData.selloDigital || 'N/A'}</span>
          </div>
          <div className={styles.certificadoRow}>
            <strong>Sello Digital del SAT:</strong><br />
            <span className={styles.selloText}>{invoiceData.selloSAT || 'N/A'}</span>
          </div>
          <div className={styles.certificadoRow}>
            <strong>Cadena Original del Complemento de Certificación Digital del SAT:</strong><br />
            <span className={styles.selloText}>{invoiceData.cadenaOriginal || 'N/A'}</span>
          </div>
        </div>
      </div>

      <div className={styles.leyenda}>
        Este documento es una representación impresa de un CFDI
      </div>
    </div>
  );

  // Variante 3: Dos columnas
  const renderTwoColumnsLayout = () => (
    <div className={styles.twoColumnsLayout}>
      {/* Encabezado */}
      <div className={styles.headerSuperior}>
        <div className={styles.headerLeft}>
          {config.logoUrl && <img src={config.logoUrl} alt="Logo" className={styles.logo} />}
          <div className={styles.nombreEmisor}>{invoiceData.emisor.razonSocial}</div>
        </div>
        <div className={styles.headerRight}>
          <div className={styles.tipoComprobante}>{invoiceData.comprobante.tipoComprobante}</div>
          <p><strong>Serie:</strong> {invoiceData.comprobante.serie} <strong>Folio:</strong> {invoiceData.comprobante.folio}</p>
          <p><strong>Fecha de Emisión:</strong> {invoiceData.comprobante.fecha}</p>
          <p><strong>Lugar de Expedición:</strong> {invoiceData.comprobante.lugarExpedicion}</p>
        </div>
      </div>

      {/* Contenido en dos columnas */}
      <div className={styles.contenidoPrincipal}>
        {/* Columna izquierda */}
        <div className={styles.columnaIzquierda}>
          <div className={styles.bloque}>
            <div className={styles.bloqueTitle}>EMISOR</div>
            <p><strong>RFC:</strong> {invoiceData.emisor.rfc}</p>
            <p><strong>Razón Social:</strong> {invoiceData.emisor.razonSocial}</p>
            <p><strong>Régimen:</strong> {invoiceData.emisor.regimenFiscal}</p>
            <p><strong>Domicilio:</strong> {invoiceData.emisor.domicilioFiscal}</p>
            {invoiceData.emisor.telefono && <p><strong>Teléfono:</strong> {invoiceData.emisor.telefono}</p>}
            {invoiceData.emisor.correo && <p><strong>Correo:</strong> {invoiceData.emisor.correo}</p>}
          </div>

          <div className={styles.bloque}>
            <div className={styles.bloqueTitle}>RECEPTOR</div>
            <p><strong>Nombre:</strong> {invoiceData.receptor.nombre}</p>
            <p><strong>RFC:</strong> {invoiceData.receptor.rfc}</p>
            <p><strong>Régimen Fiscal:</strong> {invoiceData.receptor.regimenFiscal}</p>
            <p><strong>Domicilio Fiscal:</strong> {invoiceData.receptor.domicilioFiscal}</p>
            <p><strong>Uso de CFDI:</strong> {invoiceData.receptor.usoCFDI}</p>
          </div>

          <div className={styles.bloque}>
            <div className={styles.bloqueTitle}>DATOS DE LA FACTURA</div>
            <p><strong>Método de Pago:</strong> {invoiceData.comprobante.metodoPago}</p>
            <p><strong>Forma de Pago:</strong> {invoiceData.comprobante.formaPago}</p>
            {invoiceData.comprobante.condicionesPago && <p><strong>Condiciones:</strong> {invoiceData.comprobante.condicionesPago}</p>}
            <p><strong>Moneda:</strong> {invoiceData.comprobante.moneda}</p>
            {invoiceData.comprobante.tipoCambio && <p><strong>Tipo de Cambio:</strong> {invoiceData.comprobante.tipoCambio}</p>}
            {invoiceData.comprobante.exportacion && <p><strong>Exportación:</strong> {invoiceData.comprobante.exportacion}</p>}
          </div>

          {invoiceData.globalData && (
            <div className={styles.bloque}>
              <div className={styles.bloqueTitle}>CFDI GLOBAL</div>
              <p><strong>Periodicidad:</strong> {invoiceData.globalData.periodicidad}</p>
              <p><strong>Mes(es):</strong> {invoiceData.globalData.meses}</p>
              <p><strong>Año:</strong> {invoiceData.globalData.anio}</p>
            </div>
          )}
        </div>

        {/* Columna derecha */}
        <div className={styles.columnaDerecha}>
          <div className={styles.resumenCertificacion}>
            <div className={styles.resumenTitle}>RESUMEN DE CERTIFICACIÓN</div>
            <div className={styles.resumenItem}>
              <strong>Folio Fiscal (UUID):</strong><br />
              {invoiceData.comprobante.uuid}
            </div>
            <div className={styles.resumenItem}>
              <strong>No. Serie Cert. Emisor:</strong><br />
              {invoiceData.certificados?.noCertificadoEmisor || 'N/A'}
            </div>
            <div className={styles.resumenItem}>
              <strong>No. Serie Cert. SAT:</strong><br />
              {invoiceData.certificados?.noCertificadoSAT || 'N/A'}
            </div>
            <div className={styles.resumenItem}>
              <strong>Fecha y Hora Certificación:</strong><br />
              {invoiceData.certificados?.fechaTimbrado || 'N/A'}
            </div>
          </div>

          <div className={styles.totalesBox} style={{ backgroundColor: config.primaryColor }}>
            <div className={styles.totalRow}>
              <span>Subtotal:</span>
              <span>${invoiceData.subtotal.toFixed(2)}</span>
            </div>
            {invoiceData.descuento > 0 && (
              <div className={styles.totalRow}>
                <span>Descuento:</span>
                <span>${invoiceData.descuento.toFixed(2)}</span>
              </div>
            )}
            {invoiceData.impuestos?.traslados?.map((imp, idx) => (
              <div key={idx} className={styles.totalRow}>
                <span>{imp.nombre || 'IVA'} ({imp.tasaOCuota ? (parseFloat(imp.tasaOCuota) * 100).toFixed(0) : '0'}%):</span>
                <span>${imp.importe.toFixed(2)}</span>
              </div>
            ))}
            {invoiceData.impuestos?.retenciones?.map((imp, idx) => (
              <div key={idx} className={styles.totalRow}>
                <span>Ret. {imp.nombre || imp.impuesto}:</span>
                <span>-$${imp.importe.toFixed(2)}</span>
              </div>
            ))}
            <div className={`${styles.totalRow} ${styles.totalFinal}`}>
              <span>TOTAL:</span>
              <span>${invoiceData.total.toFixed(2)}</span>
            </div>
          </div>

          {invoiceData.totalConLetra && (
            <div className={styles.totalLetraBox}>
              <div className={styles.totalLetraTitle}>IMPORTE CON LETRA</div>
              {invoiceData.totalConLetra}
            </div>
          )}
        </div>
      </div>

      {/* Conceptos */}
      <div className={styles.conceptosSection}>
        <div className={styles.sectionTitle}>CONCEPTOS</div>
        <table className={styles.conceptosTable}>
          <thead>
            <tr>
              <th>Cant.</th>
              <th>Unidad</th>
              <th>Clave Unidad</th>
              <th>Clave SAT</th>
              <th>Descripción</th>
              <th className={styles.textRight}>Valor Unit.</th>
              <th className={styles.textRight}>Desc.</th>
              <th>Impuestos</th>
              <th className={styles.textRight}>Importe</th>
            </tr>
          </thead>
          <tbody>
            {invoiceData.conceptos.map((concepto, index) => (
              <tr key={index}>
                <td className={styles.textCenter}>{concepto.cantidad}</td>
                <td>{concepto.unidad}</td>
                <td className={styles.textCenter}>{concepto.claveUnidad}</td>
                <td className={styles.textCenter}>{concepto.claveProdServ}</td>
                <td>{concepto.descripcion}</td>
                <td className={styles.textRight}>${concepto.valorUnitario.toFixed(2)}</td>
                <td className={styles.textRight}>{concepto.descuento > 0 ? `$${concepto.descuento.toFixed(2)}` : '-'}</td>
                <td className={styles.textCenter}>{formatImpuestos(concepto.taxes)}</td>
                <td className={styles.textRight}>${concepto.importe.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* CFDI Relacionados */}
      {invoiceData.relatedCfdis?.length > 0 && (
        <div className={styles.relatedSection}>
          <div className={styles.relatedTitle}>CFDI RELACIONADOS</div>
          {invoiceData.relatedCfdis.map((rc, idx) => (
            <p key={idx}><strong>{rc.tipoRelacion}:</strong> {rc.uuid}</p>
          ))}
        </div>
      )}

      {/* Pie con QR y Sellos */}
      <div className={styles.pieSection}>
        <div className={styles.qrContainer}>
          {invoiceData.qrCodeBase64 ? (
            <img src={`data:image/png;base64,${invoiceData.qrCodeBase64}`} alt="QR" className={styles.qrImage} />
          ) : (
            <div className={styles.qrPlaceholder}>
              <p>Código QR</p>
              <p className={styles.qrHint}>Se generará automáticamente</p>
            </div>
          )}
        </div>
        <div className={styles.sellosSection}>
          <div className={styles.selloBox}>
            <div className={styles.selloLabel}>Sello Digital del CFDI:</div>
            <div className={styles.selloText}>{invoiceData.selloDigital || 'N/A'}</div>
          </div>
          <div className={styles.selloBox}>
            <div className={styles.selloLabel}>Sello Digital del SAT:</div>
            <div className={styles.selloText}>{invoiceData.selloSAT || 'N/A'}</div>
          </div>
          <div className={styles.selloBox}>
            <div className={styles.selloLabel}>Cadena Original del Complemento de Certificación Digital del SAT:</div>
            <div className={styles.selloText}>{invoiceData.cadenaOriginal || 'N/A'}</div>
          </div>
        </div>
      </div>

      <div className={styles.leyenda}>
        Este documento es una representación impresa de un CFDI
      </div>
    </div>
  );

  // Variante 4: Factura global / detalle extendido
  const renderGlobalExtendedLayout = () => (
    <div className={styles.globalExtendedLayout}>
      {/* Encabezado */}
      <div className={styles.encabezadoPrincipal}>
        <div className={styles.encabezadoLeft}>
          <div className={styles.razonSocial}>{invoiceData.emisor.razonSocial}</div>
          {config.logoUrl && <img src={config.logoUrl} alt="Logo" className={styles.logoSmall} />}
        </div>
        <div className={styles.encabezadoRight}>
          <div className={styles.tipoComprobante}>{invoiceData.comprobante.tipoComprobante}</div>
          <p><strong>Serie:</strong> {invoiceData.comprobante.serie} <strong>Folio:</strong> {invoiceData.comprobante.folio}</p>
          <p><strong>Fecha de Emisión:</strong> {invoiceData.comprobante.fecha}</p>
          <p><strong>Lugar de Expedición:</strong> {invoiceData.comprobante.lugarExpedicion}</p>
        </div>
      </div>

      {/* Fila datos emisor */}
      <div className={styles.filaDatosEmisor}>
        <span><strong>RFC:</strong> {invoiceData.emisor.rfc}</span>
        <span><strong>Régimen:</strong> {invoiceData.emisor.regimenFiscal}</span>
        <span><strong>Domicilio:</strong> {invoiceData.emisor.domicilioFiscal}</span>
      </div>

      {/* Receptor y Global */}
      <div className={styles.receptorGlobalSection}>
        <div className={styles.receptorBox}>
          <div className={styles.boxTitle}>RECEPTOR</div>
          <p><strong>Nombre:</strong> {invoiceData.receptor.nombre}</p>
          <p><strong>RFC:</strong> {invoiceData.receptor.rfc}</p>
          <p><strong>Uso CFDI:</strong> {invoiceData.receptor.usoCFDI}</p>
          <p><strong>Domicilio Fiscal:</strong> {invoiceData.receptor.domicilioFiscal}</p>
        </div>
        
        {invoiceData.globalData && (
          <div className={styles.globalBox} style={{ backgroundColor: config.primaryColor }}>
            <div className={styles.boxTitle}>INFORMACIÓN CFDI GLOBAL</div>
            <p><strong>Periodicidad:</strong> {invoiceData.globalData.periodicidad}</p>
            <p><strong>Mes(es):</strong> {invoiceData.globalData.meses}</p>
            <p><strong>Año:</strong> {invoiceData.globalData.anio}</p>
          </div>
        )}
      </div>

      {/* Conceptos */}
      <div className={styles.conceptosSection}>
        <div className={styles.sectionTitle}>CONCEPTOS Y DETALLE DE TRASLADOS</div>
        <table className={styles.conceptosTable}>
          <thead>
            <tr>
              <th>Clave SAT</th>
              <th>No. Ident.</th>
              <th>Cant.</th>
              <th>Clave Unidad</th>
              <th>Unidad</th>
              <th>Descripción</th>
              <th className={styles.textRight}>Valor Unit.</th>
              <th>Impuestos</th>
              <th className={styles.textRight}>Importe</th>
            </tr>
          </thead>
          <tbody>
            {invoiceData.conceptos.map((concepto, index) => (
              <tr key={index}>
                <td className={styles.textCenter}>{concepto.claveProdServ}</td>
                <td className={styles.textCenter}>{concepto.noIdentificacion || '-'}</td>
                <td className={styles.textCenter}>{concepto.cantidad}</td>
                <td className={styles.textCenter}>{concepto.claveUnidad}</td>
                <td>{concepto.unidad}</td>
                <td>{concepto.descripcion}</td>
                <td className={styles.textRight}>${concepto.valorUnitario.toFixed(2)}</td>
                <td className={styles.textCenter}>{formatImpuestos(concepto.taxes)}</td>
                <td className={styles.textRight}>${concepto.importe.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Información Monetaria y Condiciones */}
      <div className={styles.infoMonetariaSection}>
        <div className={styles.infoMonetaria}>
          <div className={styles.boxTitle}>INFORMACIÓN MONETARIA Y CONDICIONES</div>
          <p><strong>Moneda:</strong> {invoiceData.comprobante.moneda}</p>
          {invoiceData.comprobante.tipoCambio && <p><strong>Tipo de Cambio:</strong> {invoiceData.comprobante.tipoCambio}</p>}
          <p><strong>Forma de Pago:</strong> {invoiceData.comprobante.formaPago}</p>
          <p><strong>Método de Pago:</strong> {invoiceData.comprobante.metodoPago}</p>
          {invoiceData.comprobante.condicionesPago && <p><strong>Condiciones:</strong> {invoiceData.comprobante.condicionesPago}</p>}
        </div>
        
        {invoiceData.totalConLetra && (
          <div className={styles.totalLetra}>
            <div className={styles.totalLetraTitle}>TOTAL CON LETRA</div>
            {invoiceData.totalConLetra}
          </div>
        )}
      </div>

      {/* Totales */}
      <div className={styles.totalesNumericos} style={{ backgroundColor: config.primaryColor }}>
        <div className={styles.totalRow}>
          <span>Subtotal:</span>
          <span>${invoiceData.subtotal.toFixed(2)}</span>
        </div>
        {invoiceData.descuento > 0 && (
          <div className={styles.totalRow}>
            <span>Descuentos:</span>
            <span>${invoiceData.descuento.toFixed(2)}</span>
          </div>
        )}
        {invoiceData.impuestos?.traslados?.map((imp, idx) => (
          <div key={idx} className={styles.totalRow}>
            <span>{imp.nombre || 'IVA'} ({imp.tasaOCuota ? (parseFloat(imp.tasaOCuota) * 100).toFixed(0) : '0'}%):</span>
            <span>${imp.importe.toFixed(2)}</span>
          </div>
        ))}
        {invoiceData.impuestos?.retenciones?.map((imp, idx) => (
          <div key={idx} className={styles.totalRow}>
            <span>Ret. {imp.nombre || imp.impuesto}:</span>
            <span>-$${imp.importe.toFixed(2)}</span>
          </div>
        ))}
        <div className={`${styles.totalRow} ${styles.totalFinal}`}>
          <span>TOTAL:</span>
          <span>${invoiceData.total.toFixed(2)}</span>
        </div>
      </div>

      {/* Pie con QR, Sellos y Certificados */}
      <div className={styles.pieSection}>
        <div className={styles.qrContainer}>
          {invoiceData.qrCodeBase64 ? (
            <img src={`data:image/png;base64,${invoiceData.qrCodeBase64}`} alt="QR" className={styles.qrImage} />
          ) : (
            <div className={styles.qrPlaceholder}>
              <p>Código QR</p>
              <p className={styles.qrHint}>Se generará automáticamente</p>
            </div>
          )}
        </div>
        
        <div className={styles.sellosContainer}>
          <div className={styles.selloBox}>
            <div className={styles.selloLabel}>Sello Digital del CFDI:</div>
            <div className={styles.selloText}>{invoiceData.selloDigital || 'N/A'}</div>
          </div>
          <div className={styles.selloBox}>
            <div className={styles.selloLabel}>Sello Digital del SAT:</div>
            <div className={styles.selloText}>{invoiceData.selloSAT || 'N/A'}</div>
          </div>
          <div className={styles.selloBox}>
            <div className={styles.selloLabel}>Cadena Original del Complemento de Certificación Digital del SAT:</div>
            <div className={styles.selloText}>{invoiceData.cadenaOriginal || 'N/A'}</div>
          </div>
        </div>
        
        <div className={styles.certificadosInfo}>
          <div className={styles.certItem}>
            <strong>Folio Fiscal (UUID):</strong><br />
            {invoiceData.comprobante.uuid}
          </div>
          <div className={styles.certItem}>
            <strong>No. Serie Cert. Emisor:</strong><br />
            {invoiceData.certificados?.noCertificadoEmisor || 'N/A'}
          </div>
          <div className={styles.certItem}>
            <strong>No. Serie Cert. SAT:</strong><br />
            {invoiceData.certificados?.noCertificadoSAT || 'N/A'}
          </div>
          <div className={styles.certItem}>
            <strong>Fecha y Hora Certificación:</strong><br />
            {invoiceData.certificados?.fechaTimbrado || 'N/A'}
          </div>
        </div>
      </div>

      <div className={styles.leyenda}>
        Este documento es una representación impresa de un CFDI
      </div>
    </div>
  );

  // Renderizar según la variante
  switch (config.layoutVariant) {
    case 'corporate-color':
      return renderCorporateColorLayout();
    case 'two-columns':
      return renderTwoColumnsLayout();
    case 'global-extended':
      return renderGlobalExtendedLayout();
    case 'classic-vertical':
    default:
      return renderClassicVerticalLayout();
  }
};

export default InvoiceTemplatePreviewContent;
