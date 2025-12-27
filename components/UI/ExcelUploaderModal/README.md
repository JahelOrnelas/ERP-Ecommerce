# 📊 ExcelUploaderModal - Componente de Carga de Excel

Componente dinámico y reutilizable para importar datos desde archivos Excel con mapeo de columnas personalizado.

## ✨ Características

- ✅ **Dinámico**: Configurable para cualquier tipo de datos (clientes, productos, vendedores, etc.)
- ✅ **Mapeo Intuitivo**: El usuario puede seleccionar qué columna del Excel corresponde a cada campo
- ✅ **Preview de Datos**: Muestra los primeros 50 registros antes de importar
- ✅ **Validaciones**: Campos requeridos y transformaciones personalizadas
- ✅ **Acciones Personalizables**: El desarrollador decide qué hacer con los datos procesados
- ✅ **Interfaz por Pasos**: 3 pasos claros (Carga → Mapeo → Preview)
- ✅ **Responsive**: Funciona en todos los dispositivos

## 📦 Instalación

El componente ya está instalado con todas sus dependencias:

```bash
npm install xlsx  # Ya instalado
```

## 🚀 Uso Básico

### 1. Importar el componente

```jsx
import ExcelUploaderModal from '@/components/UI/ExcelUploaderModal';
```

### 2. Definir los campos

```jsx
const fieldDefinitions = [
  {
    key: 'nombre',              // Nombre del campo en el objeto resultante
    label: 'Nombre',            // Etiqueta mostrada al usuario
    required: true,             // Si es obligatorio mapear esta columna
    description: 'Nombre completo del cliente',  // Descripción opcional
    transform: (value) => value?.toString().trim()  // Función de transformación opcional
  },
  {
    key: 'correo',
    label: 'Correo Electrónico',
    required: true,
    transform: (value) => value?.toString().toLowerCase().trim()
  },
  // ... más campos
];
```

### 3. Implementar el componente

```jsx
const MiComponente = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [datosImportados, setDatosImportados] = useState([]);

  const handleDataProcessed = (data) => {
    console.log('Datos procesados:', data);
    setDatosImportados(data);
  };

  return (
    <>
      <button onClick={() => setIsModalOpen(true)}>
        Importar desde Excel
      </button>

      <ExcelUploaderModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        fieldDefinitions={fieldDefinitions}
        onDataProcessed={handleDataProcessed}
        title="Importar Clientes desde Excel"
      />
    </>
  );
};
```

## 📋 Props del Componente

| Prop | Tipo | Requerido | Descripción |
|------|------|-----------|-------------|
| `isOpen` | `boolean` | ✅ | Estado de apertura del modal |
| `onClose` | `function` | ✅ | Función para cerrar el modal |
| `fieldDefinitions` | `array` | ✅ | Definición de campos a mapear |
| `onDataProcessed` | `function` | ⚠️ | Callback con los datos procesados |
| `title` | `string` | ❌ | Título del modal (default: "Importar desde Excel") |
| `actionButtons` | `node` | ❌ | Botones personalizados para el paso 3 |

## 🎯 Estructura de fieldDefinitions

Cada objeto en `fieldDefinitions` debe tener:

```javascript
{
  key: string,           // Obligatorio: Clave del campo en el objeto resultante
  label: string,         // Obligatorio: Etiqueta mostrada al usuario
  required: boolean,     // Obligatorio: Si el campo debe ser mapeado
  description: string,   // Opcional: Descripción del campo
  transform: function    // Opcional: Función para transformar el valor
}
```

### Ejemplo de transforms comunes:

```javascript
// Limpiar espacios
transform: (value) => value?.toString().trim()

// Convertir a mayúsculas
transform: (value) => value?.toString().toUpperCase()

// Convertir a número
transform: (value) => parseFloat(value) || 0

// Solo números (teléfonos)
transform: (value) => value?.toString().replace(/\D/g, '')

// Validar opciones
transform: (value) => {
  const val = value?.toString().toLowerCase();
  return ['opcion1', 'opcion2'].includes(val) ? val : 'default';
}
```

## 🔧 Ejemplo Completo: Importar Clientes

```jsx
import React, { useState } from 'react';
import ExcelUploaderModal from '@/components/UI/ExcelUploaderModal';
import { useMutation } from '@apollo/client';
import { IMPORT_CLIENTES_MUTATION } from '@/graphql/mutations';

const ImportarClientes = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [datosImportados, setDatosImportados] = useState([]);
  const [importarClientes, { loading }] = useMutation(IMPORT_CLIENTES_MUTATION);

  const fieldDefinitions = [
    {
      key: 'nombre',
      label: 'Nombre',
      required: true,
      description: 'Nombre completo del cliente',
      transform: (value) => value?.toString().trim()
    },
    {
      key: 'correo',
      label: 'Correo Electrónico',
      required: true,
      description: 'Email del cliente',
      transform: (value) => value?.toString().toLowerCase().trim()
    },
    {
      key: 'telefono',
      label: 'Teléfono',
      required: false,
      description: 'Número de teléfono',
      transform: (value) => value?.toString().replace(/\D/g, '')
    },
    {
      key: 'rfc',
      label: 'RFC',
      required: false,
      transform: (value) => value?.toString().toUpperCase().trim()
    }
  ];

  const handleImport = async () => {
    try {
      const { data } = await importarClientes({
        variables: { clientes: datosImportados }
      });
      
      alert(`✓ Se importaron ${data.importClientes.length} clientes`);
      setIsModalOpen(false);
    } catch (error) {
      alert('Error al importar: ' + error.message);
    }
  };

  const actionButtons = (
    <>
      <button onClick={() => setIsModalOpen(false)}>
        Cancelar
      </button>
      <button onClick={handleImport} disabled={loading}>
        {loading ? 'Importando...' : `Importar ${datosImportados.length} Clientes`}
      </button>
    </>
  );

  return (
    <>
      <button onClick={() => setIsModalOpen(true)}>
        📊 Importar Clientes desde Excel
      </button>

      <ExcelUploaderModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        fieldDefinitions={fieldDefinitions}
        onDataProcessed={setDatosImportados}
        title="Importar Clientes desde Excel"
        actionButtons={actionButtons}
      />
    </>
  );
};

export default ImportarClientes;
```

## 📊 Formato de Excel Recomendado

### Para Clientes:

| Nombre | Correo | Teléfono | RFC | Tipo | Dirección |
|--------|--------|----------|-----|------|-----------|
| Juan Pérez | juan@email.com | 5551234567 | JUPX900101XX | individual | Calle 123 |
| Carnicería El Norte | carnorte@email.com | 5559876543 | CEN850505XXX | empresa | Av. Principal 456 |

### Para Productos:

| Código | Nombre | Precio Venta | Precio Compra | Stock | Categoría |
|--------|--------|--------------|---------------|-------|-----------|
| PROD001 | Corte T-Bone | 250.00 | 180.00 | 50 | Res |
| PROD002 | Chuleta de Cerdo | 120.00 | 85.00 | 30 | Cerdo |

## 🎨 Personalización de Estilos

Los estilos usan variables CSS del proyecto. Si necesitas personalizar:

```css
/* En tu archivo CSS */
.miModalPersonalizado .modalContent {
  max-width: 1200px; /* Ancho personalizado */
}
```

## 🔍 Datos Procesados

El componente retorna un array de objetos con la estructura:

```javascript
[
  {
    _rowIndex: 0,           // Índice de la fila original
    nombre: "Juan Pérez",   // Campos mapeados
    correo: "juan@email.com",
    telefono: "5551234567"
    // ... más campos según tu definición
  },
  // ... más registros
]
```

## 🚨 Manejo de Errores

El componente valida automáticamente:

- ✅ Archivo Excel válido
- ✅ Archivo no vacío
- ✅ Campos requeridos mapeados
- ✅ Formato de archivo (.xlsx, .xls)

Errores comunes y soluciones:

| Error | Solución |
|-------|----------|
| "El archivo está vacío" | Verifica que el Excel tenga datos |
| "Campo X es requerido" | Mapea todos los campos marcados como required |
| "Error al procesar" | Verifica que sea un archivo Excel válido |

## 📱 Responsive

El componente es completamente responsive:

- **Desktop**: Modal de 900px con tabla completa
- **Tablet**: Modal adaptativo con scroll horizontal en tablas
- **Mobile**: Vista optimizada con columnas apiladas

## 🎯 Casos de Uso

### 1. Importar Clientes
```jsx
fieldDefinitions={clienteFields}
title="Importar Clientes"
```

### 2. Importar Productos
```jsx
fieldDefinitions={productoFields}
title="Importar Productos"
```

### 3. Actualizar Inventario
```jsx
fieldDefinitions={inventarioFields}
title="Actualizar Inventario Masivo"
```

### 4. Importar Precios
```jsx
fieldDefinitions={preciosFields}
title="Actualizar Precios desde Excel"
```

## 💡 Tips y Mejores Prácticas

1. **Siempre usa transforms**: Normaliza los datos desde el inicio
2. **Valida en el backend**: El componente valida formato, tú validas lógica
3. **Maneja errores**: Implementa try-catch en tus mutaciones
4. **Feedback al usuario**: Usa alerts o toasts para confirmar importaciones
5. **Limita registros**: Procesa en lotes si son muchos registros (> 1000)

## 🐛 Troubleshooting

### El modal no se abre
- Verifica que `isOpen` sea true
- Revisa que el z-index no esté siendo sobrescrito

### Los datos no se procesan
- Asegúrate de pasar `onDataProcessed`
- Verifica que los `key` en fieldDefinitions sean únicos

### La tabla no se ve bien
- Verifica que las variables CSS estén definidas
- Revisa que no haya conflictos de estilos

## 📚 Recursos Adicionales

- [Documentación de xlsx](https://docs.sheetjs.com/)
- [Ver ejemplo completo](./ExcelUploaderExample.jsx)

## 🤝 Contribuir

Si necesitas agregar features:
1. Modifica el componente base
2. Actualiza esta documentación
3. Agrega ejemplos de uso

---

**Creado para EurekaPos** 🥩
*Versión 1.0.0*

