# 📊 Guía Completa: Sistema de Carga de Excel

## 🎯 Resumen

Se ha creado un sistema **dinámico y reutilizable** para importar datos desde archivos Excel. El componente es completamente configurable y puede ser usado en cualquier módulo de la plataforma (Clientes, Productos, Vendedores, etc.).

---

## ✅ Lo que se ha implementado

### 1. **ExcelUploaderModal** - Componente Principal
Ubicación: `src/components/UI/ExcelUploaderModal/`

**Características:**
- ✅ Interfaz de 3 pasos (Carga → Mapeo → Preview)
- ✅ Sistema de mapeo de columnas personalizado por el usuario
- ✅ Preview de los primeros 50 registros
- ✅ Validación de campos requeridos
- ✅ Transformaciones de datos personalizables
- ✅ Acciones completamente personalizables
- ✅ Responsive y accesible
- ✅ Manejo de errores robusto

### 2. **Documentación Completa**
- ✅ README con ejemplos de uso
- ✅ Componente de demostración funcional
- ✅ Ejemplos para Clientes y Productos
- ✅ Guía de personalización

### 3. **Dependencias Instaladas**
- ✅ `xlsx` - Para procesar archivos Excel

---

## 📁 Archivos Creados

```
src/components/UI/ExcelUploaderModal/
├── ExcelUploaderModal.jsx          # Componente principal
├── ExcelUploaderModal.module.css   # Estilos del componente
├── ExcelUploaderExample.jsx        # Ejemplos de uso
├── README.md                        # Documentación detallada
└── index.js                         # Exportaciones

src/pages/Settings/
├── ExcelImportDemo.jsx              # Página de demostración
└── ExcelImportDemo.module.css       # Estilos de la demo
```

---

## 🚀 Cómo Usar el Componente

### Paso 1: Importar el componente

```jsx
import ExcelUploaderModal from '@/components/UI/ExcelUploaderModal';
```

### Paso 2: Definir los campos que quieres importar

```jsx
const fieldDefinitions = [
  {
    key: 'nombre',              // Clave del campo
    label: 'Nombre',            // Etiqueta para el usuario
    required: true,             // ¿Es obligatorio?
    description: 'Nombre completo del cliente',
    transform: (value) => value?.toString().trim() // Transformación
  },
  {
    key: 'correo',
    label: 'Correo Electrónico',
    required: true,
    transform: (value) => value?.toString().toLowerCase()
  }
  // ... más campos
];
```

### Paso 3: Implementar el componente

```jsx
function MiModulo() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [datos, setDatos] = useState([]);

  return (
    <>
      <button onClick={() => setIsModalOpen(true)}>
        Importar desde Excel
      </button>

      <ExcelUploaderModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        fieldDefinitions={fieldDefinitions}
        onDataProcessed={setDatos}
        title="Importar Datos"
      />
    </>
  );
}
```

---

## 🎨 Cómo Funciona (Para el Usuario Final)

### **PASO 1: Cargar Archivo**
El usuario arrastra o selecciona un archivo Excel (.xlsx o .xls)

### **PASO 2: Mapear Columnas**
El usuario define qué columna del Excel corresponde a cada campo:
- Ejemplo: "Columna A (Nombre Completo)" → Campo "Nombre"
- Ejemplo: "Columna B (Email)" → Campo "Correo"

### **PASO 3: Preview y Confirmación**
- Se muestra una tabla con los primeros 50 registros
- El usuario puede revisar que los datos se mapearon correctamente
- Puede regresar a ajustar el mapeo si es necesario
- Finalmente ejecuta la acción (importar, procesar, etc.)

---

## 💼 Casos de Uso Implementados

### 1. **Importar Clientes**
```jsx
// Ver ejemplo completo en: ExcelUploaderExample.jsx
const clienteFields = [
  { key: 'nombre', label: 'Nombre', required: true },
  { key: 'correo', label: 'Correo', required: true },
  { key: 'telefono', label: 'Teléfono', required: false },
  { key: 'rfc', label: 'RFC', required: false }
];
```

### 2. **Importar Productos**
```jsx
const productoFields = [
  { key: 'codigo', label: 'Código', required: true },
  { key: 'nombre', label: 'Nombre', required: true },
  { key: 'precio_venta', label: 'Precio Venta', required: true },
  { key: 'stock', label: 'Stock', required: false }
];
```

---

## 🔧 Personalización Avanzada

### **Transformaciones Comunes**

```jsx
// Limpiar espacios
transform: (value) => value?.toString().trim()

// Convertir a mayúsculas
transform: (value) => value?.toString().toUpperCase()

// Convertir a número
transform: (value) => parseFloat(value) || 0

// Solo números (teléfonos)
transform: (value) => value?.toString().replace(/\D/g, '')

// Validar valores permitidos
transform: (value) => {
  const allowed = ['opcion1', 'opcion2'];
  return allowed.includes(value) ? value : 'default';
}
```

### **Botones de Acción Personalizados**

```jsx
const actionButtons = (
  <>
    <button onClick={handleCancel}>Cancelar</button>
    <button onClick={handleImport}>
      Importar {datos.length} registros
    </button>
  </>
);

<ExcelUploaderModal
  // ... otras props
  actionButtons={actionButtons}
/>
```

---

## 📊 Formato de Datos Procesados

El componente retorna un array de objetos:

```javascript
[
  {
    _rowIndex: 0,              // Índice de fila original
    nombre: "Juan Pérez",      // Campos mapeados
    correo: "juan@email.com",
    telefono: "5551234567"
  },
  {
    _rowIndex: 1,
    nombre: "María González",
    correo: "maria@email.com",
    telefono: "5559876543"
  }
  // ... más registros
]
```

---

## 🎯 Próximos Pasos para Integración Completa

### **Para Clientes:**
1. ✅ Componente base → **COMPLETADO**
2. ❌ Crear mutación GraphQL `IMPORT_CLIENTES`
3. ❌ Integrar en página de Clientes
4. ❌ Agregar botón "Importar desde Excel"
5. ❌ Implementar validaciones de negocio (correos duplicados, etc.)
6. ❌ Agregar funcionalidad "Exportar a Excel"

### **Para Productos:**
1. ✅ Componente base → **COMPLETADO**
2. ❌ Crear mutación GraphQL `IMPORT_PRODUCTOS`
3. ❌ Integrar en página de Productos
4. ❌ Validar códigos únicos
5. ❌ Permitir actualización de precios e inventario
6. ❌ Agregar funcionalidad "Exportar a Excel"

### **Backend (Laravel + GraphQL):**
```php
// Ejemplo de mutación necesaria
public function importClientes($root, array $args)
{
    $clientes = $args['clientes'];
    $importados = [];
    
    foreach ($clientes as $clienteData) {
        // Validar datos
        // Crear o actualizar cliente
        $cliente = Cliente::updateOrCreate(
            ['correo' => $clienteData['correo']],
            $clienteData
        );
        $importados[] = $cliente;
    }
    
    return $importados;
}
```

---

## 🧪 Cómo Probar

### **Opción 1: Ver la Demo**
1. Importar y usar el componente `ExcelImportDemo.jsx`
2. Agregar a tu routing
3. Crear archivos Excel de prueba con datos de ejemplo

### **Opción 2: Integrar Directamente**
1. Usar el componente en tu módulo existente
2. Definir los campos según tu modelo de datos
3. Implementar la lógica de importación

---

## 📋 Plantillas de Excel Recomendadas

### **Para Clientes:**
| Nombre | Correo | Teléfono | RFC | Tipo | Dirección |
|--------|--------|----------|-----|------|-----------|
| Juan Pérez | juan@email.com | 5551234567 | JUPX900101XX | individual | Calle 123 |

### **Para Productos:**
| Código | Nombre | Precio Venta | Precio Compra | Stock | Categoría |
|--------|--------|--------------|---------------|-------|-----------|
| PROD001 | Corte T-Bone | 250.00 | 180.00 | 50 | Res |

---

## 🎨 Características de UX/UI

- ✅ **Indicador de pasos**: Muestra claramente en qué paso está el usuario
- ✅ **Validaciones en tiempo real**: Marca campos requeridos faltantes
- ✅ **Preview interactivo**: Tabla scrollable con los datos
- ✅ **Mensajes de error claros**: Guía al usuario cuando algo sale mal
- ✅ **Responsive**: Funciona en móviles, tablets y desktop
- ✅ **Accesible**: Navegable con teclado, labels semánticos

---

## 🐛 Solución de Problemas Comunes

### **Error: "El archivo está vacío"**
- **Causa**: El Excel no tiene datos o solo tiene encabezados
- **Solución**: Agregar al menos una fila de datos

### **Error: "Campo X es requerido"**
- **Causa**: No se mapeó un campo marcado como `required: true`
- **Solución**: Seleccionar una columna para ese campo

### **Error: "Error al procesar el archivo"**
- **Causa**: Archivo corrupto o formato incorrecto
- **Solución**: Guardar el archivo como .xlsx desde Excel

### **Los datos no se ven bien en el preview**
- **Causa**: Transformación incorrecta o columna mal mapeada
- **Solución**: Regresar al paso 2 y ajustar el mapeo

---

## 📚 Recursos Adicionales

- **Documentación Detallada**: `src/components/UI/ExcelUploaderModal/README.md`
- **Ejemplos de Uso**: `src/components/UI/ExcelUploaderModal/ExcelUploaderExample.jsx`
- **Página Demo**: `src/pages/Settings/ExcelImportDemo.jsx`
- **Librería xlsx**: https://docs.sheetjs.com/

---

## 🎉 Ventajas de Este Sistema

1. **Reutilizable**: Un solo componente para todos los módulos
2. **Flexible**: El desarrollador define qué campos importar
3. **Intuitivo**: El usuario no necesita capacitación
4. **Robusto**: Manejo de errores y validaciones
5. **Escalable**: Fácil agregar nuevas funcionalidades
6. **Mantenible**: Código limpio y bien documentado

---

## 💡 Ideas de Mejoras Futuras

- [ ] Agregar soporte para múltiples hojas de Excel
- [ ] Implementar validaciones asíncronas (ej: verificar si un correo ya existe)
- [ ] Agregar opción de "Actualizar" vs "Crear Nuevo"
- [ ] Implementar progreso con barra para archivos grandes
- [ ] Agregar exportación a Excel desde las tablas
- [ ] Soporte para plantillas descargables
- [ ] Historial de importaciones realizadas

---

**Creado por:** Asistente IA  
**Fecha:** Octubre 2025  
**Proyecto:** EurekaPos 🥩  
**Versión:** 1.0.0

