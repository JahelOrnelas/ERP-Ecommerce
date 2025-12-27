# Catálogo en Línea - Nueva Arquitectura UX

## Descripción General

Sistema completo de configuración de catálogo en línea rediseñado con enfoque en **experiencia de usuario ultra-intuitiva**. Permite a usuarios sin conocimientos técnicos activar y configurar su catálogo público de forma autónoma.

## Filosofía de Diseño

- **Guiado y Progresivo**: Wizard paso a paso para activación inicial
- **Validación Estricta**: Prevención de errores con feedback en tiempo real
- **Feedback Visual**: Indicadores de progreso y completitud
- **Ayuda Contextual**: Tooltips explicativos en cada campo
- **Preview en Vivo**: Visualización de cambios antes de publicar

## Arquitectura de Componentes

### 1. Componente Orquestador

**`OnlineCatalogSettings.jsx`**
- Punto de entrada principal
- Decide qué vista mostrar según el estado:
  - `ModuleAccessDenied`: Si el módulo no está disponible en el plan
  - `OnlineCatalogWizard`: Si no existe catálogo (primera vez)
  - `OnlineCatalogAdvancedSettings`: Si ya existe catálogo

```jsx
import OnlineCatalogSettings from '@/components/Settings/OnlineCatalog/OnlineCatalogSettings';

<OnlineCatalogSettings />
```

### 2. Wizard de Activación

**`OnlineCatalogWizard.jsx`**
- Flujo guiado de 4 pasos para primera activación
- Validación por paso
- Animaciones de transición
- Preview de URL en tiempo real

**Pasos del Wizard:**

1. **Subdominio**: Selección de dirección web única
   - Validación en tiempo real de disponibilidad
   - Formato automático (solo minúsculas, números, guiones)
   - Preview de URL final

2. **Identidad Visual**: Logo y colores de marca
   - Upload de logo con validación de dimensiones
   - Selectores de color con preview
   - Recomendaciones visuales

3. **Información Esencial**: Datos de contacto
   - Nombre de empresa (pre-llenado)
   - Mensaje de bienvenida
   - Al menos un método de contacto obligatorio

4. **Contenido Inicial**: Productos y categorías
   - Selector visual de productos (mínimo 1, máximo 4)
   - Selector de categorías destacadas (opcional, máximo 4)
   - Búsqueda y filtros

### 3. Vista de Configuración Avanzada

**`OnlineCatalogAdvancedSettings.jsx`**
- Vista completa con secciones expandibles
- Indicador de progreso global
- Auto-guardado cada 30 segundos
- Validaciones estrictas

**Secciones:**

1. **Información Básica**
   - Estado del catálogo (toggle)
   - URL (con botón copiar)
   - Nombre y mensaje de bienvenida

2. **Identidad Visual**
   - Logo, colores, banner principal
   - Slider de imágenes (múltiples banners)

3. **Contenido Destacado**
   - Productos destacados (grid visual)
   - Categorías destacadas

4. **Contacto y Redes Sociales**
   - Teléfono, email, dirección
   - Facebook, Instagram, WhatsApp

5. **SEO y Avanzado**
   - Favicon
   - Título de página (con contador de caracteres)

### 4. Modal de Preview

**`CatalogPreviewModal.jsx`**
- Preview en tiempo real del catálogo
- Vistas responsive: Desktop, Tablet, Mobile
- Botón para abrir catálogo real
- Preview usa configuración actual (no guardada)

### 5. Componentes UI Reutilizables

**`FieldWithTooltip.jsx`**
- Wrapper para campos de formulario
- Tooltip contextual con ayuda
- Validación visual (error, warning, success)
- Contador de caracteres opcional

**`ImageUploadWithPreview.jsx`**
- Drag & drop de imágenes
- Preview inmediato
- Validación de dimensiones y tamaño
- Recomendaciones visuales

**`ProductSelectorVisual.jsx`**
- Grid visual de productos con imágenes
- Búsqueda y filtros
- Contador de selecciones
- Límite máximo configurable

**`ProgressIndicator.jsx`**
- Barra de progreso global
- Lista de secciones con estado
- Indicadores visuales (✓, ⚠, ⓘ)
- Clickeable para scroll a sección

**`ConfigurationSection.jsx`**
- Sección expandible/colapsable
- Indicador de completitud
- Estado visual (completo, incompleto, opcional)

## Hooks Personalizados

### `useCatalogValidation.ts`

Validación centralizada de todos los campos del catálogo.

```typescript
const validation = useCatalogValidation(config, isActivating);

// Resultado:
{
  isValid: boolean,
  errors: Record<string, string>,
  warnings: Record<string, string>,
  canActivate: boolean,
  canSave: boolean
}
```

**Validaciones implementadas:**
- Subdominio: formato, longitud, unicidad
- Email: formato válido
- Teléfono/WhatsApp: mínimo 10 dígitos
- URLs: formato válido
- Colores: formato hexadecimal
- Productos: mínimo 1, máximo 4
- Contacto: al menos un método obligatorio

### `useCatalogProgress.ts`

Cálculo de progreso y completitud por sección.

```typescript
const progress = useCatalogProgress(config);

// Resultado:
{
  overallPercentage: number,
  sections: SectionProgress[],
  totalFields: number,
  completedFields: number,
  isComplete: boolean
}
```

### `useAutoSave.ts`

Auto-guardado de draft cada 30 segundos.

```typescript
const autoSave = useAutoSave({
  data: config,
  onSave: async (data) => { /* guardar */ },
  delay: 30000,
  enabled: true,
  storageKey: 'catalog-draft'
});
```

## Flujos de Usuario

### Escenario 1: Usuario Nuevo (Sin Catálogo)

```mermaid
graph TD
    A[Accede a Configuración] --> B[Ve Wizard de Activación]
    B --> C[Paso 1: Subdominio]
    C --> D[Paso 2: Logo y Colores]
    D --> E[Paso 3: Info Esencial]
    E --> F[Paso 4: Contenido]
    F --> G[Activar Catálogo]
    G --> H[Vista Avanzada]
```

### Escenario 2: Usuario Existente (Con Catálogo)

```mermaid
graph TD
    A[Accede a Configuración] --> B[Ve Vista Avanzada]
    B --> C{Catálogo Completo?}
    C -->|No| D[Banner: Mejora tu catálogo]
    C -->|Sí| E[Vista Normal]
    D --> F[Usuario completa campos]
    E --> G[Usuario edita]
    F --> H[Guarda Cambios]
    G --> H
```

## Validaciones por Campo

### Campos Obligatorios
- ✓ Subdominio (único, 3-63 caracteres, formato válido)
- ✓ Logo (imagen válida)
- ✓ Nombre de empresa
- ✓ Al menos 1 producto destacado
- ✓ Al menos 1 método de contacto

### Campos Recomendados
- ⚠ Mensaje de bienvenida
- ⚠ Banner principal
- ⚠ Categorías destacadas
- ⚠ Favicon
- ⚠ Título de página

### Campos Opcionales
- ⓘ Dirección física
- ⓘ Redes sociales
- ⓘ Color secundario

## APIs Utilizadas

### GET `/api/online-catalog/config`
Obtener configuración del catálogo actual.

**Respuestas:**
- `200`: Catálogo encontrado
- `404`: No existe catálogo
- `403`: Módulo no disponible en el plan

### POST `/api/online-catalog/activate`
Activar catálogo por primera vez.

**Body:**
```json
{
  "subdomain": "mi-tienda"
}
```

### PUT `/api/online-catalog/config`
Actualizar configuración del catálogo.

**Body:**
```json
{
  "isActive": true,
  "logoUrl": "/uploads/...",
  "primaryColor": "#007bff",
  "welcomeTitle": "Mi Empresa",
  "featuredProductIds": ["id1", "id2"],
  // ... más campos
}
```

### POST `/api/online-catalog/check-subdomain`
Verificar disponibilidad de subdominio.

**Body:**
```json
{
  "subdomain": "mi-tienda"
}
```

**Respuesta:**
```json
{
  "available": true
}
```

### POST `/api/online-catalog/upload-banner`
Subir imagen (logo, banner, favicon).

**Form Data:**
- `file`: Archivo de imagen

**Respuesta:**
```json
{
  "url": "/uploads/catalog-banners/..."
}
```

## Características de UX

### 1. Validación en Tiempo Real
- Feedback inmediato en cada campo
- Mensajes de error claros y accionables
- Sugerencias de corrección

### 2. Tooltips Contextuales
Cada campo tiene ayuda que explica:
- Para qué sirve
- Dónde se verá en el catálogo
- Recomendaciones de formato
- Ejemplos concretos

### 3. Indicadores de Progreso
- Barra global de completitud
- Estado por sección (✓ ⚠ ⓘ)
- Lista de campos faltantes
- Scroll automático a campos incompletos

### 4. Auto-guardado
- Draft cada 30 segundos
- Recuperación automática
- Indicador visual de guardado

### 5. Preview Inteligente
- Vista previa sin guardar
- Responsive (desktop/tablet/mobile)
- Botón para ver catálogo real

### 6. Mensajes Amigables
En lugar de:
```
❌ "Error al guardar la configuración"
```

Mostrar:
```
⚠ No se puede guardar todavía

Completa estos campos obligatorios:
• Logo: Sube el logo de tu empresa
• Productos destacados: Selecciona al menos 1 producto
• Contacto: Agrega un teléfono, email o WhatsApp

[Ir al primer campo incompleto]
```

## Mejoras de Accesibilidad

- ✓ Navegación por teclado completa
- ✓ Labels descriptivos para screen readers
- ✓ ARIA labels en iconos y controles
- ✓ Contraste de colores WCAG AA
- ✓ Focus visible en todos los elementos
- ✓ Mensajes de error anunciados

## Mejoras de Performance

- ✓ Lazy loading del modal de preview
- ✓ Debounce en validación de subdominio (500ms)
- ✓ Optimistic UI para cambios inmediatos
- ✓ Compresión automática de imágenes
- ✓ Caching de productos y categorías

## Estructura de Archivos

```
components/Settings/OnlineCatalog/
├── OnlineCatalogSettings.jsx          # Orquestador principal
├── OnlineCatalogSettings.module.css
├── OnlineCatalogWizard.jsx            # Wizard de activación
├── OnlineCatalogWizard.module.css
├── OnlineCatalogAdvancedSettings.jsx  # Vista avanzada
├── OnlineCatalogAdvancedSettings.module.css
├── CatalogPreviewModal.jsx            # Modal de preview
├── CatalogPreviewModal.module.css
├── ConfigurationSection.jsx           # Sección expandible
├── ConfigurationSection.module.css
└── README.md                          # Este archivo

components/UI/
├── FieldWithTooltip/
│   ├── FieldWithTooltip.jsx
│   └── FieldWithTooltip.module.css
├── ImageUploadWithPreview/
│   ├── ImageUploadWithPreview.jsx
│   └── ImageUploadWithPreview.module.css
├── ProductSelectorVisual/
│   ├── ProductSelectorVisual.jsx
│   └── ProductSelectorVisual.module.css
└── ProgressIndicator/
    ├── ProgressIndicator.jsx
    └── ProgressIndicator.module.css

hooks/
├── useCatalogValidation.ts
├── useCatalogProgress.ts
└── useAutoSave.ts
```

## Testing

### Casos de Prueba Críticos

1. **Activación Inicial**
   - Usuario puede completar wizard sin ayuda
   - Validaciones previenen errores
   - Subdominio único se verifica correctamente

2. **Configuración Avanzada**
   - Todas las secciones se expanden/colapsan
   - Validaciones funcionan en tiempo real
   - Auto-guardado funciona correctamente

3. **Preview**
   - Modal se abre correctamente
   - Cambio de dispositivos funciona
   - Preview refleja configuración actual

4. **Validaciones**
   - No permite guardar con errores críticos
   - Muestra advertencias para campos recomendados
   - Mensajes de error son claros

## Notas de Desarrollo

- El componente maneja sus propios estados de carga y error
- Las imágenes se validan antes de subir
- Los cambios de color se reflejan en preview
- La verificación de subdominios tiene debounce de 500ms
- El auto-guardado NO valida estrictamente (permite guardar draft incompleto)
- El guardado manual SÍ valida estrictamente (no permite guardar con errores)

## Resultado Esperado

Un usuario **sin conocimientos técnicos** puede:

1. ✓ Activar su catálogo en **menos de 5 minutos**
2. ✓ Entender **qué hace cada campo** sin ayuda externa
3. ✓ Ver **cómo quedará su catálogo** antes de publicar
4. ✓ Recibir **guía clara** sobre qué falta completar
5. ✓ **No cometer errores** gracias a validaciones estrictas
6. ✓ Sentirse **confiado** de que su catálogo se ve profesional

**Estándar de calidad**: Experiencia superior a Shopify, Wix y cualquier competidor.
