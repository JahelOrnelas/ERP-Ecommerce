export interface FAQItem {
  id: string;
  question: string;
  answer: string;
  module: string;
  tags?: string[];
}

export interface FAQModule {
  id: string;
  name: string;
  icon?: string;
  questions: FAQItem[];
}

export const FAQ_MODULES: FAQModule[] = [
  {
    id: 'pos-ventas',
    name: 'POS y Ventas',
    questions: [
      {
        id: 'pos-1',
        question: '¿Cómo abro una sesión de caja?',
        answer: 'Para abrir una sesión de caja:\n\n1. Ve a la pantalla del POS\n2. Si no tienes una sesión abierta, verás un botón para "Abrir Caja"\n3. Ingresa el monto inicial de efectivo con el que abres la caja\n4. Opcionalmente, puedes registrar las denominaciones (billetes y monedas)\n5. Haz clic en "Abrir Sesión"\n\nUna vez abierta la sesión, podrás realizar ventas y registrar movimientos de efectivo.',
        module: 'pos-ventas',
        tags: ['caja', 'sesión', 'apertura', 'efectivo']
      },
      {
        id: 'pos-2',
        question: '¿Qué hago si no puedo finalizar una venta?',
        answer: 'Si no puedes finalizar una venta, verifica lo siguiente:\n\n1. **Productos en el ticket**: Asegúrate de que el ticket tenga al menos un producto\n2. **Método de pago**: Debe haber al menos un método de pago registrado\n3. **Caja abierta**: Si la venta es con efectivo, verifica que tengas una sesión de caja abierta\n4. **Permisos**: Confirma que tu usuario tenga permisos para crear ventas\n5. **Límites del plan**: Verifica que no hayas alcanzado el límite de ventas mensuales de tu plan\n\nSi el problema persiste, intenta recargar la página o crear un ticket de soporte.',
        module: 'pos-ventas',
        tags: ['venta', 'finalizar', 'error', 'problema']
      },
      {
        id: 'pos-3',
        question: '¿Cómo funcionan los tickets pendientes?',
        answer: 'Los tickets pendientes te permiten guardar una venta sin finalizarla para continuarla más tarde:\n\n1. **Guardar pendiente**: Mientras estás armando una venta, puedes hacer clic en "Guardar Pendiente" para guardar el ticket actual\n2. **Ver pendientes**: Los tickets pendientes aparecen en la barra superior del POS\n3. **Reanudar**: Haz clic en un ticket pendiente para continuar editándolo\n4. **Eliminar**: Puedes eliminar tickets pendientes que ya no necesites\n\nLos tickets pendientes se guardan localmente y también en el servidor, por lo que estarán disponibles incluso si cierras el navegador.',
        module: 'pos-ventas',
        tags: ['tickets', 'pendientes', 'guardar', 'continuar']
      },
      {
        id: 'pos-4',
        question: '¿Cómo aplico descuentos a una venta?',
        answer: 'Para aplicar descuentos a una venta:\n\n1. **Descuento por producto**: En la tabla de productos del ticket, puedes editar el precio unitario directamente o usar el campo de descuento si está disponible\n2. **Descuento total**: En el panel de checkout, busca la opción "Descuento" o "Aplicar Descuento"\n3. **Descuento porcentual**: Ingresa el porcentaje de descuento (ej: 10 para 10%)\n4. **Descuento fijo**: Ingresa el monto fijo a descontar\n\nEl sistema calculará automáticamente el nuevo total con el descuento aplicado.',
        module: 'pos-ventas',
        tags: ['descuento', 'precio', 'promoción']
      },
      {
        id: 'pos-5',
        question: '¿Cómo manejo pagos con múltiples métodos?',
        answer: 'Puedes registrar múltiples métodos de pago en una sola venta:\n\n1. **Agregar primer pago**: Selecciona el método (Efectivo, Tarjeta, Transferencia, etc.) e ingresa el monto\n2. **Agregar más pagos**: Haz clic en "Agregar Pago" o el botón "+" para agregar otro método\n3. **Distribuir el total**: El sistema te mostrará cuánto falta por pagar\n4. **Finalizar**: Cuando la suma de los pagos sea igual o mayor al total, podrás finalizar la venta\n\nEjemplo: Si el total es $1000, puedes pagar $600 en efectivo y $400 con tarjeta.',
        module: 'pos-ventas',
        tags: ['pago', 'métodos', 'efectivo', 'tarjeta', 'múltiples']
      },
      {
        id: 'pos-6',
        question: '¿Cómo busco productos en el POS?',
        answer: 'Para buscar productos en el POS:\n\n1. **Búsqueda por texto**: Escribe el nombre, SKU o código de barras del producto en el campo de búsqueda\n2. **Búsqueda por categoría**: Navega por las categorías en el catálogo de productos\n3. **Atajos de teclado**: Presiona "Ctrl+F" o simplemente empieza a escribir para enfocar el campo de búsqueda\n4. **Agregar al ticket**: Haz clic en el producto o presiona Enter para agregarlo al ticket actual\n\nLa búsqueda es en tiempo real y filtra los productos mientras escribes.',
        module: 'pos-ventas',
        tags: ['búsqueda', 'productos', 'catálogo', 'SKU']
      }
    ]
  },
  {
    id: 'facturacion',
    name: 'Facturación y Timbres',
    questions: [
      {
        id: 'fact-1',
        question: '¿Cómo configuro mi facturación electrónica?',
        answer: 'Para configurar la facturación electrónica:\n\n1. Ve a **Configuración > Facturación**\n2. Si es tu primera vez, se abrirá un asistente de configuración\n3. **Paso 1 - Datos del emisor**: Ingresa tu RFC, razón social, régimen fiscal y domicilio fiscal (código postal)\n4. **Paso 2 - Certificados**: Sube tu certificado (.cer) y llave privada (.key) del SAT\n5. **Paso 3 - Validación**: El sistema validará tus certificados\n6. **Paso 4 - Configuración PAC**: Selecciona tu proveedor PAC y configura las credenciales si es necesario\n\nUna vez configurado, podrás timbrar facturas desde el POS o desde el módulo de facturación.',
        module: 'facturacion',
        tags: ['configuración', 'CFDI', 'certificados', 'SAT', 'emisor']
      },
      {
        id: 'fact-2',
        question: '¿Qué son los timbres y cómo los compro?',
        answer: 'Los timbres son créditos necesarios para timbrar facturas electrónicas ante el SAT:\n\n1. **Timbres del plan**: Tu plan incluye un número limitado de timbres mensuales\n2. **Comprar timbres adicionales**: Ve a **Configuración > Mi Suscripción** y busca la sección de "Timbres"\n3. **Paquetes disponibles**: Verás diferentes paquetes de timbres con precios\n4. **Proceso de compra**: Selecciona un paquete, elige tu método de pago y completa la compra\n5. **Uso automático**: Los timbres comprados se usarán automáticamente cuando se agoten los del plan\n\nLos timbres comprados no expiran y se pueden usar en cualquier momento.',
        module: 'facturacion',
        tags: ['timbres', 'comprar', 'paquetes', 'créditos', 'SAT']
      },
      {
        id: 'fact-3',
        question: '¿Por qué no puedo timbrar una factura?',
        answer: 'Hay varias razones por las que no puedes timbrar una factura:\n\n1. **Sin timbres disponibles**: Verifica tu balance de timbres en **Configuración > Mi Suscripción**\n2. **Certificados vencidos**: Revisa que tus certificados del SAT no hayan expirado\n3. **Configuración incompleta**: Asegúrate de haber completado la configuración de facturación\n4. **Datos faltantes**: Verifica que la factura tenga todos los datos requeridos (RFC receptor, productos, etc.)\n5. **Error del PAC**: El proveedor PAC puede estar temporalmente no disponible\n\nSi el problema persiste, revisa los logs de error o crea un ticket de soporte con los detalles.',
        module: 'facturacion',
        tags: ['timbrar', 'error', 'problema', 'certificados', 'timbres']
      },
      {
        id: 'fact-4',
        question: '¿Cómo actualizo mis certificados SAT?',
        answer: 'Para actualizar tus certificados del SAT:\n\n1. Ve a **Configuración > Facturación**\n2. Selecciona el emisor que quieres actualizar\n3. Haz clic en "Editar" o "Actualizar Certificados"\n4. **Sube el nuevo certificado**: Selecciona tu archivo .cer actualizado\n5. **Sube la nueva llave**: Selecciona tu archivo .key actualizado\n6. **Ingresa la contraseña**: Si tu llave tiene contraseña, ingrésala\n7. **Valida**: El sistema validará los nuevos certificados\n\nEs importante actualizar los certificados antes de que expiren para evitar interrupciones en la facturación.',
        module: 'facturacion',
        tags: ['certificados', 'actualizar', 'renovar', 'SAT', '.cer', '.key']
      },
      {
        id: 'fact-5',
        question: '¿Qué hago si se agotaron mis timbres?',
        answer: 'Si se agotaron tus timbres:\n\n1. **Comprar más timbres**: Ve a **Configuración > Mi Suscripción** y compra un paquete de timbres adicionales\n2. **Esperar al siguiente mes**: Si tienes un plan con timbres mensuales, se renovarán automáticamente al inicio del siguiente mes\n3. **Upgrade de plan**: Considera cambiar a un plan con más timbres incluidos si necesitas más regularmente\n\nMientras tanto, puedes seguir realizando ventas normalmente, pero no podrás timbrar facturas hasta que tengas timbres disponibles.',
        module: 'facturacion',
        tags: ['timbres', 'agotados', 'comprar', 'balance']
      },
      {
        id: 'fact-6',
        question: '¿Cómo cancelo una factura?',
        answer: 'Para cancelar una factura:\n\n1. Ve al módulo de **Facturación** o **Ventas**\n2. Busca la factura que quieres cancelar\n3. Haz clic en "Cancelar" o el ícono de cancelación\n4. **Motivo de cancelación**: Selecciona el motivo según el SAT (01-99)\n5. **Confirmar**: Confirma la cancelación\n\n**Importante**: Solo puedes cancelar facturas que fueron timbradas en los últimos 72 horas. Después de ese tiempo, necesitarás hacer una nota de crédito.',
        module: 'facturacion',
        tags: ['cancelar', 'factura', 'nota de crédito', 'SAT']
      }
    ]
  },
  {
    id: 'catalogo-linea',
    name: 'Catálogo en Línea',
    questions: [
      {
        id: 'cat-1',
        question: '¿Cómo activo mi catálogo en línea?',
        answer: 'Para activar tu catálogo en línea:\n\n1. Ve a **Configuración > Catálogo en Línea**\n2. Si es tu primera vez, se abrirá un asistente de configuración\n3. **Paso 1 - Subdominio**: Elige un subdominio único para tu catálogo (ej: mitienda)\n4. **Paso 2 - Identidad visual**: Sube tu logo y selecciona los colores de tu marca\n5. **Paso 3 - Información**: Completa los datos de contacto (teléfono, email, dirección)\n6. **Paso 4 - Contenido**: Selecciona productos y categorías destacadas\n7. **Activar**: Una vez completado, activa el catálogo con el toggle\n\nTu catálogo estará disponible en: https://[tusubdominio].tudominio.com',
        module: 'catalogo-linea',
        tags: ['activar', 'subdominio', 'configuración', 'wizard']
      },
      {
        id: 'cat-2',
        question: '¿Cómo cambio mi subdominio?',
        answer: 'Para cambiar tu subdominio:\n\n1. Ve a **Configuración > Catálogo en Línea**\n2. Busca la sección de "Información Básica"\n3. Haz clic en "Editar" junto al subdominio actual\n4. Ingresa el nuevo subdominio deseado\n5. El sistema verificará si está disponible\n6. Si está disponible, confirma el cambio\n\n**Nota**: El cambio de subdominio puede tomar unos minutos en propagarse. El subdominio anterior dejará de funcionar.',
        module: 'catalogo-linea',
        tags: ['subdominio', 'cambiar', 'URL', 'dirección']
      },
      {
        id: 'cat-3',
        question: '¿Cómo personalizo los colores de mi catálogo?',
        answer: 'Para personalizar los colores:\n\n1. Ve a **Configuración > Catálogo en Línea**\n2. Busca la sección "Identidad Visual" o "Colores"\n3. **Color primario**: Selecciona el color principal de tu marca\n4. **Color secundario**: Selecciona un color complementario\n5. **Preview**: Verás una vista previa de cómo se verán los colores\n6. **Guardar**: Los cambios se aplicarán automáticamente\n\nTambién puedes usar presets de colores predefinidos si prefieres.',
        module: 'catalogo-linea',
        tags: ['colores', 'personalizar', 'branding', 'diseño']
      },
      {
        id: 'cat-4',
        question: '¿Por qué no aparecen mis productos en el catálogo?',
        answer: 'Si tus productos no aparecen en el catálogo, verifica:\n\n1. **Incluir en línea**: Cada producto tiene una opción "Incluir en catálogo en línea". Asegúrate de que esté activada\n2. **Producto activo**: El producto debe estar activo (no desactivado)\n3. **Stock disponible**: Algunos productos pueden estar configurados para no mostrarse si no hay stock\n4. **Categoría visible**: Verifica que el producto esté asignado a una categoría\n5. **Sincronización**: Los cambios pueden tardar unos minutos en reflejarse\n\nPara incluir un producto: Edita el producto y activa la opción "Incluir en catálogo en línea".',
        module: 'catalogo-linea',
        tags: ['productos', 'no aparecen', 'visible', 'incluir']
      },
      {
        id: 'cat-5',
        question: '¿Cómo agrego un banner a mi catálogo?',
        answer: 'Para agregar un banner:\n\n1. Ve a **Configuración > Catálogo en Línea**\n2. Busca la sección "Banners" o "Imágenes destacadas"\n3. Haz clic en "Agregar Banner" o "Subir Imagen"\n4. Selecciona la imagen desde tu computadora\n5. **Recomendaciones**:\n   - Tamaño recomendado: 1920x600 píxeles\n   - Formato: JPG o PNG\n   - Peso máximo: 2MB\n6. **Orden**: Puedes arrastrar las imágenes para cambiar el orden\n7. **Guardar**: Los cambios se aplicarán automáticamente\n\nLos banners aparecerán en la parte superior de tu catálogo.',
        module: 'catalogo-linea',
        tags: ['banner', 'imagen', 'destacado', 'carousel']
      }
    ]
  },
  {
    id: 'permisos',
    name: 'Permisos y Roles',
    questions: [
      {
        id: 'perm-1',
        question: '¿Cómo creo un nuevo rol?',
        answer: 'Para crear un nuevo rol:\n\n1. Ve a **Configuración > Roles**\n2. Haz clic en "Crear Rol" o el botón "+"\n3. **Nombre del rol**: Ingresa un nombre descriptivo (ej: "Vendedor", "Cajero")\n4. **Permisos**: Selecciona los permisos que este rol tendrá:\n   - Puedes seleccionar permisos por módulo (Productos, Ventas, etc.)\n   - O permisos específicos (Ver, Crear, Editar, Eliminar)\n5. **Guardar**: El rol quedará disponible para asignar a usuarios\n\nLos roles te permiten controlar qué puede hacer cada usuario en el sistema.',
        module: 'permisos',
        tags: ['rol', 'crear', 'permisos', 'acceso']
      },
      {
        id: 'perm-2',
        question: '¿Qué permisos necesito para ver ventas?',
        answer: 'Para ver ventas necesitas el permiso **SALES_VIEW**:\n\n1. Si eres OWNER del tenant, tienes todos los permisos automáticamente\n2. Si eres otro usuario, tu rol debe incluir el permiso "Ver Ventas" o "SALES_VIEW"\n3. **Verificar permisos**: Ve a **Configuración > Roles** y revisa qué permisos tiene tu rol\n4. **Solicitar acceso**: Si no tienes el permiso, contacta al administrador de tu tenant\n\nAdemás de ver, puedes necesitar permisos adicionales para:\n- **SALES_CREATE**: Crear nuevas ventas\n- **SALES_EDIT**: Editar ventas existentes\n- **SALES_DELETE**: Eliminar ventas',
        module: 'permisos',
        tags: ['permisos', 'ventas', 'ver', 'acceso']
      },
      {
        id: 'perm-3',
        question: '¿Cómo asigno permisos a un usuario?',
        answer: 'Para asignar permisos a un usuario:\n\n1. **Método 1 - Por rol**:\n   - Ve a **Configuración > Usuarios**\n   - Edita el usuario\n   - Asigna uno o más roles\n   - Los permisos del rol se aplicarán automáticamente\n\n2. **Método 2 - Editar rol**:\n   - Ve a **Configuración > Roles**\n   - Edita el rol que quieres modificar\n   - Agrega o quita permisos\n   - Todos los usuarios con ese rol tendrán los nuevos permisos\n\n**Nota**: Un usuario puede tener múltiples roles, y sus permisos se combinarán.',
        module: 'permisos',
        tags: ['asignar', 'permisos', 'usuario', 'rol']
      },
      {
        id: 'perm-4',
        question: '¿Por qué no puedo acceder a ciertas pantallas?',
        answer: 'Si no puedes acceder a una pantalla, es porque tu usuario no tiene los permisos necesarios:\n\n1. **Verifica tu rol**: Ve a tu perfil o contacta al administrador para saber qué rol tienes\n2. **Permisos requeridos**: Cada pantalla requiere permisos específicos:\n   - **Configuración**: SETTINGS_VIEW o permisos específicos del módulo\n   - **Productos**: PRODUCTS_VIEW\n   - **Ventas**: SALES_VIEW\n   - **Facturación**: BILLING_MANAGE_CONFIG\n3. **Solicitar acceso**: Contacta al administrador de tu tenant para que te asigne el rol o permiso necesario\n4. **OWNER**: Si eres OWNER, deberías tener acceso a todo automáticamente',
        module: 'permisos',
        tags: ['acceso', 'denegado', 'permisos', 'pantalla']
      }
    ]
  },
  {
    id: 'cajas',
    name: 'Cajas Registradoras',
    questions: [
      {
        id: 'caja-1',
        question: '¿Cómo cierro una sesión de caja?',
        answer: 'Para cerrar una sesión de caja:\n\n1. Ve a la pantalla del POS o al módulo de Cajas\n2. Si tienes una sesión abierta, verás un botón "Cerrar Caja" o "Cerrar Sesión"\n3. **Monto de cierre**: Ingresa el monto de efectivo que hay en la caja al momento del cierre\n4. **Denominaciones**: Opcionalmente, registra las denominaciones (billetes y monedas)\n5. **Observaciones**: Puedes agregar notas sobre el cierre\n6. **Confirmar**: El sistema calculará la diferencia entre lo esperado y lo real\n7. **Revisar diferencia**: Si hay diferencia, revísala antes de confirmar\n\nUna vez cerrada, no podrás realizar más ventas hasta abrir una nueva sesión.',
        module: 'cajas',
        tags: ['cerrar', 'sesión', 'caja', 'cierre']
      },
      {
        id: 'caja-2',
        question: '¿Qué son los movimientos de caja?',
        answer: 'Los movimientos de caja son registros de entradas y salidas de efectivo:\n\n**Tipos de movimientos:**\n- **Apertura**: El monto inicial con el que se abrió la caja\n- **Venta en efectivo**: Ingresos por ventas pagadas en efectivo\n- **Retiro**: Salidas de efectivo (ej: para pagar proveedores)\n- **Gasto**: Gastos operativos pagados desde la caja\n- **Ingreso**: Ingresos adicionales (ej: reembolsos, préstamos)\n\n**Ver movimientos:**\n1. Abre la sesión de caja actual\n2. Verás un listado de todos los movimientos\n3. Puedes agregar movimientos manualmente si es necesario\n\nLos movimientos ayudan a mantener un control preciso del efectivo.',
        module: 'cajas',
        tags: ['movimientos', 'efectivo', 'retiro', 'gasto', 'ingreso']
      },
      {
        id: 'caja-3',
        question: '¿Cómo registro un retiro de efectivo?',
        answer: 'Para registrar un retiro de efectivo:\n\n1. **Desde el POS**:\n   - Con la caja abierta, busca la opción "Movimientos" o "Retiro"\n   - Selecciona el tipo "Retiro"\n   - Ingresa el monto a retirar\n   - Agrega un concepto o nota (opcional)\n   - Confirma el retiro\n\n2. **Desde el módulo de Cajas**:\n   - Ve a **Configuración > Cajas**\n   - Selecciona la caja con sesión abierta\n   - Haz clic en "Agregar Movimiento"\n   - Selecciona tipo "Retiro" y completa los datos\n\nEl retiro se registrará y se descontará del efectivo disponible en la caja.',
        module: 'cajas',
        tags: ['retiro', 'efectivo', 'movimiento', 'salida']
      },
      {
        id: 'caja-4',
        question: '¿Qué hago si hay diferencia en el cierre?',
        answer: 'Si hay diferencia en el cierre de caja:\n\n1. **Revisar el monto**: Verifica que ingresaste correctamente el monto de cierre\n2. **Revisar movimientos**: Revisa todos los movimientos registrados durante la sesión\n3. **Revisar ventas**: Verifica que todas las ventas en efectivo estén registradas\n4. **Diferencias comunes**:\n   - **Sobrante**: Hay más efectivo de lo esperado (puede ser por errores en cambio)\n   - **Faltante**: Hay menos efectivo (puede indicar un problema)\n5. **Registrar observaciones**: En el cierre, agrega observaciones explicando la diferencia\n6. **Investigar**: Si la diferencia es significativa, investiga las causas\n\nLas diferencias se registran en el historial de cierres para auditoría.',
        module: 'cajas',
        tags: ['diferencia', 'cierre', 'sobrante', 'faltante', 'auditoría']
      },
      {
        id: 'caja-5',
        question: '¿Puedo tener múltiples sesiones abiertas?',
        answer: 'No, cada usuario solo puede tener una sesión de caja abierta a la vez:\n\n1. **Una sesión por usuario**: Si intentas abrir otra caja, el sistema te mostrará tu sesión actual\n2. **Múltiples usuarios**: Diferentes usuarios pueden tener sesiones abiertas en la misma caja simultáneamente\n3. **Cerrar antes de abrir otra**: Si quieres cambiar de caja, primero debes cerrar tu sesión actual\n4. **Ver sesiones activas**: En el módulo de Cajas puedes ver todas las sesiones abiertas\n\nEsto ayuda a mantener un control preciso de quién está usando cada caja.',
        module: 'cajas',
        tags: ['sesiones', 'múltiples', 'usuario', 'caja']
      }
    ]
  },
  {
    id: 'productos',
    name: 'Productos y Catálogo',
    questions: [
      {
        id: 'prod-1',
        question: '¿Cómo importo productos desde Excel?',
        answer: 'Para importar productos desde Excel:\n\n1. Ve a **Catálogo > Productos**\n2. Haz clic en "Importar" o el botón de importación\n3. **Paso 1 - Cargar archivo**:\n   - Descarga la plantilla de ejemplo si es tu primera vez\n   - Completa la plantilla con tus productos\n   - Sube el archivo Excel (.xlsx o .xls)\n4. **Paso 2 - Mapeo**:\n   - El sistema detectará las columnas automáticamente\n   - Verifica que las columnas estén mapeadas correctamente\n   - Ajusta el mapeo si es necesario\n5. **Paso 3 - Preview**:\n   - Revisa los primeros registros que se importarán\n   - Corrige errores si los hay\n6. **Importar**: Confirma la importación\n\n**Columnas comunes**: SKU, Nombre, Precio, Categoría, Stock, etc.',
        module: 'productos',
        tags: ['importar', 'Excel', 'masivo', 'carga']
      },
      {
        id: 'prod-2',
        question: '¿Cómo manejo el stock por sucursal?',
        answer: 'El sistema permite manejar stock independiente por sucursal:\n\n1. **Ver stock por sucursal**:\n   - Al editar un producto, verás una sección de "Stock por Sucursal"\n   - Cada sucursal muestra su stock actual\n2. **Ajustar stock**:\n   - Haz clic en "Ajustar" junto a la sucursal\n   - Ingresa el nuevo stock o la diferencia\n   - Agrega una nota si es necesario\n3. **Stock mínimo**:\n   - Puedes configurar un stock mínimo por sucursal\n   - El sistema te alertará cuando el stock esté bajo\n4. **Transferencias**:\n   - Puedes registrar transferencias de stock entre sucursales\n   - Esto ajustará automáticamente el stock en ambas sucursales\n\nEl stock se actualiza automáticamente con cada venta o compra.',
        module: 'productos',
        tags: ['stock', 'sucursal', 'inventario', 'ajustar']
      },
      {
        id: 'prod-3',
        question: '¿Cómo creo variantes de productos?',
        answer: 'Para crear variantes de productos (tallas, colores, etc.):\n\n1. **Configurar características**:\n   - Ve a **Catálogo > Características**\n   - Crea las características que necesitas (Tallas, Colores, etc.)\n   - Agrega los valores (S, M, L, XL para tallas, por ejemplo)\n2. **Crear producto base**:\n   - Crea el producto principal con SKU base\n3. **Agregar variantes**:\n   - En la edición del producto, busca "Variantes" o "Características"\n   - Selecciona las características (ej: Talla y Color)\n   - El sistema generará todas las combinaciones posibles\n4. **Configurar cada variante**:\n   - Puedes tener diferentes precios, SKUs o stock por variante\n   - Edita cada variante individualmente si es necesario\n\nLas variantes aparecerán como opciones al seleccionar el producto en el POS.',
        module: 'productos',
        tags: ['variantes', 'tallas', 'colores', 'características']
      },
      {
        id: 'prod-4',
        question: '¿Cómo configuro características (tallas, colores, etc.)?',
        answer: 'Para configurar características:\n\n1. Ve a **Catálogo > Características**\n2. **Crear nueva característica**:\n   - Haz clic en "Crear" o "+"\n   - Ingresa el nombre (ej: "Talla", "Color", "Modelo")\n3. **Agregar valores**:\n   - Para cada característica, agrega los valores posibles\n   - Ejemplo para Talla: S, M, L, XL, XXL\n   - Ejemplo para Color: Rojo, Azul, Verde, Negro\n4. **Usar en productos**:\n   - Al crear o editar un producto, selecciona las características\n   - El sistema generará las variantes automáticamente\n\n**Características comunes**: Tallas, Colores, Modelos, Años, Marcas, etc.',
        module: 'productos',
        tags: ['características', 'tallas', 'colores', 'valores']
      },
      {
        id: 'prod-5',
        question: '¿Cómo agrego imágenes a mis productos?',
        answer: 'Para agregar imágenes a productos:\n\n1. **Al crear/editar producto**:\n   - En el formulario del producto, busca la sección "Imágenes"\n   - Haz clic en "Agregar Imagen" o arrastra imágenes\n2. **Múltiples imágenes**:\n   - Puedes agregar varias imágenes por producto\n   - La primera imagen será la principal\n   - Arrastra para cambiar el orden\n3. **Requisitos**:\n   - Formatos: JPG, PNG, WebP\n   - Tamaño recomendado: mínimo 800x800 píxeles\n   - Peso máximo: 5MB por imagen\n4. **Eliminar**:\n   - Haz clic en el ícono de eliminar para quitar una imagen\n\nLas imágenes aparecerán en el catálogo en línea y en el POS.',
        module: 'productos',
        tags: ['imágenes', 'fotos', 'subir', 'galería']
      }
    ]
  },
  {
    id: 'configuracion',
    name: 'Configuración General',
    questions: [
      {
        id: 'config-1',
        question: '¿Cómo cambio de sucursal?',
        answer: 'Para cambiar de sucursal:\n\n1. **Selector de sucursal**:\n   - En la barra superior del sistema, verás un selector de sucursal\n   - Haz clic en el selector (muestra la sucursal actual)\n2. **Seleccionar nueva sucursal**:\n   - Se abrirá un menú con todas las sucursales disponibles\n   - Selecciona la sucursal a la que quieres cambiar\n3. **Confirmación**:\n   - El sistema cambiará automáticamente\n   - Verás productos, stock y datos de la nueva sucursal\n\n**Nota**: Solo puedes cambiar a sucursales a las que tengas acceso según tu configuración de usuario.',
        module: 'configuracion',
        tags: ['sucursal', 'cambiar', 'selector', 'ubicación']
      },
      {
        id: 'config-2',
        question: '¿Cómo configuro impresoras?',
        answer: 'Para configurar impresoras:\n\n1. Ve a **Configuración > Impresoras**\n2. **Agregar impresora**:\n   - Haz clic en "Agregar Impresora"\n   - Ingresa un nombre descriptivo\n3. **Tipo de impresora**:\n   - **Impresora local**: Para impresoras conectadas a tu computadora\n   - **Impresora de red**: Para impresoras en la red local\n4. **Configuración**:\n   - Selecciona el tamaño de papel (58mm, 80mm, etc.)\n   - Configura el ancho de línea\n5. **Probar**:\n   - Usa el botón "Probar Impresión" para verificar\n\nLas impresoras configuradas estarán disponibles en el POS para imprimir tickets.',
        module: 'configuracion',
        tags: ['impresoras', 'tickets', 'configurar', 'local']
      },
      {
        id: 'config-3',
        question: '¿Cómo gestiono usuarios?',
        answer: 'Para gestionar usuarios:\n\n1. Ve a **Configuración > Usuarios**\n2. **Crear usuario**:\n   - Haz clic en "Crear Usuario" o "+"\n   - Ingresa email, nombre y teléfono\n   - Asigna roles y sucursales\n   - El sistema enviará un correo de invitación\n3. **Editar usuario**:\n   - Haz clic en el usuario que quieres editar\n   - Modifica datos, roles o sucursales\n4. **Desactivar usuario**:\n   - Cambia el estado a "Suspendido" para desactivar\n5. **Eliminar usuario**:\n   - Solo puedes eliminar usuarios que no tengan ventas registradas\n\n**Permisos requeridos**: Necesitas el permiso USERS_VIEW y USERS_CREATE/EDIT.',
        module: 'configuracion',
        tags: ['usuarios', 'crear', 'editar', 'gestionar', 'roles']
      },
      {
        id: 'config-4',
        question: '¿Cómo cambio mi plan de suscripción?',
        answer: 'Para cambiar tu plan:\n\n1. Ve a **Configuración > Mi Suscripción**\n2. **Ver planes disponibles**:\n   - Verás tu plan actual y otros planes disponibles\n3. **Cambiar plan**:\n   - Haz clic en "Cambiar Plan" o "Upgrade/Downgrade"\n   - Selecciona el nuevo plan\n   - Revisa las diferencias y beneficios\n4. **Proceso de pago**:\n   - Si el nuevo plan es más caro, se procesará un pago\n   - Si es más barato, se aplicará un crédito proporcional\n5. **Activación**:\n   - El cambio se aplicará al finalizar el periodo actual o inmediatamente según el plan\n\n**Nota**: Solo el OWNER del tenant puede cambiar el plan.',
        module: 'configuracion',
        tags: ['plan', 'suscripción', 'cambiar', 'upgrade', 'downgrade']
      },
      {
        id: 'config-5',
        question: '¿Cómo configuro series y folios?',
        answer: 'Para configurar series y folios:\n\n1. Ve a **Configuración > Series y Folios**\n2. **Crear serie**:\n   - Selecciona el módulo (Ventas, Facturas, Compras, Pedidos)\n   - Ingresa la serie (ej: "A", "FAC", "001")\n   - Establece el número inicial del folio\n   - Selecciona la sucursal (opcional, para series por sucursal)\n3. **Serie preferida**:\n   - Marca una serie como "Preferida" para que se use por defecto\n4. **Folios consecutivos**:\n   - El sistema incrementa automáticamente el folio con cada uso\n   - Puedes resetear el contador si es necesario\n\nLas series y folios se usan para numerar tus documentos de forma consecutiva.',
        module: 'configuracion',
        tags: ['series', 'folios', 'numeración', 'consecutivo']
      },
      {
        id: 'config-6',
        question: '¿Cómo personalizo el branding de mi POS?',
        answer: 'Para personalizar el branding:\n\n1. Ve a **Configuración > Branding**\n2. **Logo**:\n   - Sube el logo de tu empresa\n   - Se mostrará en el POS y tickets\n3. **Colores**:\n   - Selecciona el color primario de tu marca\n   - Selecciona el color secundario\n4. **Título de página**:\n   - Personaliza el título que aparece en la pestaña del navegador\n5. **Favicon**:\n   - Sube un favicon personalizado (ícono pequeño)\n6. **Aplicar**:\n   - Los cambios se aplican automáticamente\n   - Puedes ver una vista previa antes de guardar\n\nEl branding se aplica a todo el sistema para mantener la identidad de tu marca.',
        module: 'configuracion',
        tags: ['branding', 'logo', 'colores', 'personalizar', 'marca']
      }
    ]
  }
];

// Función helper para buscar en FAQ
export function searchFAQ(query: string): FAQItem[] {
  if (!query || query.trim() === '') {
    return [];
  }

  const normalizedQuery = query.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  const results: FAQItem[] = [];

  FAQ_MODULES.forEach(module => {
    module.questions.forEach(item => {
      const question = item.question.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const answer = item.answer.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const tags = (item.tags || []).join(' ').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

      if (question.includes(normalizedQuery) ||
        answer.includes(normalizedQuery) ||
        tags.includes(normalizedQuery)) {
        results.push(item);
      }
    });
  });

  return results;
}

// Función para obtener FAQ por módulo
export function getFAQByModule(moduleId: string): FAQModule | undefined {
  return FAQ_MODULES.find(m => m.id === moduleId);
}

// Función para obtener todas las categorías de módulos
export function getAllModules(): FAQModule[] {
  return FAQ_MODULES;
}
