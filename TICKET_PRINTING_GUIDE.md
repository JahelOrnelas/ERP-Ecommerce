# 🎫 Guía de Impresión de Tickets

Esta guía explica cómo usar el servicio de impresión para imprimir tickets con formato personalizado, logos e imágenes.

## 📋 Índice

1. [Conceptos Básicos](#conceptos-básicos)
2. [Formato de Texto](#formato-de-texto)
3. [Logos e Imágenes](#logos-e-imágenes)
4. [Estructura de Tickets](#estructura-de-tickets)
5. [Ejemplos Completos](#ejemplos-completos)

---

## Conceptos Básicos

### ¿Cómo funciona?

Para impresoras de tickets, usamos el tipo `"raw"` que envía comandos **directamente a la impresora** sin procesamiento. Esto incluye:

- ✅ Texto plano
- ✅ Comandos de formato (ESC/POS)
- ✅ Imágenes/logos (convertidos a comandos ESC/POS)
- ✅ Códigos de barras
- ✅ QR codes

**Todo se envía como string/comandos en Base64.**

---

## Formato de Texto

### Comandos ESC/POS Básicos

```javascript
// Comandos comunes para formatear texto
const ESC_POS = {
  // Inicialización
  INIT: '\x1B\x40',                    // Inicializar impresora
  
  // Alineación
  ALIGN_LEFT: '\x1B\x61\x00',          // Alinear izquierda
  ALIGN_CENTER: '\x1B\x61\x01',        // Centrar
  ALIGN_RIGHT: '\x1B\x61\x02',         // Alinear derecha
  
  // Estilos de texto
  BOLD_ON: '\x1B\x45\x01',             // Negrita ON
  BOLD_OFF: '\x1B\x45\x00',            // Negrita OFF
  UNDERLINE_ON: '\x1B\x2D\x01',        // Subrayado ON
  UNDERLINE_OFF: '\x1B\x2D\x00',       // Subrayado OFF
  
  // Tamaño de fuente
  FONT_NORMAL: '\x1D\x21\x00',         // Normal (12x24)
  FONT_DOUBLE_HEIGHT: '\x1D\x21\x10',  // Doble altura
  FONT_DOUBLE_WIDTH: '\x1D\x21\x20',   // Doble ancho
  FONT_DOUBLE: '\x1D\x21\x30',         // Doble altura y ancho
  
  // Espaciado
  LINE_FEED: '\n',                      // Nueva línea
  LINE_FEED_2: '\n\n',                 // Dos líneas
  CUT: '\x1D\x56\x00',                 // Cortar papel
  
  // Caracteres especiales
  SEPARATOR: '--------------------------------\n'
};
```

### Ejemplo: Ticket con Formato

```javascript
function createFormattedTicket() {
  const ticket = [
    ESC_POS.INIT,
    ESC_POS.ALIGN_CENTER,
    ESC_POS.BOLD_ON,
    ESC_POS.FONT_DOUBLE,
    'TICKET DE VENTA\n',
    ESC_POS.BOLD_OFF,
    ESC_POS.FONT_NORMAL,
    ESC_POS.LINE_FEED,
    ESC_POS.ALIGN_LEFT,
    'Fecha: ' + new Date().toLocaleString() + '\n',
    ESC_POS.SEPARATOR,
    'Producto: Café\n',
    'Cantidad: 2\n',
    'Precio: $5.00\n',
    ESC_POS.SEPARATOR,
    ESC_POS.ALIGN_RIGHT,
    ESC_POS.BOLD_ON,
    'Total: $10.00\n',
    ESC_POS.BOLD_OFF,
    ESC_POS.LINE_FEED_2,
    ESC_POS.ALIGN_CENTER,
    '¡Gracias por su compra!\n',
    ESC_POS.LINE_FEED_2,
    ESC_POS.CUT
  ].join('');
  
  return ticket;
}
```

---

## Logos e Imágenes

### Opción 1: Convertir Imagen a Comandos ESC/POS

Para incluir un logo, necesitas convertir la imagen a comandos ESC/POS. Aquí tienes ejemplos:

#### JavaScript (Navegador)

```javascript
// Función para convertir imagen a comandos ESC/POS
async function imageToEscPos(imageUrl, maxWidth = 384) {
  // Crear canvas
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  
  // Cargar imagen
  const img = new Image();
  img.crossOrigin = 'anonymous';
  
  return new Promise((resolve, reject) => {
    img.onload = () => {
      // Calcular dimensiones manteniendo proporción
      const ratio = img.height / img.width;
      const width = Math.min(img.width, maxWidth);
      const height = Math.floor(width * ratio);
      
      canvas.width = width;
      canvas.height = height;
      
      // Dibujar imagen en canvas
      ctx.drawImage(img, 0, 0, width, height);
      
      // Obtener datos de píxeles
      const imageData = ctx.getImageData(0, 0, width, height);
      const pixels = imageData.data;
      
      // Convertir a escala de grises y binarizar
      const binaryData = [];
      for (let y = 0; y < height; y++) {
        const row = [];
        for (let x = 0; x < width; x++) {
          const idx = (y * width + x) * 4;
          const r = pixels[idx];
          const g = pixels[idx + 1];
          const b = pixels[idx + 2];
          // Convertir a escala de grises
          const gray = (r * 0.299 + g * 0.587 + b * 0.114);
          // Binarizar (umbral 128)
          row.push(gray < 128 ? 1 : 0);
        }
        binaryData.push(row);
      }
      
      // Convertir a comandos ESC/POS
      const escPosCommands = binaryToEscPos(binaryData, width);
      resolve(escPosCommands);
    };
    
    img.onerror = reject;
    img.src = imageUrl;
  });
}

// Convertir datos binarios a comandos ESC/POS
function binaryToEscPos(binaryData, width) {
  const height = binaryData.length;
  const commands = [];
  
  // Comando para imprimir imagen en modo raster
  commands.push('\x1D\x76\x30\x00'); // GS v 0 (modo raster)
  commands.push(String.fromCharCode((width / 8) & 0xFF));
  commands.push(String.fromCharCode(((width / 8) >> 8) & 0xFF));
  commands.push(String.fromCharCode(height & 0xFF));
  commands.push(String.fromCharCode((height >> 8) & 0xFF));
  
  // Convertir cada fila a bytes
  for (let y = 0; y < height; y++) {
    const row = binaryData[y];
    let byte = 0;
    let bitCount = 0;
    
    for (let x = 0; x < width; x++) {
      if (row[x]) {
        byte |= (1 << (7 - bitCount));
      }
      bitCount++;
      
      if (bitCount === 8 || x === width - 1) {
        commands.push(String.fromCharCode(byte));
        byte = 0;
        bitCount = 0;
      }
    }
  }
  
  return commands.join('');
}

// Uso
async function createTicketWithLogo() {
  const logoCommands = await imageToEscPos('https://ejemplo.com/logo.png', 384);
  
  const ticket = [
    ESC_POS.INIT,
    ESC_POS.ALIGN_CENTER,
    logoCommands,
    ESC_POS.LINE_FEED,
    ESC_POS.ALIGN_LEFT,
    // ... resto del ticket
  ].join('');
  
  return ticket;
}
```

#### Python (Backend)

```python
from PIL import Image
import base64

def image_to_esc_pos(image_path, max_width=384):
    """
    Convierte una imagen a comandos ESC/POS
    
    Args:
        image_path: Ruta de la imagen
        max_width: Ancho máximo en píxeles (384 para impresoras de 80mm)
    
    Returns:
        String con comandos ESC/POS
    """
    # Cargar imagen
    img = Image.open(image_path)
    
    # Convertir a escala de grises
    img = img.convert('L')
    
    # Redimensionar manteniendo proporción
    ratio = img.height / img.width
    width = min(img.width, max_width)
    height = int(width * ratio)
    img = img.resize((width, height), Image.Resampling.LANCZOS)
    
    # Binarizar (umbral 128)
    img = img.point(lambda x: 0 if x < 128 else 255, '1')
    
    # Obtener píxeles
    pixels = list(img.getdata())
    width, height = img.size
    
    # Convertir a comandos ESC/POS
    commands = []
    commands.append('\x1D\x76\x30\x00')  # GS v 0 (modo raster)
    commands.append(chr((width // 8) & 0xFF))
    commands.append(chr(((width // 8) >> 8) & 0xFF))
    commands.append(chr(height & 0xFF))
    commands.append(chr((height >> 8) & 0xFF))
    
    # Convertir cada fila a bytes
    for y in range(height):
        row = pixels[y * width:(y + 1) * width]
        byte = 0
        bit_count = 0
        
        for x in range(width):
            if row[x] == 0:  # Negro
                byte |= (1 << (7 - bit_count))
            bit_count += 1
            
            if bit_count == 8 or x == width - 1:
                commands.append(chr(byte))
                byte = 0
                bit_count = 0
    
    return ''.join(commands)

# Uso
logo_commands = image_to_esc_pos('logo.png', 384)
ticket = ESC_POS_INIT + ESC_POS_ALIGN_CENTER + logo_commands + '\n' + ...
```

### Opción 2: Usar Imagen Base64 Directamente

Si prefieres enviar la imagen como Base64 y convertirla en el servidor:

```javascript
// Enviar imagen como Base64
const imageBase64 = 'data:image/png;base64,iVBORw0KGgoAAAANS...';

// El servidor puede convertirla automáticamente
// (requiere implementación adicional)
```

---

## Estructura de Tickets

### Plantilla de Ticket Básico

```javascript
function createTicketTemplate(data) {
  const {
    logo,           // Comandos ESC/POS del logo (opcional)
    header,         // Encabezado del ticket
    items,          // Array de items [{name, qty, price}]
    subtotal,       // Subtotal
    tax,            // Impuesto
    total,          // Total
    footer          // Pie de página
  } = data;
  
  const ticket = [
    ESC_POS.INIT,
    
    // Logo (si existe)
    ...(logo ? [
      ESC_POS.ALIGN_CENTER,
      logo,
      ESC_POS.LINE_FEED
    ] : []),
    
    // Encabezado
    ESC_POS.ALIGN_CENTER,
    ESC_POS.BOLD_ON,
    ESC_POS.FONT_DOUBLE,
    header + '\n',
    ESC_POS.BOLD_OFF,
    ESC_POS.FONT_NORMAL,
    ESC_POS.LINE_FEED,
    
    // Información de fecha/hora
    ESC_POS.ALIGN_LEFT,
    `Fecha: ${new Date().toLocaleDateString()}\n`,
    `Hora: ${new Date().toLocaleTimeString()}\n`,
    ESC_POS.SEPARATOR,
    
    // Items
    ...items.map(item => 
      `${item.name.padEnd(20)} ${item.qty}x $${item.price.toFixed(2)}\n`
    ),
    ESC_POS.SEPARATOR,
    
    // Totales
    ESC_POS.ALIGN_RIGHT,
    `Subtotal: $${subtotal.toFixed(2)}\n`,
    ...(tax > 0 ? [`Impuesto: $${tax.toFixed(2)}\n`] : []),
    ESC_POS.BOLD_ON,
    `TOTAL: $${total.toFixed(2)}\n`,
    ESC_POS.BOLD_OFF,
    ESC_POS.LINE_FEED_2,
    
    // Pie de página
    ESC_POS.ALIGN_CENTER,
    footer + '\n',
    ESC_POS.LINE_FEED_2,
    ESC_POS.CUT
  ].join('');
  
  return ticket;
}
```

### Ejemplo de Uso

```javascript
const ticketData = {
  logo: await imageToEscPos('logo.png'),
  header: 'MI TIENDA',
  items: [
    { name: 'Café', qty: 2, price: 5.00 },
    { name: 'Pan', qty: 1, price: 2.50 }
  ],
  subtotal: 12.50,
  tax: 1.25,
  total: 13.75,
  footer: '¡Gracias por su compra!'
};

const ticket = createTicketTemplate(ticketData);
const base64Ticket = btoa(unescape(encodeURIComponent(ticket)));

// Enviar a imprimir
await fetch('http://127.0.0.1:8765/print', {
  method: 'POST',
  headers: {
    'Authorization': 'Bearer TOKEN',
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    printer_name: 'Impresora de Tickets',
    content_type: 'raw',
    data: base64Ticket
  })
});
```

---

## Ejemplos Completos

### Ejemplo 1: Ticket Simple con Logo

```javascript
async function printTicketWithLogo() {
  // 1. Convertir logo a comandos ESC/POS
  const logoCommands = await imageToEscPos('https://mi-tienda.com/logo.png', 384);
  
  // 2. Crear ticket
  const ticket = [
    ESC_POS.INIT,
    ESC_POS.ALIGN_CENTER,
    logoCommands,
    ESC_POS.LINE_FEED,
    ESC_POS.BOLD_ON,
    ESC_POS.FONT_DOUBLE,
    'MI TIENDA\n',
    ESC_POS.BOLD_OFF,
    ESC_POS.FONT_NORMAL,
    'Calle Principal 123\n',
    'Tel: 555-1234\n',
    ESC_POS.SEPARATOR,
    ESC_POS.ALIGN_LEFT,
    `Fecha: ${new Date().toLocaleString()}\n`,
    `Ticket: #${Math.floor(Math.random() * 10000)}\n`,
    ESC_POS.SEPARATOR,
    'Producto: Café\n',
    'Cantidad: 2\n',
    'Precio: $5.00\n',
    ESC_POS.SEPARATOR,
    ESC_POS.ALIGN_RIGHT,
    ESC_POS.BOLD_ON,
    'Total: $10.00\n',
    ESC_POS.BOLD_OFF,
    ESC_POS.LINE_FEED_2,
    ESC_POS.ALIGN_CENTER,
    '¡Gracias por su compra!\n',
    ESC_POS.LINE_FEED_2,
    ESC_POS.CUT
  ].join('');
  
  // 3. Convertir a Base64
  const base64Ticket = btoa(unescape(encodeURIComponent(ticket)));
  
  // 4. Enviar a imprimir
  const response = await fetch('http://127.0.0.1:8765/print', {
    method: 'POST',
    headers: {
      'Authorization': 'Bearer TU_TOKEN',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      printer_name: 'Impresora de Tickets',
      content_type: 'raw',
      data: base64Ticket
    })
  });
  
  return await response.json();
}
```

### Ejemplo 2: Ticket con Código de Barras

```javascript
// Función para generar código de barras CODE128
function generateBarcode(data) {
  // Nota: Esto es un ejemplo simplificado
  // Para producción, usa una librería como jsbarcode
  const barcodeCommands = [
    '\x1D\x6B\x04',  // GS k 4 (CODE128)
    String.fromCharCode(data.length),
    data,
    '\x00'           // Altura automática
  ].join('');
  
  return barcodeCommands;
}

function createTicketWithBarcode() {
  const ticket = [
    ESC_POS.INIT,
    ESC_POS.ALIGN_CENTER,
    'TICKET DE VENTA\n',
    ESC_POS.LINE_FEED,
    generateBarcode('1234567890'),
    ESC_POS.LINE_FEED,
    '1234567890\n',
    ESC_POS.LINE_FEED_2,
    ESC_POS.CUT
  ].join('');
  
  return ticket;
}
```

### Ejemplo 3: Ticket Completo con Estructura

```javascript
class TicketBuilder {
  constructor() {
    this.commands = [ESC_POS.INIT];
  }
  
  addLogo(imageUrl) {
    return imageToEscPos(imageUrl).then(logo => {
      this.commands.push(ESC_POS.ALIGN_CENTER, logo, ESC_POS.LINE_FEED);
      return this;
    });
  }
  
  addHeader(text) {
    this.commands.push(
      ESC_POS.ALIGN_CENTER,
      ESC_POS.BOLD_ON,
      ESC_POS.FONT_DOUBLE,
      text + '\n',
      ESC_POS.BOLD_OFF,
      ESC_POS.FONT_NORMAL
    );
    return this;
  }
  
  addSeparator() {
    this.commands.push(ESC_POS.SEPARATOR);
    return this;
  }
  
  addLine(text, align = 'left') {
    const alignCmd = {
      'left': ESC_POS.ALIGN_LEFT,
      'center': ESC_POS.ALIGN_CENTER,
      'right': ESC_POS.ALIGN_RIGHT
    }[align];
    
    this.commands.push(alignCmd, text + '\n');
    return this;
  }
  
  addItem(name, qty, price) {
    const line = `${name.padEnd(20)} ${qty}x $${price.toFixed(2)}`;
    this.commands.push(ESC_POS.ALIGN_LEFT, line + '\n');
    return this;
  }
  
  addTotal(amount) {
    this.commands.push(
      ESC_POS.ALIGN_RIGHT,
      ESC_POS.BOLD_ON,
      `TOTAL: $${amount.toFixed(2)}\n`,
      ESC_POS.BOLD_OFF
    );
    return this;
  }
  
  cut() {
    this.commands.push(ESC_POS.LINE_FEED_2, ESC_POS.CUT);
    return this;
  }
  
  build() {
    return this.commands.join('');
  }
}

// Uso
const ticket = new TicketBuilder();
await ticket
  .addLogo('logo.png')
  .addHeader('MI TIENDA')
  .addLine('Calle Principal 123', 'center')
  .addLine('Tel: 555-1234', 'center')
  .addSeparator()
  .addLine(`Fecha: ${new Date().toLocaleString()}`)
  .addSeparator()
  .addItem('Café', 2, 5.00)
  .addItem('Pan', 1, 2.50)
  .addSeparator()
  .addTotal(12.50)
  .cut();

const base64Ticket = btoa(unescape(encodeURIComponent(ticket.build())));
```

---

## Resumen

### ✅ Para Formato y Estructura:
- **Todo se define con comandos ESC/POS en el string**
- Usa comandos de alineación, negrita, tamaño, etc.
- Estructura el ticket como quieras con saltos de línea y separadores

### ✅ Para Logos:
- **Convierte la imagen a comandos ESC/POS** (binario)
- Puedes hacerlo en JavaScript (navegador) o Python (backend)
- La imagen se convierte a escala de grises y se binariza
- Se envía como parte del string de comandos

### ✅ Todo es String:
- **Sí, todo se envía como string en Base64**
- El string contiene comandos ESC/POS (texto + binario)
- La impresora interpreta los comandos directamente

---

## Recursos Adicionales

- [Documentación ESC/POS](https://reference.epson-biz.com/modules/ref_escpos/)
- [Librerías JavaScript para ESC/POS](https://github.com/song940/node-escpos)
- [Librerías Python para ESC/POS](https://github.com/python-escpos/python-escpos)

---

¿Necesitas ayuda implementando alguna funcionalidad específica? ¡Puedo ayudarte!

