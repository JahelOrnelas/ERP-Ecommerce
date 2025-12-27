import { useState, useEffect, useCallback, useRef } from 'react';

interface Product {
  id: string;
  sku: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  productImages?: Array<{
    id: string;
    imageUrl: string;
    position: number;
  }>;
  category: {
    id: string;
    name: string;
  } | null;
  price: number | null;
  availableStock?: number;
  isLowStock?: boolean;
  isOutOfStock?: boolean;
  lowStockThreshold?: number;
  characteristics: {
    years: Array<{ id: string; value: string }>;
    brands: Array<{ id: string; name: string }>;
    models: Array<{ id: string; name: string }>;
    colors: Array<{ id: string; name: string }>;
    sizes: Array<{ id: string; name: string }>;
  };
}

interface Filters {
  search: string;
  categoryId: string | null;
  minPrice: number | null;
  maxPrice: number | null;
  yearId: string | null;
  brandId: string | null;
  modelId: string | null;
  colorIds: string[];
  sizeIds: string[];
}

interface Year {
  id: string;
  value: string;
  productCount?: number;
}

interface Brand {
  id: string;
  name: string;
  productCount?: number;
  hasRelation?: boolean;
}

interface Model {
  id: string;
  name: string;
  brandId: string | null;
  productCount?: number;
  hasRelation?: boolean;
}

interface Color {
  id: string;
  name: string;
  productCount?: number;
}

interface Size {
  id: string;
  name: string;
  productCount?: number;
}

interface Characteristics {
  years: Year[];
  brands: Brand[];
  models: Model[];
  colors: Color[];
  sizes: Size[];
}

interface InitialData {
  products: Product[];
  pagination: { hasMore: boolean; nextCursor: string | null; limit: number };
  characteristics: Characteristics;
  filters?: Partial<Filters>;
}

export const useProductFilters = (
  subdomain: string,
  initialData?: InitialData
) => {
  // Inicializar filtros desde initialData si existe
  const [filters, setFilters] = useState<Filters>({
    search: initialData?.filters?.search || '',
    categoryId: initialData?.filters?.categoryId || null,
    minPrice: initialData?.filters?.minPrice ?? null,
    maxPrice: initialData?.filters?.maxPrice ?? null,
    yearId: initialData?.filters?.yearId || null,
    brandId: initialData?.filters?.brandId || null,
    modelId: initialData?.filters?.modelId || null,
    colorIds: initialData?.filters?.colorIds || [],
    sizeIds: initialData?.filters?.sizeIds || []
  });

  const [debouncedSearch, setDebouncedSearch] = useState(initialData?.filters?.search || '');
  const [products, setProducts] = useState<Product[]>(initialData?.products || []);
  const [loading, setLoading] = useState(false);
  const [loadingCharacteristics, setLoadingCharacteristics] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pagination, setPagination] = useState({
    hasMore: initialData?.pagination?.hasMore || false,
    nextCursor: initialData?.pagination?.nextCursor || null,
    limit: initialData?.pagination?.limit || 20
  });
  const [characteristics, setCharacteristics] = useState<Characteristics>(
    initialData?.characteristics || {
      years: [],
      brands: [],
      models: [],
      colors: [],
      sizes: []
    }
  );

  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const hasInitializedRef = useRef(false);
  const paginationRef = useRef(pagination);
  const initialFiltersRef = useRef<Filters | null>(null);

  // Cargar características disponibles
  const loadCharacteristics = useCallback(async () => {
    try {
      const response = await fetch(`/api/catalog/${subdomain}/characteristics`);
      const data = await response.json();

      if (response.ok) {
        setCharacteristics(data);
      }
    } catch (err) {
      console.error('Error cargando características:', err);
    }
  }, [subdomain]);

  // Cargar marcas por año
  const loadBrandsByYear = useCallback(async (yearId: string) => {
    try {
      setLoadingCharacteristics(true);
      const response = await fetch(`/api/catalog/${subdomain}/characteristics?yearId=${yearId}`);
      const data = await response.json();

      if (response.ok) {
        setCharacteristics(prev => ({
          ...prev,
          brands: data.brands || []
        }));
      }
    } catch (err) {
      console.error('Error cargando marcas:', err);
    } finally {
      setLoadingCharacteristics(false);
    }
  }, [subdomain]);

  // Cargar modelos por año y marca
  const loadModelsByYearAndBrand = useCallback(async (yearId: string, brandId: string) => {
    try {
      setLoadingCharacteristics(true);
      const response = await fetch(`/api/catalog/${subdomain}/characteristics?yearId=${yearId}&brandId=${brandId}`);
      const data = await response.json();

      if (response.ok) {
        setCharacteristics(prev => ({
          ...prev,
          models: data.models || []
        }));
      }
    } catch (err) {
      console.error('Error cargando modelos:', err);
    } finally {
      setLoadingCharacteristics(false);
    }
  }, [subdomain]);

  // Actualizar ref cuando cambie pagination
  useEffect(() => {
    paginationRef.current = pagination;
  }, [pagination]);

  // Cargar productos con filtros
  const loadProducts = useCallback(async (reset = false) => {
    try {
      setLoading(true);
      setError(null);

      const params = new URLSearchParams();

      // Agregar filtros activos
      if (debouncedSearch) params.append('search', debouncedSearch);
      if (filters.categoryId) params.append('categoryId', filters.categoryId);
      if (filters.minPrice !== null) params.append('minPrice', filters.minPrice.toString());
      if (filters.maxPrice !== null) params.append('maxPrice', filters.maxPrice.toString());
      if (filters.yearId) params.append('yearId', filters.yearId);
      if (filters.brandId) params.append('brandId', filters.brandId);
      if (filters.modelId) params.append('modelId', filters.modelId);
      if (filters.colorIds.length > 0) params.append('colorIds', filters.colorIds.join(','));
      if (filters.sizeIds.length > 0) params.append('sizeIds', filters.sizeIds.join(','));

      // Usar el ref para obtener el cursor actual sin incluirlo en dependencias
      const currentPagination = paginationRef.current;

      // Paginación
      if (!reset && currentPagination.nextCursor) {
        params.append('cursor', currentPagination.nextCursor);
      }
      params.append('limit', currentPagination.limit.toString());

      const response = await fetch(`/api/catalog/${subdomain}/products-filtered?${params}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al cargar productos');
      }

      if (reset) {
        setProducts(data.products || []);
      } else {
        setProducts(prev => [...prev, ...(data.products || [])]);
      }

      setPagination(prev => ({
        hasMore: data.pagination?.hasMore || false,
        nextCursor: data.pagination?.nextCursor || null,
        limit: prev.limit
      }));

    } catch (err: any) {
      console.error('Error cargando productos:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [subdomain, debouncedSearch, filters]);

  // Cargar más productos (scroll infinito)
  const loadMoreProducts = useCallback(() => {
    const currentPagination = paginationRef.current;
    if (!loading && currentPagination.hasMore) {
      loadProducts(false);
    }
  }, [loading, loadProducts]);

  // Aplicar filtro
  const applyFilter = useCallback((filterName: keyof Filters, value: any) => {
    setFilters(prev => {
      const newFilters = { ...prev, [filterName]: value };

      // Resetear filtros dependientes
      if (filterName === 'yearId') {
        newFilters.brandId = null;
        newFilters.modelId = null;
      }
      if (filterName === 'brandId') {
        newFilters.modelId = null;
      }

      return newFilters;
    });

    // Resetear paginación al cambiar filtros
    setPagination(prev => ({
      ...prev,
      nextCursor: null
    }));
  }, []);

  // Limpiar filtros
  const clearFilters = useCallback(() => {
    // Restaurar filtros a los valores iniciales
    const initialFilters: Filters = {
      search: initialData?.filters?.search || '',
      categoryId: initialData?.filters?.categoryId || null,
      minPrice: initialData?.filters?.minPrice ?? null,
      maxPrice: initialData?.filters?.maxPrice ?? null,
      yearId: initialData?.filters?.yearId || null,
      brandId: initialData?.filters?.brandId || null,
      modelId: initialData?.filters?.modelId || null,
      colorIds: initialData?.filters?.colorIds || [],
      sizeIds: initialData?.filters?.sizeIds || []
    };
    
    setFilters(initialFilters);
    
    // Restaurar productos iniciales si existen
    if (initialData?.products) {
      setProducts(initialData.products);
      setPagination({
        hasMore: initialData.pagination?.hasMore || false,
        nextCursor: initialData.pagination?.nextCursor || null,
        limit: initialData.pagination?.limit || 20
      });
    } else {
      setPagination(prev => ({
        ...prev,
        nextCursor: null
      }));
    }
    
    // Actualizar la referencia de filtros iniciales
    initialFiltersRef.current = initialFilters;
  }, [initialData]);

  // Limpiar un filtro específico
  const clearFilter = useCallback((filterName: keyof Filters) => {
    setFilters(prev => ({
      ...prev,
      [filterName]: filterName.includes('Ids') ? [] : null
    }));
    setPagination(prev => ({
      ...prev,
      nextCursor: null
    }));
  }, []);

  // Debounce para búsqueda
  useEffect(() => {
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    searchTimeoutRef.current = setTimeout(() => {
      setDebouncedSearch(filters.search);
    }, 300);

    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, [filters.search]);

  // Ref para rastrear la última búsqueda registrada (evitar duplicados)
  const lastRecordedSearchRef = useRef<string>('');

  // Registrar búsqueda en el historial de actividades del cliente
  useEffect(() => {
    // Solo registrar si hay un término de búsqueda válido y es diferente al último registrado
    if (debouncedSearch.trim() && debouncedSearch.trim() !== lastRecordedSearchRef.current) {
      // Actualizar la referencia antes de hacer la llamada asíncrona
      lastRecordedSearchRef.current = debouncedSearch.trim();

      // Función helper para registrar actividad
      const recordActivity = async () => {
        try {
          // Intentar registrar en la API (si hay usuario autenticado)
          const response = await fetch('/api/catalog/customer/activities', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            credentials: 'include',
            body: JSON.stringify({
              activityType: 'SEARCH_PERFORMED',
              searchTerm: debouncedSearch.trim(),
            }),
          });

          // Si no está autenticado o hay error, guardar en localStorage
          if (!response.ok) {
            const { saveActivityToLocalStorage } = await import('@/lib/catalog/localStorage-activities');
            saveActivityToLocalStorage({
              activityType: 'SEARCH_PERFORMED',
              searchTerm: debouncedSearch.trim(),
            });
          }
        } catch (error) {
          // Si falla (cliente no autenticado o error de red), guardar en localStorage
          const { saveActivityToLocalStorage } = await import('@/lib/catalog/localStorage-activities');
          saveActivityToLocalStorage({
            activityType: 'SEARCH_PERFORMED',
            searchTerm: debouncedSearch.trim(),
          });
          
          // Si falla, resetear la referencia para permitir reintentar
          if (lastRecordedSearchRef.current === debouncedSearch.trim()) {
            lastRecordedSearchRef.current = '';
          }
        }
      };

      recordActivity();
    } else if (!debouncedSearch.trim()) {
      // Si se limpia la búsqueda, resetear la referencia
      lastRecordedSearchRef.current = '';
    }
  }, [debouncedSearch]);

  // Guardar filtros iniciales en la primera renderización
  useEffect(() => {
    if (initialFiltersRef.current === null) {
      initialFiltersRef.current = { ...filters };
    }
  }, []); // Solo ejecutar una vez al montar

  // Efectos para cargar datos
  useEffect(() => {
    // Solo cargar características si no hay initialData o si no se proporcionaron
    if (!initialData || !initialData.characteristics) {
      loadCharacteristics();
    }
  }, [loadCharacteristics, initialData]);

  useEffect(() => {
    // Si hay initialData, no hacer fetch en el primer render
    if (initialData && !hasInitializedRef.current) {
      hasInitializedRef.current = true;
      return;
    }

    // Si ya se inicializó y hay initialData, verificar si los filtros son iguales a los iniciales
    if (initialData && hasInitializedRef.current && initialFiltersRef.current) {
      const initial = initialFiltersRef.current;
      const filtersAreInitial = 
        debouncedSearch === (initial.search || '') &&
        filters.categoryId === initial.categoryId &&
        filters.minPrice === initial.minPrice &&
        filters.maxPrice === initial.maxPrice &&
        filters.yearId === initial.yearId &&
        filters.brandId === initial.brandId &&
        filters.modelId === initial.modelId &&
        filters.colorIds.length === initial.colorIds.length &&
        filters.sizeIds.length === initial.sizeIds.length &&
        !filters.colorIds.some((id, i) => id !== initial.colorIds[i]) &&
        !filters.sizeIds.some((id, i) => id !== initial.sizeIds[i]);
      
      // Si los filtros volvieron a los valores iniciales, restaurar productos iniciales
      if (filtersAreInitial && initialData.products) {
        setProducts(initialData.products);
        setPagination({
          hasMore: initialData.pagination?.hasMore || false,
          nextCursor: initialData.pagination?.nextCursor || null,
          limit: initialData.pagination?.limit || 20
        });
        return; // No hacer fetch si los filtros son los iniciales
      }
      
      // Verificar si realmente cambiaron los filtros desde los iniciales
      const hasChanged = 
        debouncedSearch !== (initial.search || '') ||
        filters.categoryId !== initial.categoryId ||
        filters.minPrice !== initial.minPrice ||
        filters.maxPrice !== initial.maxPrice ||
        filters.yearId !== initial.yearId ||
        filters.brandId !== initial.brandId ||
        filters.modelId !== initial.modelId ||
        filters.colorIds.length !== initial.colorIds.length ||
        filters.sizeIds.length !== initial.sizeIds.length ||
        filters.colorIds.some((id, i) => id !== initial.colorIds[i]) ||
        filters.sizeIds.some((id, i) => id !== initial.sizeIds[i]);
      
      if (!hasChanged) {
        return; // No hacer fetch si los filtros no han cambiado
      }
    }

    // Hacer fetch solo si hay cambios en los filtros o no hay initialData
    loadProducts(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch, filters.categoryId, filters.minPrice, filters.maxPrice,
    filters.yearId, filters.brandId, filters.modelId,
    filters.colorIds, filters.sizeIds]);

  // Efecto para cargar marcas cuando cambia el año
  useEffect(() => {
    if (filters.yearId) {
      loadBrandsByYear(filters.yearId);
    } else {
      // Si no hay año seleccionado, cargar todas las características
      loadCharacteristics();
    }
  }, [filters.yearId, loadBrandsByYear, loadCharacteristics]);

  // Efecto para cargar modelos cuando cambian año y marca
  useEffect(() => {
    if (filters.yearId && filters.brandId) {
      loadModelsByYearAndBrand(filters.yearId, filters.brandId);
    } else if (filters.yearId) {
      // Si solo hay año, resetear modelos
      setCharacteristics(prev => ({ ...prev, models: [] }));
    }
  }, [filters.yearId, filters.brandId, loadModelsByYearAndBrand]);

  return {
    // Estado
    filters,
    products,
    loading,
    loadingCharacteristics,
    error,
    pagination,
    characteristics,

    // Acciones
    applyFilter,
    clearFilters,
    clearFilter,
    loadMoreProducts,
    loadProducts: () => loadProducts(true),

    // Utilidades
    hasActiveFilters: Object.values(filters).some(value =>
      value !== null && value !== '' &&
      (Array.isArray(value) ? value.length > 0 : true)
    )
  };
};
