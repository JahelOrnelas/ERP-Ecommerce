# 🎫 Preguntas Frecuentes - Impresión de Tickets

## ❓ Preguntas y Respuestas

### 1. ¿Cómo agrego un logo al ticket?

**Respuesta:** Sí, todo sigue siendo string, pero el logo se convierte a comandos ESC/POS (binario).

#### Opción A: Convertir imagen en JavaScript (navegador)

```javascript
// 1. Cargar imagen y convertir a comandos ESC/POS
const logoCommands = await imageToEscPos('https://mi-tienda.com/logo.png', 384);

// 2. Incluir en el ticket
const ticket = [
  ESC_POS.INIT,
  ESC_POS.ALIGN_CENTER,
  logoCommands,  // ← Logo convertido a comandos
  ESC_POS.LINE_FEED,
  'MI TIENDA\n',
  // ... resto del ticket
].join('');
```

#### Opción B: Usar imagen Base64

```javascript
// Si ya tienes la imagen en Base64
const imageBase64 = 'data:image/png;base64,iVBORw0KGgo...';

// Convertir a comandos ESC/POS
const logoCommands = await imageToEscPos(imageBase64, 384);
```

**Nota:** La función `imageToEscPos()` convierte la imagen a escala de grises, la binariza (blanco/negro) y la convierte a comandos ESC/POS que se incluyen en el string del ticket.

---

### 2. ¿Cómo defino el formato y estructura del ticket?

**Respuesta:** Sí, todo se define con comandos ESC/POS en el string del ticket.

#### Formato de Texto

```javascript
const ticket = [
  ESC_POS.INIT,                    // Inicializar impresora
  ESC_POS.ALIGN_CENTER,            // Centrar texto
  ESC_POS.BOLD_ON,                 // Activar negrita
  ESC_POS.FONT_DOUBLE,              // Tamaño doble
  'TÍTULO DEL TICKET\n',
  ESC_POS.BOLD_OFF,                // Desactivar negrita
  ESC_POS.FONT_NORMAL,              // Tamaño normal
  ESC_POS.ALIGN_LEFT,               // Alinear izquierda
  'Texto normal\n',
  ESC_POS.SEPARATOR,                // Línea separadora
  // ... más contenido
].join('');
```

#### Estructura del Ticket

```javascript
function createTicket() {
  return [
    // 1. Logo (opcional)
    ESC_POS.ALIGN_CENTER,
    logoCommands,
    ESC_POS.LINE_FEED,
    
    // 2. Encabezado
    ESC_POS.BOLD_ON,
    ESC_POS.FONT_DOUBLE,
    'MI TIENDA\n',
    ESC_POS.BOLD_OFF,
    ESC_POS.FONT_NORMAL,
    
    // 3. Información
    ESC_POS.ALIGN_LEFT,
    `Fecha: ${new Date().toLocaleString()}\n`,
    `Ticket: #12345\n`,
    
    // 4. Separador
    ESC_POS.SEPARATOR,
    
    // 5. Items
    'Producto: Café\n',
    'Cantidad: 2\n',
    'Precio: $5.00\n',
    
    // 6. Separador
    ESC_POS.SEPARATOR,
    
    // 7. Total
    ESC_POS.ALIGN_RIGHT,
    ESC_POS.BOLD_ON,
    'Total: $10.00\n',
    ESC_POS.BOLD_OFF,
    
    // 8. Pie de página
    ESC_POS.ALIGN_CENTER,
    '¡Gracias por su compra!\n',
    
    // 9. Cortar papel
    ESC_POS.CUT
  ].join('');
}
```

---

### 3. ¿Todo sigue siendo string?

**Respuesta:** Sí, **todo es string**, pero contiene comandos binarios (ESC/POS).

#### ¿Cómo funciona?

1. **Texto normal:** Se envía como string normal
   ```javascript
   'MI TIENDA\n'  // String normal
   ```

2. **Comandos de formato:** Se envían como caracteres especiales (escape sequences)
   ```javascript
   '\x1B\x45\x01'  // Comando ESC/POS para negrita ON
   ```

3. **Logos/imágenes:** Se convierten a comandos ESC/POS binarios
   ```javascript
   '\x1D\x76\x30\x00...'  // Comandos binarios para imagen
   ```

4. **Todo junto:** Se combina todo en un solo string
   ```javascript
   const ticket = logoCommands + '\n' + 'MI TIENDA\n' + formatCommands + 'Texto\n';
   ```

5. **Se envía en Base64:**
   ```javascript
   const base64Ticket = btoa(unescape(encodeURIComponent(ticket)));
   ```

---

### 4. ¿Cómo uso una impresora de tickets con formato personalizado?

**Respuesta:** Usa el tipo `"raw"` y envía comandos ESC/POS personalizados.

#### Ejemplo Completo

```javascript
// 1. Crear ticket con formato personalizado
function createCustomTicket() {
  return [
    ESC_POS.INIT,                    // Inicializar
    ESC_POS.ALIGN_CENTER,            // Centrar
    ESC_POS.BOLD_ON,                 // Negrita
    ESC_POS.FONT_DOUBLE,              // Tamaño doble
    'TICKET DE VENTA\n',
    ESC_POS.BOLD_OFF,
    ESC_POS.FONT_NORMAL,
    ESC_POS.LINE_FEED,
    
    // Información
    ESC_POS.ALIGN_LEFT,
    `Fecha: ${new Date().toLocaleString()}\n`,
    `Ticket: #${Math.floor(Math.random() * 10000)}\n`,
    ESC_POS.SEPARATOR,
    
    // Items con formato
    'Producto'.padEnd(20) + 'Cant'.padStart(5) + 'Precio'.padStart(10) + '\n',
    ESC_POS.SEPARATOR,
    'Café'.padEnd(20) + '2'.padStart(5) + '$5.00'.padStart(10) + '\n',
    'Pan'.padEnd(20) + '1'.padStart(5) + '$2.50'.padStart(10) + '\n',
    ESC_POS.SEPARATOR,
    
    // Total
    ESC_POS.ALIGN_RIGHT,
    ESC_POS.BOLD_ON,
    'TOTAL: $7.50\n',
    ESC_POS.BOLD_OFF,
    ESC_POS.LINE_FEED,
    ESC_POS.LINE_FEED,
    ESC_POS.CUT
  ].join('');
}

// 2. Convertir a Base64
const ticket = createCustomTicket();
const base64Ticket = btoa(unescape(encodeURIComponent(ticket)));

// 3. Enviar a imprimir
fetch('http://127.0.0.1:8765/print', {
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
```

---

## 📝 Resumen

| Pregunta | Respuesta |
|----------|-----------|
| **¿Cómo agrego un logo?** | Convierte la imagen a comandos ESC/POS y la incluyes en el string del ticket |
| **¿Cómo defino el formato?** | Usa comandos ESC/POS (alineación, negrita, tamaño, etc.) en el string |
| **¿Todo es string?** | Sí, todo es string, pero contiene comandos binarios (ESC/POS) |
| **¿Cómo personalizo el ticket?** | Usa el tipo `"raw"` y envía comandos ESC/POS personalizados |

---

## 🔧 Comandos ESC/POS Más Usados

```javascript
const ESC_POS = {
  // Inicialización
  INIT: '\x1B\x40',                    // Inicializar impresora
  
  // Alineación
  ALIGN_LEFT: '\x1B\x61\x00',          // Izquierda
  ALIGN_CENTER: '\x1B\x61\x01',        // Centro
  ALIGN_RIGHT: '\x1B\x61\x02',         // Derecha
  
  // Estilos
  BOLD_ON: '\x1B\x45\x01',             // Negrita ON
  BOLD_OFF: '\x1B\x45\x00',            // Negrita OFF
  UNDERLINE_ON: '\x1B\x2D\x01',        // Subrayado ON
  UNDERLINE_OFF: '\x1B\x2D\x00',       // Subrayado OFF
  
  // Tamaño
  FONT_NORMAL: '\x1D\x21\x00',         // Normal
  FONT_DOUBLE: '\x1D\x21\x30',         // Doble altura y ancho
  
  // Utilidades
  LINE_FEED: '\n',                      // Nueva línea
  SEPARATOR: '--------------------------------\n',  // Separador
  CUT: '\x1D\x56\x00'                   // Cortar papel
};
```

---

## 📚 Recursos

- **Guía completa:** Ver `TICKET_PRINTING_GUIDE.md`
- **Ejemplos prácticos:** Ver `examples/ticket_examples.js`
- **Documentación ESC/POS:** https://reference.epson-biz.com/modules/ref_escpos/

---

¿Tienes más preguntas? ¡Pregúntame!

