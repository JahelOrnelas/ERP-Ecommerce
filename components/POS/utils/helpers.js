import { PAYMENT_METHOD_LABELS, TAX_RATE, TIMEOUTS } from './constants';

const ESC_POS = {
  INIT: '\x1B\x40',
  ALIGN_LEFT: '\x1B\x61\x00',
  ALIGN_CENTER: '\x1B\x61\x01',
  ALIGN_RIGHT: '\x1B\x61\x02',
  BOLD_ON: '\x1B\x45\x01',
  BOLD_OFF: '\x1B\x45\x00',
  FONT_NORMAL: '\x1D\x21\x00',
  FONT_DOUBLE: '\x1D\x21\x30',
  LINE_FEED: '\n',
  LINE_FEED_2: '\n\n',
  CUT: '\x1D\x56\x00'
};

const DEFAULT_PAPER_SIZE = 'ThermalReceipt58';
const PAPER_SIZE_LINE_WIDTH = {
  ThermalReceipt58: 32,
  ThermalReceipt80: 42
};

const DEFAULT_LINE_WIDTH = PAPER_SIZE_LINE_WIDTH[DEFAULT_PAPER_SIZE];

export const getLineWidthForPaper = (paperSize = DEFAULT_PAPER_SIZE) => {
  return PAPER_SIZE_LINE_WIDTH[paperSize] || PAPER_SIZE_LINE_WIDTH[DEFAULT_PAPER_SIZE];
};

const getAlignCommand = (align = 'left') => {
  switch (align) {
    case 'center':
      return ESC_POS.ALIGN_CENTER;
    case 'right':
      return ESC_POS.ALIGN_RIGHT;
    default:
      return ESC_POS.ALIGN_LEFT;
  }
};

const normalizeText = (value = '') => {
  if (value === null || value === undefined) {
    return '';
  }

  let text = String(value);

  try {
    text = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  } catch {
    // Algunos entornos pueden no soportar normalize; en ese caso usamos el texto original
  }

  return text.replace(/\s+/g, ' ').trim();
};

const sanitizeTicketInfoValue = (value) => {
  if (typeof value !== 'string') {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
};

const wrapText = (text, width = DEFAULT_LINE_WIDTH) => {
  if (!text) return [];

  return text
    .split(/\r?\n/)
    .flatMap(line => {
      const sanitized = normalizeText(line);
      if (!sanitized) return [''];
      if (sanitized.length <= width) return [sanitized];

      const words = sanitized.split(' ');
      const lines = [];
      let current = '';

      words.forEach(word => {
        if (!word) return;
        const tentative = current ? `${current} ${word}` : word;
        if (tentative.length <= width) {
          current = tentative;
        } else {
          if (current) lines.push(current);
          if (word.length > width) {
            // Partir palabras largas
            for (let i = 0; i < word.length; i += width) {
              lines.push(word.slice(i, i + width));
            }
            current = '';
          } else {
            current = word;
          }
        }
      });

      if (current) lines.push(current);
      return lines.length > 0 ? lines : [''];
    });
};

const appendLines = (commands, lines, options = {}) => {
  if (!lines || lines.length === 0) return;

  const { align = 'left', bold = false, doubleSize = false } = options;
  const alignCommand = getAlignCommand(align);

  commands.push(alignCommand);
  if (doubleSize) {
    commands.push(ESC_POS.FONT_DOUBLE);
  }
  if (bold) {
    commands.push(ESC_POS.BOLD_ON);
  }

  lines.forEach(line => {
    commands.push(`${line}\n`);
  });

  if (bold) {
    commands.push(ESC_POS.BOLD_OFF);
  }
  if (doubleSize) {
    commands.push(ESC_POS.FONT_NORMAL);
  }
};

const formatTwoColumns = (left, right, width = DEFAULT_LINE_WIDTH) => {
  const leftText = normalizeText(left);
  const rightText = normalizeText(right);

  if (!leftText && !rightText) {
    return '';
  }

  const availableSpace = Math.max(width - rightText.length, 1);
  let truncatedLeft = leftText;

  if (leftText.length > availableSpace) {
    const ellipsis = availableSpace > 3 ? '...' : '.';
    const sliceLength = Math.max(availableSpace - ellipsis.length, 0);
    truncatedLeft = `${leftText.slice(0, sliceLength)}${ellipsis}`;
  }

  const spaces = Math.max(width - truncatedLeft.length - rightText.length, 1);

  return `${truncatedLeft}${' '.repeat(spaces)}${rightText}`;
};

const formatMoney = (value) => {
  const numeric = Number(value) || 0;
  return `$${numeric.toFixed(2)}`;
};

const formatDateTime = (value) => {
  const date = value instanceof Date ? value : new Date(value);
  return `${date.toLocaleDateString()} ${date.toLocaleTimeString()}`;
};

const buildItemsSection = (items, lineWidth = DEFAULT_LINE_WIDTH) => {
  if (!Array.isArray(items) || items.length === 0) {
    return ['(Sin artículos)'];
  }

  const lines = [];

  items.forEach(item => {
    const nameLines = wrapText(item?.name || 'Producto', lineWidth);
    nameLines.forEach(line => lines.push(line));

    const quantity = Number(item?.quantity || 0);
    const unitPrice = Number(item?.unitPrice || 0);
    const total = unitPrice * quantity;

    const details = `${quantity} x ${formatMoney(unitPrice)}`;
    lines.push(formatTwoColumns(details, formatMoney(total), lineWidth));
  });

  return lines;
};

// Función para formatear moneda
export const formatCurrency = (amount, currency = 'MXN') => {
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency
  }).format(amount);
};

// Función para calcular totales (con impuestos por producto)
export const calculateTotals = (items) => {
  let subtotal = 0;
  let tax = 0;

  // Calcular subtotal e impuestos por cada item según su configuración
  items.forEach(item => {
    const itemSubtotal = parseFloat(item.subtotal) || 0;
    subtotal += itemSubtotal;

    // Solo calcular impuestos si el producto tiene hasTax activado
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
    iva: tax, // Renombrado para mantener compatibilidad, pero incluye IVA + IEPS
    total
  };
};

// Función para obtener etiqueta de método de pago
export const getPaymentMethodLabel = (method) => {
  return PAYMENT_METHOD_LABELS[method] || 'Otro';
};

// Función para auto-focus en la tabla de conceptos
export const focusOnTicketsTable = () => {
  setTimeout(() => {
    const ticketsTable = document.querySelector('[data-area="tickets-table"]');
    if (ticketsTable) {
      ticketsTable.scrollIntoView({ behavior: 'smooth', block: 'start' });
      const firstCodeInput = ticketsTable.querySelector('input[data-codigo-input="true"]');
      if (firstCodeInput) {
        firstCodeInput.focus();
      }
    }
  }, TIMEOUTS.AUTO_FOCUS_DELAY);
};

// Función para preparar datos de venta para el backend
export const prepareSaleData = (currentTicket, totals, paymentData, user, productos) => {
  return {
    items: currentTicket.items,
    customer: currentTicket.customer,
    operationType: currentTicket.operationType,
    totals,
    payment: paymentData,
    vendor: user,
    // Pasar cache de productos para encontrar id_temporal de almacenes
    productosCache: productos.map(p => ({
      id: p.id,
      id_temporal: p.id_temporal || null,
      st_productos_almacenes: (p.st_productos_almacenes || []).map(a => ({
        id_temporal: a.id_temporal || null,
        cantidad: a.cantidad,
        sucursal: a.sucursal
      }))
    }))
  };
};

// Función para preparar datos del ticket para impresión
export const prepareTicketDataForPrint = (
  ventaCreada,
  currentTicket,
  totals,
  paymentData,
  customerPoints,
  cajero = {},
  branch = null,
  tenant = null,
  ticketConfiguration = null
) => {
  const manualDiscountInfo = paymentData?.manualDiscount || null;
  let manualDiscountAmount = 0;
  let manualDiscountLabel = null;
  let manualDiscountReason = null;

  if (manualDiscountInfo) {
    if (typeof manualDiscountInfo.amount === 'number') {
      manualDiscountAmount = manualDiscountInfo.amount;
    } else if (manualDiscountInfo.type === 'percentage') {
      const pct = Number(manualDiscountInfo.value) || 0;
      manualDiscountAmount = (totals.total || 0) * (pct / 100);
      manualDiscountLabel = `${pct.toFixed(2).replace(/\.?0+$/, '')}%`;
    } else {
      manualDiscountAmount = Number(manualDiscountInfo.value) || 0;
    }
    manualDiscountReason = manualDiscountInfo.reason || null;
  }

  const normalizedManualDiscountAmount = Number(
    Math.min(Math.max(manualDiscountAmount, 0), totals.total || 0).toFixed(2)
  );

  // Leer información de canje de puntos desde la venta creada (campos abonado y recibido)
  const pointsRedemption = ventaCreada && (ventaCreada.abonado > 0 || ventaCreada.recibido > 0) ? {
    pointsRedeemed: ventaCreada.recibido, // puntos_canjeados
    discountAmount: ventaCreada.abonado, // descuento_puntos
    originalTotal: totals.total
  } : null;

  const configBusinessName = sanitizeTicketInfoValue(ticketConfiguration?.businessName);
  const configBusinessAddress = sanitizeTicketInfoValue(ticketConfiguration?.businessAddress);
  const configBusinessPhone = sanitizeTicketInfoValue(ticketConfiguration?.businessPhone);
  const configBusinessEmail = sanitizeTicketInfoValue(ticketConfiguration?.businessEmail);
  const configFooterMessage = sanitizeTicketInfoValue(ticketConfiguration?.footerMessage);

  const businessInfo = {
    name: configBusinessName || tenant?.name || ventaCreada?.tenant?.name || branch?.name || 'Mi Negocio',
    branchName: branch?.name || ventaCreada?.branch?.name || null,
    address: configBusinessAddress || branch?.address || ventaCreada?.branch?.address || null,
    phone: configBusinessPhone || branch?.phone || ventaCreada?.branch?.phone || null,
    email: configBusinessEmail || null,
    footerMessage: configFooterMessage || branch?.ticketFooter || null,
    logoUrl: ticketConfiguration?.logoUrl || null
  };

  const normalizedSplitPayments = Array.isArray(paymentData?.splitPayments)
    ? paymentData.splitPayments
    : [];
  const rawSplitPayments = Array.isArray(paymentData?.rawSplitPayments)
    ? paymentData.rawSplitPayments
    : [];

  const cashSplit = paymentData?.method === 'multiple'
    ? normalizedSplitPayments.find(entry => entry.backendMethod === 'cash')
    : null;

  const cashReceived = paymentData?.method === 'cash'
    ? (paymentData?.receivedAmount ?? paymentData?.amountReceived ?? 0)
    : paymentData?.method === 'multiple'
      ? (cashSplit?.originalAmount ?? cashSplit?.amount ?? 0)
      : 0;

  const changeAmount = paymentData?.method === 'cash'
    ? (paymentData?.change ?? 0)
    : paymentData?.method === 'multiple'
      ? (paymentData?.change ?? 0)
      : 0;

  const fallbackRedemption = paymentData?.pointsRedemption
    ? {
      pointsRedeemed: paymentData.pointsRedemption.pointsRedeemed || 0,
      discountAmount: paymentData.pointsRedemption.discountAmount || 0,
      originalTotal: totals.total
    }
    : null;

  const effectivePointsRedemption = pointsRedemption || fallbackRedemption;
  const normalizedPointsDiscountAmount = Number(
    Math.min(
      Math.max(
        effectivePointsRedemption?.discountAmount || 0,
        0
      ),
      totals.total || 0
    ).toFixed(2)
  );

  const totalDiscountAmount = Number(
    (normalizedManualDiscountAmount + normalizedPointsDiscountAmount).toFixed(2)
  );

  const finalTotal = Number(
    Math.max((totals.total || 0) - totalDiscountAmount, 0).toFixed(2)
  );

  return {
    venta: {
      folio: ventaCreada?.id || `V-${Date.now()}`,
      fecha: new Date(),
      branchCode: branch?.code || ventaCreada?.branch?.code || null
    },
    items: currentTicket.items,
    totals: {
      ...totals,
      grossTotal: totals.total,
      total: finalTotal
    },
    customer: currentTicket.customer,
    customerPoints: customerPoints || null,
    paymentMethod: paymentData.methodLabel
      || getPaymentMethodLabel(paymentData.methodId || paymentData.method),
    cashReceived: paymentData.method === 'cash' || paymentData.method === 'multiple' ? cashReceived : 0,
    change: paymentData.method === 'cash' || paymentData.method === 'multiple' ? changeAmount : 0,
    payments: normalizedSplitPayments.length > 0 ? normalizedSplitPayments : null,
    rawPayments: rawSplitPayments.length > 0 ? rawSplitPayments : null,
    // Información de canje de puntos (desde la venta creada)
    pointsRedemption: effectivePointsRedemption
      ? {
        ...effectivePointsRedemption,
        discountAmount: normalizedPointsDiscountAmount
      }
      : null,
    manualDiscount: normalizedManualDiscountAmount > 0
      ? {
        amount: normalizedManualDiscountAmount,
        label: manualDiscountLabel,
        reason: manualDiscountReason
      }
      : null,
    discountSummary: {
      manual: normalizedManualDiscountAmount,
      points: normalizedPointsDiscountAmount,
      total: totalDiscountAmount
    },
    finalTotal,
    cajero,
    business: businessInfo
  };
};

export const buildSaleTicketEscPos = (ticketData, options = {}) => {
  const paperSize = options.paperSize || DEFAULT_PAPER_SIZE;
  const lineWidth = options.lineWidth || getLineWidthForPaper(paperSize);
  const separatorChar = options.separatorChar || '-';
  const separatorLine = `${separatorChar.repeat(lineWidth)}\n`;

  const commands = [ESC_POS.INIT];

  const appendBlankLine = () => {
    commands.push(ESC_POS.LINE_FEED);
  };

  const businessName = ticketData?.business?.name || 'Ticket de Venta';

  if (options.logo) {
    commands.push(ESC_POS.ALIGN_CENTER);
    commands.push(options.logo);
    commands.push(ESC_POS.LINE_FEED);
  }

  appendLines(commands, wrapText(businessName, lineWidth), {
    align: 'center',
    bold: true,
    doubleSize: true
  });

  if (ticketData?.business?.branchName) {
    appendLines(commands, wrapText(ticketData.business.branchName, lineWidth), { align: 'center' });
  }

  if (ticketData?.business?.address) {
    appendLines(commands, wrapText(ticketData.business.address, lineWidth), { align: 'center' });
  }

  if (ticketData?.business?.phone) {
    appendLines(commands, wrapText(`Tel: ${ticketData.business.phone}`, lineWidth), { align: 'center' });
  }

  if (ticketData?.business?.email) {
    appendLines(commands, wrapText(`Email: ${ticketData.business.email}`, lineWidth), { align: 'center' });
  }

  appendBlankLine();

  const folio = ticketData?.venta?.folio || 'N/A';
  const branchCode = ticketData?.venta?.branchCode ? `Caja: ${ticketData.venta.branchCode}` : '';
  const fecha = ticketData?.venta?.fecha ? formatDateTime(ticketData.venta.fecha) : formatDateTime(new Date());

  appendLines(
    commands,
    wrapText(formatTwoColumns(`Folio: ${folio}`, branchCode, lineWidth), lineWidth),
    { align: 'left' }
  );
  appendLines(commands, wrapText(`Fecha: ${fecha}`, lineWidth), { align: 'left' });

  appendBlankLine();
  commands.push(separatorLine);

  // Cliente
  const customer = ticketData?.customer || {};
  const customerName = customer?.name || customer?.displayName || 'PÚBLICO GENERAL';
  appendLines(commands, wrapText('Cliente:', lineWidth), { align: 'left', bold: true });
  appendLines(commands, wrapText(customerName, lineWidth), { align: 'left' });

  if (customer?.email) {
    appendLines(commands, wrapText(`Email: ${customer.email}`, lineWidth), { align: 'left' });
  }
  if (customer?.phone) {
    appendLines(commands, wrapText(`Tel: ${customer.phone}`, lineWidth), { align: 'left' });
  }

  appendBlankLine();
  commands.push(separatorLine);

  appendLines(commands, wrapText('Detalle de venta', lineWidth), { align: 'center', bold: true });
  commands.push(separatorLine);

  const itemsLines = buildItemsSection(ticketData?.items || [], lineWidth);
  appendLines(commands, itemsLines, { align: 'left' });

  commands.push(separatorLine);

  const totals = ticketData?.totals || {};
  const grossSubtotal = totals.grossTotal !== undefined ? totals.grossTotal : totals.subtotal;
  appendLines(commands, [
    formatTwoColumns('Subtotal', formatMoney(grossSubtotal || 0), lineWidth),
    formatTwoColumns('Impuestos', formatMoney(totals.iva || 0), lineWidth)
  ], { align: 'left' });

  const discountSummary = ticketData?.discountSummary || {};
  const manualDiscountData = ticketData?.manualDiscount || null;

  if (discountSummary.manual > 0) {
    const manualLabel = manualDiscountData?.label
      ? `Descuento manual (${manualDiscountData.label})`
      : 'Descuento manual';
    appendLines(commands, [
      formatTwoColumns(manualLabel, `-${formatMoney(discountSummary.manual)}`, lineWidth)
    ], { align: 'left' });
    if (manualDiscountData?.reason) {
      appendLines(commands, wrapText(`  Motivo: ${manualDiscountData.reason}`, lineWidth), { align: 'left' });
    }
  }

  if (discountSummary.points > 0) {
    appendLines(commands, [
      formatTwoColumns('Canje de puntos', `-${formatMoney(discountSummary.points)}`, lineWidth)
    ], { align: 'left' });
  }

  appendLines(commands, [
    formatTwoColumns('Total', formatMoney(totals.total || 0), lineWidth)
  ], { align: 'left', bold: true });

  appendBlankLine();
  commands.push(separatorLine);

  appendLines(commands, wrapText('Pago', lineWidth), { align: 'center', bold: true });
  appendLines(commands, [
    formatTwoColumns('Método', ticketData?.paymentMethod || 'N/A', lineWidth)
  ], { align: 'left' });

  const cashReceived = Number(ticketData?.cashReceived || 0);
  const change = Number(ticketData?.change || 0);
  if (cashReceived > 0) {
    appendLines(commands, [
      formatTwoColumns('Recibido', formatMoney(cashReceived), lineWidth),
      formatTwoColumns('Cambio', formatMoney(change), lineWidth)
    ], { align: 'left' });
  }

  if (ticketData?.pointsRedemption) {
    const redemption = ticketData.pointsRedemption;
    appendLines(commands, wrapText(separatorLine.trim(), lineWidth), { align: 'left' });
    appendLines(commands, wrapText('Canje de puntos', lineWidth), { align: 'center', bold: true });
    appendLines(commands, [
      formatTwoColumns('Puntos usados', `${redemption.pointsRedeemed}`, lineWidth),
      formatTwoColumns('Descuento', formatMoney(redemption.discountAmount), lineWidth)
    ], { align: 'left' });
  }

  if (ticketData?.customerPoints) {
    const pointsInfo = ticketData.customerPoints;
    appendLines(commands, wrapText(separatorLine.trim(), lineWidth), { align: 'left' });
    appendLines(commands, wrapText('Programa de puntos', lineWidth), { align: 'center', bold: true });
    appendLines(commands, [
      formatTwoColumns('Puntos actuales', `${pointsInfo.puntosActuales}`, lineWidth),
      formatTwoColumns('Puntos otorgados', `${pointsInfo.puntosOtorgados}`, lineWidth),
      formatTwoColumns('Nuevo saldo', `${pointsInfo.puntosNuevos}`, lineWidth)
    ], { align: 'left' });
  }

  appendBlankLine();
  commands.push(separatorLine);

  if (ticketData?.cajero) {
    const cashierName = ticketData.cajero.displayName || ticketData.cajero.name || 'Cajero';
    appendLines(commands, wrapText(`Atendido por: ${cashierName}`, lineWidth), { align: 'center' });
  }

  const footerMessage = options.footerMessage
    || ticketData?.business?.footerMessage
    || '¡Gracias por su compra!';

  appendBlankLine();
  appendLines(commands, wrapText(footerMessage, lineWidth), { align: 'center' });
  commands.push(ESC_POS.LINE_FEED_2);
  commands.push(ESC_POS.CUT);

  return commands.join('');
};

export const encodeEscPosTicketToBase64 = (ticketContent) => {
  if (!ticketContent) return '';

  try {
    if (typeof window !== 'undefined' && typeof window.btoa === 'function') {
      return window.btoa(unescape(encodeURIComponent(ticketContent)));
    }
  } catch (error) {
    console.warn('No se pudo codificar con btoa, intentando con Buffer.', error);
  }

  if (typeof Buffer !== 'undefined') {
    return Buffer.from(ticketContent, 'utf-8').toString('base64');
  }

  throw new Error('No hay método disponible para codificar el ticket en Base64');
};

export const buildSaleTicketBase64 = (ticketData, options = {}) => {
  const escPosContent = buildSaleTicketEscPos(ticketData, options);
  return encodeEscPosTicketToBase64(escPosContent);
};

export const SELECTED_PRINTER_STORAGE_KEY = 'eureka-selected-printer';

export const getSelectedPrinter = () => {
  if (typeof window === 'undefined') {
    return null;
  }

  try {
    const storedRaw = window.localStorage.getItem(SELECTED_PRINTER_STORAGE_KEY);
    if (!storedRaw) return null;
    const parsed = JSON.parse(storedRaw);

    if (parsed?.id) {
      return {
        id: parsed.id,
        name: parsed.name || parsed.id,
        deviceId: parsed.device_id || null,
        driver: parsed.driver || null
      };
    }
  } catch (error) {
    console.warn('No se pudo leer la impresora seleccionada:', error);
  }

  return null;
};

// Función para validar que hay caja abierta
export const validateCashRegisterOpen = (hasCashRegisterOpen, operationType, alertHook) => {
  if (!hasCashRegisterOpen && operationType === 'sale') {
    alertHook.showError(
      'Caja Cerrada',
      'Debes abrir una caja antes de realizar ventas. Ve a la sección de "Abrir Caja".'
    );
    return false;
  }
  return true;
};

// Función para manejar errores de impresión
export const handlePrintError = (message, alertHook) => {
  const errorMessage = message || 'La venta se guardó correctamente, pero no se pudo imprimir el ticket.';
  console.warn('🖨️ Error de impresión:', errorMessage);
  if (alertHook?.showWarning) {
    alertHook.showWarning(
      'Advertencia de impresión',
      errorMessage
    );
  }
};

// Función para manejar errores de impresión automática
export const handleAutoPrintError = (printError, alertHook) => {
  const errorMessage = printError?.message || 'Hubo un problema al enviar el ticket a impresión.';
  console.error('🖨️ Error en impresión automática:', printError);
  if (alertHook?.showWarning) {
    alertHook.showWarning(
      'Advertencia de impresión',
      errorMessage
    );
  }
};
