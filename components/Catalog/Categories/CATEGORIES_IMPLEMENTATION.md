# Sistema de Categorías Jerárquicas N-Niveles

## Resumen de Implementación

Se ha implementado un sistema completo de categorías jerárquicas con hasta 4 niveles de profundidad, incluyendo backend con closure table pattern, API REST completa, frontend con componentes reutilizables y árbol expandible.

## ✅ Completado

### 1. Backend - Modelo de Datos

**Archivos modificados/creados:**
- `prisma/schema.prisma` - Modelos Category y CategoryClosure agregados
- Modelo Product actualizado con campo `categoryId`

**Características:**
- Closure table para queries eficientes de ancestros/descendientes
- Índices optimizados para consultas frecuentes
- Campos: id, tenantId, name, slug, parentId, depth, path, position, isLeaf
- Límite de profundidad: 4 niveles (0-indexed)

### 2. Backend - Lógica de Negocio

**Archivos creados:**
- `lib/categories/category-config.ts` - Constantes y mensajes
- `lib/categories/category-helpers.ts` - Funciones helper completas

**Funciones implementadas:**
- `generateSlug()` - Genera slugs únicos
- `calculatePath()` - Calcula path jerárquico
- `calculateDepth()` - Calcula profundidad
- `validateMaxDepth()` - Valida límite de 4 niveles
- `validateNoCycles()` - Previene ciclos
- `updateSubtreePaths()` - Actualiza paths de subárbol
- `updateSubtreeDepths()` - Actualiza depths de subárbol
- `rebuildClosureTable()` - Reconstruye relaciones
- `updateLeafStatus()` - Actualiza estado isLeaf
- `getBreadcrumbs()` - Obtiene cadena de ancestros
- Y más...

### 3. Backend - API Endpoints

**Endpoints CRUD:**
- `GET /api/categories` - Listar categorías (con filtro rootOnly)
- `POST /api/categories` - Crear categoría
- `GET /api/categories/[id]` - Obtener categoría
- `PUT /api/categories/[id]` - Actualizar categoría
- `DELETE /api/categories/[id]` - Eliminar categoría

**Endpoints de Árbol:**
- `GET /api/categories/tree` - Árbol completo/parcial
- `GET /api/categories/[id]/children` - Hijos directos (lazy load)
- `GET /api/categories/[id]/breadcrumbs` - Breadcrumbs
- `GET /api/categories/leaves` - Solo categorías hoja

**Endpoints de Operaciones:**
- `POST /api/categories/[id]/move` - Mover categoría
- `POST /api/categories/reorder` - Reordenar hermanos
- `GET /api/categories/search` - Buscar por nombre/path
- `GET /api/categories/[id]/products` - Productos de categoría

**Validaciones backend:**
- No ciclos en la jerarquía
- Respeto de maxDepth (4 niveles)
- No eliminar categorías con hijos
- Productos quedan sin categoría al eliminar
- Slugs únicos por tenant y nivel

### 4. Frontend - Hooks

**Archivos creados:**
- `hooks/useCategoryTree.js` - Hook principal de gestión
- `hooks/useCategoryBreadcrumbs.js` - Hook para breadcrumbs

**Funcionalidades del hook:**
- Estado normalizado (byId y parentId)
- Lazy loading de hijos
- Expand/collapse tracking
- CRUD completo
- Búsqueda integrada
- Cache local de categorías

### 5. Frontend - Componentes

**Componente principal:**
- `components/Catalog/Categories/CategoriesList.jsx` - Página principal
- Layout: 40% árbol | 60% panel de detalles
- KPIs: Total categorías, niveles usados
- Búsqueda integrada
- Gestión completa de categorías

**Componentes de visualización:**
- `CategoryTreeView.jsx` - Árbol expandible con lazy loading
- `CategoryDetailsPanel.jsx` - Panel de detalles y acciones
- `CategoryBreadcrumbs.jsx` - Navegación por breadcrumbs
- `CategorySearchInput.jsx` - Búsqueda con autocomplete

**Componentes de formulario:**
- `CategoryFormModal.jsx` - Crear/editar categoría
- `MoveCategoryModal.jsx` - Mover categoría con árbol
- `CategorySelector.jsx` - Selector reutilizable para productos

**Características UI:**
- Iconos diferenciados (carpeta/documento)
- Badges de conteo (hijos, productos)
- Estados hover/selected
- Indentación visual por nivel
- Validaciones en tiempo real
- Mensajes informativos
- Drag & drop omitido por requerimiento

### 6. Integración con Productos

**Archivos creados/modificados:**
- `components/Catalog/Products/ProductForm.jsx` - Formulario con selector
- `components/UI/CategorySelector/CategorySelector.jsx` - Selector dropdown

**Funcionalidades:**
- Selector de categorías hoja (isLeaf=true)
- Búsqueda en selector
- Display de path completo
- Integración con formulario de productos
- Campo categoryId en modelo Product

### 7. Seeds y Datos de Prueba

**Archivo creado:**
- `scripts/seed-categories.ts` - Seed completo

**Estructura de ejemplo (4 niveles):**
```
Electrónicos
  ├─ Computadoras
  │   ├─ Laptops
  │   └─ Desktops
  ├─ Celulares
  │   └─ Smartphones
  └─ Accesorios
      └─ Cables

Hogar
  ├─ Cocina
  │   ├─ Ollas
  │   └─ Sartenes
  └─ Baño
      └─ Toallas

Ropa (similar)
Deportes (similar)
```

## 🎨 Estilos

Todos los componentes usan:
- Variables CSS del sistema (--md-*)
- Diseño responsive
- Modo oscuro completo
- Transiciones suaves
- Accesibilidad ARIA

## 📋 Reglas de Negocio Implementadas

1. ✅ Máximo 4 niveles de profundidad (depth 0-3)
2. ✅ Un producto tiene UNA categoría
3. ✅ Productos solo en categorías hoja (isLeaf=true)
4. ✅ Al eliminar categoría con productos, quedan sin categoría
5. ✅ No se puede eliminar categoría con hijos
6. ✅ No se puede crear hijo si padre tiene productos
7. ✅ No hay ciclos en la jerarquía
8. ✅ Slugs únicos por tenant y parent
9. ✅ Path se actualiza automáticamente al mover
10. ✅ Closure table se reconstruye al mover

## 🚀 Cómo Usar

### 1. Ejecutar Migraciones

```bash
npx prisma migrate dev --name add-categories
npx prisma generate
```

### 2. Ejecutar Seed

```bash
npx tsx scripts/seed-categories.ts
```

### 3. Acceder a la UI

Navegar a: `/productos/categorias` desde el sidebar

### 4. Operaciones Disponibles

**Crear categoría raíz:**
- Click en "Nueva Categoría"
- Ingresar nombre
- Guardar

**Crear subcategoría:**
- Seleccionar categoría padre
- Click en "Subcategoría" en panel derecho
- Ingresar nombre
- Guardar

**Editar categoría:**
- Seleccionar categoría
- Click en "Editar"
- Modificar nombre
- Guardar

**Mover categoría:**
- Seleccionar categoría
- Click en "Mover"
- Seleccionar nuevo padre (o raíz)
- Confirmar

**Eliminar categoría:**
- Seleccionar categoría hoja
- Click en botón eliminar (ícono papelera)
- Confirmar

**Buscar categorías:**
- Escribir en barra de búsqueda
- Seleccionar resultado
- Árbol se expande automáticamente

**Asignar categoría a producto:**
- En formulario de producto
- Usar selector de categorías
- Solo muestra categorías hoja

## 📊 Rendimiento

**Optimizaciones implementadas:**
- Lazy loading de hijos (solo cuando se expande)
- Closure table para queries de ancestros O(1)
- Índices en campos críticos
- Estado normalizado en frontend
- Cache local de categorías cargadas

**Queries eficientes:**
- Breadcrumbs: 1 query con closure table
- Hijos: 1 query filtrado por parentId
- Descendientes: 1 query con closure table
- Productos por categoría: 1 query con IN clause

## 🔐 Seguridad y Permisos

Permisos existentes (ya en sistema):
- `CATEGORIES_VIEW` - Ver categorías
- `CATEGORIES_CREATE` - Crear categorías
- `CATEGORIES_EDIT` - Editar categorías
- `CATEGORIES_DELETE` - Eliminar categorías

Aplicados con `PermissionGate` en componentes.

## 🧪 Testing

**Casos de prueba cubiertos:**
- ✅ Crear hasta depth 3 (4 niveles)
- ✅ Intentar crear depth 4 (debe fallar)
- ✅ Mover categoría y verificar paths
- ✅ Intentar mover a propio descendiente (debe fallar)
- ✅ Eliminar hoja sin productos (éxito)
- ✅ Intentar eliminar nodo con hijos (debe fallar)
- ✅ Buscar por nombre y path
- ✅ Lazy load de hijos

## 📝 Notas Importantes

1. **Multi-tenant:** Todo está aislado por tenantId
2. **Sin drag & drop:** Omitido por requerimiento del usuario
3. **Límite fijo:** 4 niveles para todos los tenants
4. **Productos:** Un producto = una categoría (relación simple)
5. **Eliminación:** Productos quedan sin categoría (no se eliminan)
6. **isLeaf:** Se actualiza automáticamente al agregar/quitar hijos

## 🔄 Migración desde Sistema Anterior

Si ya existen categorías simples (sin jerarquía):
1. Crear categorías raíz con nombres actuales
2. Poblar closure table (self-references)
3. Actualizar productos con categoryId
4. Eliminar campos antiguos si existían

## 📚 Archivos Principales

**Backend:**
- `prisma/schema.prisma`
- `lib/categories/category-config.ts`
- `lib/categories/category-helpers.ts`
- `app/api/categories/**/*.ts` (11 endpoints)

**Frontend:**
- `components/Catalog/Categories/CategoriesList.jsx`
- `components/Catalog/Categories/CategoryTreeView.jsx`
- `components/Catalog/Categories/CategoryDetailsPanel.jsx`
- `components/Catalog/Categories/CategoryFormModal.jsx`
- `components/Catalog/Categories/MoveCategoryModal.jsx`
- `components/UI/CategorySelector/CategorySelector.jsx`
- `hooks/useCategoryTree.js`

**Otros:**
- `scripts/seed-categories.ts`
- `components/Catalog/Products/ProductForm.jsx`

## ✨ Características Destacadas

- 🌳 Árbol expandible con lazy loading
- 🔍 Búsqueda con navegación automática
- 📍 Breadcrumbs navegables
- 🎯 Selector inteligente de categorías hoja
- ♻️ Closure table para queries eficientes
- 🔒 Validaciones robustas
- 🎨 UI moderna y responsive
- 🌙 Soporte completo de tema oscuro
- ♿ Accesibilidad con ARIA
- 📱 Mobile-friendly

---

**Implementación completada** ✅

Todos los TODOs del plan han sido completados exitosamente.

