'use client';

import React, { useState, useEffect } from 'react';
import { ArrowLeft, Save, X } from 'lucide-react';
import Card from '../../UI/Card/Card';
import TextInput from '../../UI/TextInput/TextInput';
import TextArea from '../../UI/TextArea/TextArea';
import Button from '../../UI/Button/Button';
import CurrencyInput from '../../UI/CurrencyInput/CurrencyInput';
import NumberInput from '../../UI/NumberInput/NumberInput';
import MultiSelect from '../../UI/MultiSelect/MultiSelect';
import MultiImageUpload from '../../UI/MultiImageUpload/MultiImageUpload';
import PriceListSelector from '../../UI/PriceListSelector/PriceListSelector';
import StockByBranch from '../../UI/StockByBranch/StockByBranch';
import SingleSelectSearch from '../../UI/SingleSelectSearch/SingleSelectSearch';
import { useGlobalToast } from '../../../contexts/ToastContext';
import { useNavigationContext } from '../../MenuLayout/context/NavigationContext';
import styles from './ProductForm.module.css';

const ProductForm = ({ mode: propMode = 'create', productId: propProductId, productData: propProductData, onBack }) => {
  const navigation = useNavigationContext();
  const { showSuccess, showError } = useGlobalToast();
  
  // Obtener props desde navegación o usar props directas
  const screenProps = navigation.getCurrentScreenProps();
  const mode = screenProps?.mode || propMode;
  const productId = screenProps?.productId || propProductId;
  const productData = propProductData; // productData normalmente viene como prop directa

  const [formData, setFormData] = useState({
    sku: '',
    name: '',
    description: '',
    prices: [],
    cost: '',
    hasTax: false,
    ivaRate: '0.16',
    iepsRate: null,
    categoryId: null,
    isActive: true,
    includeOnline: false,
    // Campos de inventario
    stocks: [],
    // Campos adicionales
    barcode: '',
    weight: '',
    requiresOwnBox: false,
    images: [], // Array de imágenes: [{id?: string, url: string, file?: File, position: number}]
    claveSat: null,
    claveUnidad: null,
    // Características
    yearIds: [],
    brandIds: [],
    modelIds: [],
    colorIds: [],
    sizeIds: [],
  });

  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  // Estados para las opciones de características
  const [years, setYears] = useState([]);
  const [brands, setBrands] = useState([]);
  const [models, setModels] = useState([]);
  const [colors, setColors] = useState([]);
  const [sizes, setSizes] = useState([]);
  const [yearBrandRelations, setYearBrandRelations] = useState([]);
  const [loadingCharacteristics, setLoadingCharacteristics] = useState(false);
  const [claveSatOptions, setClaveSatOptions] = useState([]);
  const [loadingClaveSat, setLoadingClaveSat] = useState(false);
  const [claveUnidadOptions, setClaveUnidadOptions] = useState([]);
  const [loadingClaveUnidad, setLoadingClaveUnidad] = useState(false);
  const [categoryOptions, setCategoryOptions] = useState([]);
  const [loadingCategory, setLoadingCategory] = useState(false);

  // Cargar características disponibles
  useEffect(() => {
    const fetchCharacteristics = async () => {
      setLoadingCharacteristics(true);
      try {
        const [yearsRes, brandsRes, modelsRes, colorsRes, sizesRes, yearBrandsRes] = await Promise.all([
          fetch('/api/characteristics/years'),
          fetch('/api/characteristics/brands'),
          fetch('/api/characteristics/models'),
          fetch('/api/characteristics/colors'),
          fetch('/api/characteristics/sizes'),
          fetch('/api/characteristics/year-brands'),
        ]);

        if (yearsRes.ok) {
          const data = await yearsRes.json();
          setYears(data.years?.map(y => ({ value: y.id, label: y.value })) || []);
        }

        if (brandsRes.ok) {
          const data = await brandsRes.json();
          setBrands(data.brands?.map(b => ({ value: b.id, label: b.name })) || []);
        }

        if (modelsRes.ok) {
          const data = await modelsRes.json();
          setModels(data.models?.map(m => ({ value: m.id, label: m.name, brandId: m.brandId })) || []);
        }

        if (colorsRes.ok) {
          const data = await colorsRes.json();
          setColors(data.colors?.map(c => ({ value: c.id, label: c.name })) || []);
        }

        if (sizesRes.ok) {
          const data = await sizesRes.json();
          setSizes(data.sizes?.map(s => ({ value: s.id, label: s.name })) || []);
        }

        if (yearBrandsRes.ok) {
          const data = await yearBrandsRes.json();
          setYearBrandRelations(data.yearBrands || []);
        }
      } catch (error) {
        console.error('Error cargando características:', error);
      } finally {
        setLoadingCharacteristics(false);
      }
    };

    fetchCharacteristics();
  }, []);

  // Cargar opciones de Clave SAT cuando se necesita
  const loadClaveSatOptions = async (searchTerm = '') => {
    if (loadingClaveSat) return;

    setLoadingClaveSat(true);
    try {
      const response = await fetch(`/api/billing/clave-sat?search=${encodeURIComponent(searchTerm)}`);
      if (response.ok) {
        const data = await response.json();
        setClaveSatOptions(data.options || []);
      }
    } catch (error) {
      console.error('Error cargando claves SAT:', error);
    } finally {
      setLoadingClaveSat(false);
    }
  };

  // Cargar opciones iniciales de Clave SAT
  useEffect(() => {
    loadClaveSatOptions();
  }, []);

  // Hook para manejar búsqueda con debounce
  const [searchDebounceTimer, setSearchDebounceTimer] = useState(null);

  const handleClaveSatSearch = (searchTerm) => {
    // Limpiar timer anterior
    if (searchDebounceTimer) {
      clearTimeout(searchDebounceTimer);
    }

    // Crear nuevo timer con debounce de 300ms
    const timer = setTimeout(() => {
      loadClaveSatOptions(searchTerm);
    }, 300);

    setSearchDebounceTimer(timer);
  };

  // Limpiar timer al desmontar
  useEffect(() => {
    return () => {
      if (searchDebounceTimer) {
        clearTimeout(searchDebounceTimer);
      }
    };
  }, [searchDebounceTimer]);

  // Cargar opciones de Clave Unidad cuando se necesita
  const loadClaveUnidadOptions = async (searchTerm = '') => {
    if (loadingClaveUnidad) return;

    setLoadingClaveUnidad(true);
    try {
      const response = await fetch(`/api/billing/clave-unidad?search=${encodeURIComponent(searchTerm)}`);
      if (response.ok) {
        const data = await response.json();
        setClaveUnidadOptions(data.options || []);
      }
    } catch (error) {
      console.error('Error cargando unidades SAT:', error);
    } finally {
      setLoadingClaveUnidad(false);
    }
  };

  // Cargar opciones iniciales de Clave Unidad
  useEffect(() => {
    loadClaveUnidadOptions();
  }, []);

  // Hook para manejar búsqueda de unidades con debounce
  const [claveUnidadSearchDebounceTimer, setClaveUnidadSearchDebounceTimer] = useState(null);

  const handleClaveUnidadSearch = (searchTerm) => {
    // Limpiar timer anterior
    if (claveUnidadSearchDebounceTimer) {
      clearTimeout(claveUnidadSearchDebounceTimer);
    }

    // Crear nuevo timer con debounce de 300ms
    const timer = setTimeout(() => {
      loadClaveUnidadOptions(searchTerm);
    }, 300);

    setClaveUnidadSearchDebounceTimer(timer);
  };

  // Limpiar timer al desmontar
  useEffect(() => {
    return () => {
      if (claveUnidadSearchDebounceTimer) {
        clearTimeout(claveUnidadSearchDebounceTimer);
      }
    };
  }, [claveUnidadSearchDebounceTimer]);

  // Cargar opciones de Categorías cuando se necesita
  const loadCategoryOptions = async (searchTerm = '') => {
    if (loadingCategory) return;

    setLoadingCategory(true);
    try {
      const response = await fetch(`/api/categories/search-select?search=${encodeURIComponent(searchTerm)}&leavesOnly=true`);
      if (response.ok) {
        const data = await response.json();
        setCategoryOptions(data.options || []);
      }
    } catch (error) {
      console.error('Error cargando categorías:', error);
    } finally {
      setLoadingCategory(false);
    }
  };

  // Cargar opciones iniciales de Categorías
  useEffect(() => {
    loadCategoryOptions();
  }, []);

  // Hook para manejar búsqueda de categorías con debounce
  const [categorySearchDebounceTimer, setCategorySearchDebounceTimer] = useState(null);

  const handleCategorySearch = (searchTerm) => {
    // Limpiar timer anterior
    if (categorySearchDebounceTimer) {
      clearTimeout(categorySearchDebounceTimer);
    }

    // Crear nuevo timer con debounce de 300ms
    const timer = setTimeout(() => {
      loadCategoryOptions(searchTerm);
    }, 300);

    setCategorySearchDebounceTimer(timer);
  };

  // Limpiar timer al desmontar
  useEffect(() => {
    return () => {
      if (categorySearchDebounceTimer) {
        clearTimeout(categorySearchDebounceTimer);
      }
    };
  }, [categorySearchDebounceTimer]);

  // Estado para almacenar los datos del producto cargados
  const [loadedProductData, setLoadedProductData] = useState(null);

  // Cargar datos del producto si estamos editando y solo tenemos el ID
  useEffect(() => {
    if (mode === 'edit' && productId && !productData && !loadedProductData) {
      const fetchProduct = async () => {
        try {
          setLoading(true);
          const response = await fetch(`/api/products/${productId}`);
          if (response.ok) {
            const data = await response.json();
            if (data.product) {
              setLoadedProductData(data.product);
            }
          }
        } catch (error) {
          console.error('Error al cargar producto:', error);
          showError('Error', 'No se pudo cargar el producto');
        } finally {
          setLoading(false);
        }
      };
      fetchProduct();
    }
  }, [mode, productId, productData, loadedProductData, showError]);

  // Usar productData o loadedProductData
  const currentProductData = productData || loadedProductData;

  // Cargar categoría seleccionada si existe al editar
  useEffect(() => {
    const categoryId = currentProductData?.categoryId || currentProductData?.category?.id;
    if (mode === 'edit' && categoryId && !categoryOptions.find(opt => opt.value === categoryId)) {
      // Si hay una categoría seleccionada pero no está en las opciones, buscarla
      fetch(`/api/categories/${categoryId}`)
        .then(res => res.json())
        .then(data => {
          if (data.success && data.category) {
            const categoryOption = {
              value: data.category.id,
              label: data.category.name,
              path: data.category.path,
              depth: data.category.depth,
              badge: `Nivel ${data.category.depth + 1}`,
            };
            // Agregar a las opciones si no existe
            setCategoryOptions(prev => {
              if (!prev.find(opt => opt.value === categoryOption.value)) {
                return [categoryOption, ...prev];
              }
              return prev;
            });
          }
        })
        .catch(err => console.error('Error cargando categoría:', err));
    }
  }, [mode, currentProductData?.categoryId, currentProductData?.category?.id, categoryOptions]);

  // Cargar datos del producto si estamos editando
  useEffect(() => {
    if (mode === 'edit' && currentProductData) {
      setFormData({
        sku: currentProductData.sku || '',
        name: currentProductData.name || '',
        description: currentProductData.description || '',
        prices: currentProductData.prices?.map(p => ({
          priceListId: p.priceList?.id || p.priceListId,
          priceList: p.priceList || { id: p.priceListId },
          price: p.price?.toString() || ''
        })) || 
        currentProductData.productPrices?.map(p => ({
          priceListId: p.priceList?.id || p.priceListId,
          priceList: p.priceList || { id: p.priceListId },
          price: p.price?.toString() || ''
        })) || [],
        cost: currentProductData.cost?.toString() || '',
        hasTax: currentProductData.hasTax ?? false,
        ivaRate: currentProductData.ivaRate?.toString() || '0.16',
        iepsRate: currentProductData.iepsRate?.toString() || null,
        categoryId: currentProductData.categoryId || currentProductData.category?.id || null,
        isActive: currentProductData.isActive ?? true,
        includeOnline: currentProductData.includeOnline ?? false,
        stocks: currentProductData.stocks?.map(s => ({
          branchId: s.branch.id,
          branch: s.branch,
          stock: s.stock?.toString() || '0',
          minStock: s.minStock?.toString() || ''
        })) || [],
        barcode: currentProductData.barcode || '',
        weight: currentProductData.weight?.toString() || '',
        requiresOwnBox: currentProductData.requiresOwnBox || false,
        claveSat: currentProductData.claveSat || null,
        claveUnidad: currentProductData.claveUnidad || null,
        images: currentProductData.productImages && currentProductData.productImages.length > 0
          ? currentProductData.productImages
            .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
            .map((img, index) => ({
              id: img.id,
              url: img.imageUrl,
              position: img.position ?? index,
            }))
          : (currentProductData.imageUrl ? [{ url: currentProductData.imageUrl, position: 0 }] : []),
        yearIds: currentProductData.years?.map(y => y.id) || 
                 currentProductData.productYears?.map(py => py.year?.id || py.yearId) || [],
        brandIds: currentProductData.brands?.map(b => b.id) || 
                  currentProductData.productBrands?.map(pb => pb.brand?.id || pb.brandId) || [],
        modelIds: currentProductData.models?.map(m => m.id) || 
                  currentProductData.productModels?.map(pm => pm.model?.id || pm.modelId) || [],
        colorIds: currentProductData.colors?.map(c => c.id) || 
                  currentProductData.productColors?.map(pc => pc.color?.id || pc.colorId) || [],
        sizeIds: currentProductData.sizes?.map(s => s.id) || 
                 currentProductData.productSizes?.map(ps => ps.size?.id || ps.sizeId) || [],
      });
    }
  }, [mode, currentProductData]);

  // Función para obtener marcas válidas según años seleccionados
  const getValidBrands = () => {
    if (formData.yearIds.length === 0) {
      // Sin años: solo marcas sin relaciones
      const brandsWithYears = yearBrandRelations.map(rel => rel.brandId);
      return brands.filter(brand => !brandsWithYears.includes(brand.value));
    } else {
      // Con años: marcas relacionadas + marcas sin relaciones
      const relatedBrands = yearBrandRelations
        .filter(rel => formData.yearIds.includes(rel.yearId))
        .map(rel => rel.brandId);
      const brandsWithYears = yearBrandRelations.map(rel => rel.brandId);
      const brandsWithoutYears = brands.filter(brand => !brandsWithYears.includes(brand.value));

      return brands.filter(brand =>
        relatedBrands.includes(brand.value) ||
        brandsWithoutYears.some(b => b.value === brand.value)
      );
    }
  };


  // Filtrar modelos según las marcas seleccionadas
  const filteredModels = formData.brandIds.length > 0
    ? models.filter(m => formData.brandIds.includes(m.brandId))
    : models;


  // useEffect para limpiar marcas inválidas cuando cambian años
  useEffect(() => {
    // Solo ejecutar si los datos están cargados y no estamos en modo de carga inicial
    if (loadingCharacteristics || brands.length === 0) {
      return;
    }

    const validBrands = getValidBrands();
    const validBrandIds = validBrands.map(b => b.value);
    const invalidSelectedBrands = formData.brandIds.filter(id => !validBrandIds.includes(id));

    if (invalidSelectedBrands.length > 0) {
      const newBrandIds = formData.brandIds.filter(id => validBrandIds.includes(id));
      handleInputChange('brandIds', newBrandIds);
    }
  }, [formData.yearIds, yearBrandRelations, brands, loadingCharacteristics]);

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));

    // Limpiar error del campo
    if (errors[field]) {
      setErrors((prev) => ({
        ...prev,
        [field]: null,
      }));
    }

    // Si se cambian las marcas, limpiar los modelos que no correspondan
    if (field === 'brandIds') {
      const validModelIds = formData.modelIds.filter(modelId => {
        const model = models.find(m => m.id === modelId);
        return model && value.includes(model.brandId);
      });

      if (validModelIds.length !== formData.modelIds.length) {
        setFormData(prev => ({
          ...prev,
          modelIds: validModelIds,
        }));
      }
    }
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.sku.trim()) {
      newErrors.sku = 'El SKU es requerido';
    }

    if (!formData.name.trim()) {
      newErrors.name = 'El nombre es requerido';
    }

    if (formData.prices.length === 0) {
      newErrors.prices = 'Debe asignar al menos un precio';
    } else {
      const defaultPrice = formData.prices.find(p => p.priceList.isDefault);
      if (!defaultPrice || !defaultPrice.price || parseFloat(defaultPrice.price) <= 0) {
        newErrors.prices = 'Debe asignar un precio válido en la lista por defecto';
      }
    }

    if (!formData.cost || parseFloat(formData.cost) <= 0) {
      newErrors.cost = 'El costo debe ser mayor a 0';
    }

    if (formData.hasTax) {
      if (!formData.ivaRate) {
        newErrors.ivaRate = 'Selecciona una opción de IVA';
      }
    }

    // Validar stocks
    formData.stocks.forEach((stock, index) => {
      if (stock.stock && parseFloat(stock.stock) < 0) {
        newErrors[`stock_${index}`] = 'El stock no puede ser negativo';
      }
      if (stock.minStock && parseFloat(stock.minStock) < 0) {
        newErrors[`minStock_${index}`] = 'El stock mínimo no puede ser negativo';
      }
    });

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    try {
      setLoading(true);

      // Procesar imágenes: subir archivos nuevos y preparar URLs
      const existingImageUrls = [];
      const newImageFiles = [];
      const deletedImageIds = [];

      // Separar imágenes existentes (con id) de nuevas (con file)
      formData.images.forEach((img) => {
        if (img.file instanceof File) {
          // Nueva imagen a subir
          newImageFiles.push(img);
        } else if (img.url && !img.file) {
          // Imagen existente (tiene URL pero no file)
          existingImageUrls.push(img.url);
        }
      });

      // Subir nuevas imágenes
      const uploadedUrls = [];
      for (const img of newImageFiles) {
        const uploadData = new FormData();
        uploadData.append('file', img.file);

        const uploadResponse = await fetch('/api/products/upload-image', {
          method: 'POST',
          body: uploadData,
        });

        const uploadJson = await uploadResponse.json();

        if (!uploadResponse.ok) {
          throw new Error(uploadJson.error || 'Error al subir imagen');
        }

        uploadedUrls.push(uploadJson.url);
      }

      // Combinar URLs: existentes + nuevas subidas
      const allImageUrls = [...existingImageUrls, ...uploadedUrls];

      // En modo edición, determinar imágenes eliminadas
      if (mode === 'edit' && productData?.productImages) {
        const currentImageIds = new Set(productData.productImages.map(img => img.id));
        const remainingImageIds = formData.images
          .filter(img => img.id)
          .map(img => img.id);

        currentImageIds.forEach(id => {
          if (!remainingImageIds.includes(id)) {
            deletedImageIds.push(id);
          }
        });
      }

      // Orden de imágenes según su posición en el array
      const imageOrder = formData.images
        .filter(img => img.id)
        .map(img => img.id);

      const payload = {
        sku: formData.sku.trim(),
        name: formData.name.trim(),
        description: formData.description.trim() || null,
        prices: formData.prices.map(p => ({
          priceListId: p.priceListId,
          price: parseFloat(p.price)
        })),
        cost: formData.cost ? parseFloat(formData.cost) : null,
        hasTax: formData.hasTax,
        ivaRate: formData.hasTax && formData.ivaRate ? parseFloat(formData.ivaRate) : null,
        iepsRate: formData.hasTax && formData.iepsRate ? parseFloat(formData.iepsRate) : null,
        categoryId: formData.categoryId,
        isActive: formData.isActive,
        includeOnline: formData.includeOnline,
        stocks: formData.stocks.map(s => ({
          branchId: s.branchId,
          stock: parseFloat(s.stock || 0),
          minStock: s.minStock ? parseFloat(s.minStock) : null
        })),
        barcode: formData.barcode.trim() || null,
        weight: formData.weight ? parseFloat(formData.weight) : null,
        requiresOwnBox: formData.requiresOwnBox || false,
        claveSat: formData.claveSat || null,
        claveUnidad: formData.claveUnidad || null,
        ...(mode === 'create'
          ? (allImageUrls.length > 0 ? { imageUrls: allImageUrls } : {})
          : {
            ...(existingImageUrls.length > 0 && { imageUrls: existingImageUrls }),
            ...(uploadedUrls.length > 0 && { newImageUrls: uploadedUrls }),
            ...(deletedImageIds.length > 0 && { deletedImageIds }),
            ...(imageOrder.length > 0 && { imageOrder }),
          }
        ),
        // Características
        yearIds: formData.yearIds,
        brandIds: formData.brandIds,
        modelIds: formData.modelIds,
        colorIds: formData.colorIds,
        sizeIds: formData.sizeIds,
      };

      const url = mode === 'create' ? '/api/products' : `/api/products/${productId}`;
      const method = mode === 'create' ? 'POST' : 'PUT';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al guardar producto');
      }

      // Disparar evento para que el POS actualice su catálogo y el uso del plan
      const event = new CustomEvent('productsUpdated');
      window.dispatchEvent(event);
      window.dispatchEvent(new CustomEvent('planUsageUpdate'));

      // Si estamos editando, disparar evento específico con el productId
      if (mode === 'edit' && productId) {
        const productUpdatedEvent = new CustomEvent('productUpdated', {
          detail: { productId }
        });
        window.dispatchEvent(productUpdatedEvent);
      }

      // Mostrar toast de éxito
      showSuccess(
        mode === 'create' ? 'Producto Creado' : 'Producto Actualizado',
        mode === 'create'
          ? 'El producto se ha creado correctamente'
          : 'Los cambios se han guardado correctamente'
      );

      // Disparar evento para que la lista se actualice
      window.dispatchEvent(new CustomEvent('productsUpdated'));
      
      // Volver a la lista
      if (onBack) {
        onBack();
      } else {
        // Usar navegación del contexto si no hay callback
        const pilaActual = navigation.obtenerPilaActual();
        if (pilaActual.length > 1) {
          navigation.navegarAPantalla(pilaActual.length - 2);
        } else {
          navigation.navegarAPantallaPorId('products-list');
        }
      }
    } catch (error) {
      console.error('Error al guardar producto:', error);
      showError('Error al guardar producto', error.message || 'Ocurrió un error inesperado');
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    if (onBack) {
      onBack();
    } else {
      // Usar navegación del contexto si no hay callback
      const pilaActual = navigation.obtenerPilaActual();
      if (pilaActual.length > 1) {
        navigation.navegarAPantalla(pilaActual.length - 2);
      } else {
        navigation.navegarAPantallaPorId('products-list');
      }
    }
  };

  return (
    <div className={styles.container}>
      {/* Header */}
      <div className={styles.header}>
        <button onClick={handleCancel} className={styles.backButton} title="Volver a la lista">
          <ArrowLeft size={20} />
        </button>
        <div className={styles.titleSection}>
          <h1 className={styles.title}>
            {mode === 'create' ? 'Nuevo Producto' : 'Editar Producto'}
          </h1>
          <p className={styles.subtitle}>
            {mode === 'create'
              ? 'Completa la información del nuevo producto'
              : 'Modifica la información del producto'}
          </p>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className={styles.form}>
        {/* Imágenes del Producto */}
        <Card title="Imágenes del Producto" className={styles.card}>
          <div className={styles.imageSection}>
            <MultiImageUpload
              label="Imágenes del Producto"
              value={formData.images}
              onChange={(images) => handleInputChange('images', images)}
              accept="image/jpeg,image/png,image/webp"
              maxSize={5}
              maxImages={8}
              placeholder="Sube imágenes del producto (opcional, máximo 8)"
            />
          </div>
        </Card>

        {/* Información Básica */}
        <Card title="Información Básica" className={styles.card}>
          <div className={styles.formGrid}>
            <div className={styles.formField}>
              <TextInput
                label="SKU"
                value={formData.sku}
                onChange={(value) => handleInputChange('sku', value)}
                error={errors.sku}
                placeholder="Ej: PROD-001"
                required
              />
            </div>

            <div className={styles.formField}>
              <TextInput
                label="Código de Barras"
                value={formData.barcode}
                onChange={(value) => handleInputChange('barcode', value)}
                placeholder="Ej: 7501234567890"
              />
            </div>

            <div className={styles.formFieldFull}>
              <TextInput
                label="Nombre del producto"
                value={formData.name}
                onChange={(value) => handleInputChange('name', value)}
                error={errors.name}
                placeholder="Ej: Laptop Dell Inspiron"
                required
              />
            </div>

            <div className={styles.formFieldFull}>
              <TextArea
                label="Descripción"
                value={formData.description}
                onChange={(value) => handleInputChange('description', value)}
                placeholder="Descripción del producto (opcional)"
                rows={3}
              />
            </div>

            <div className={styles.formFieldFull}>
              <SingleSelectSearch
                label="Categoría"
                value={formData.categoryId}
                onChange={(value) => handleInputChange('categoryId', value)}
                options={categoryOptions}
                placeholder="Buscar categoría..."
                searchKey="label"
                displayKey="label"
                subLabelKey="path"
                badgeKey="badge"
                badgeFormatter={(badge) => badge} // Muestra el badge tal cual
                isLoading={loadingCategory}
                onSearch={handleCategorySearch}
              />
            </div>

            <div className={styles.formField}>
              <NumberInput
                label="Peso (kg)"
                value={formData.weight}
                onChange={(e) => {
                  const value = e?.target?.value ?? e ?? '';
                  // Permitir valores vacíos o números válidos
                  handleInputChange('weight', value);
                }}
                placeholder="0.000"
                step="0.001"
                min="0"
                allowDecimals={true}
                decimals={3}
                formatThousands={false}
              />
            </div>

            <div className={styles.formField}>
              <label className={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  checked={formData.requiresOwnBox}
                  onChange={(e) => handleInputChange('requiresOwnBox', e.target.checked)}
                />
                Requiere caja propia para envío
              </label>
              <p className={styles.helperText} style={{ marginTop: '8px', fontSize: '13px', color: '#6b7280' }}>
                Si está marcado, este producto necesitará su propia caja de envío y generará una guía separada por cada unidad.
              </p>
            </div>

            <div className={styles.formField}>
              <SingleSelectSearch
                label="Clave SAT"
                value={formData.claveSat}
                onChange={(value) => handleInputChange('claveSat', value)}
                options={claveSatOptions}
                placeholder="Buscar Clave SAT..."
                searchKey="label"
                displayKey="label"
                subLabelKey="code"
                showOnlyCodeWhenSelected={true}
                isLoading={loadingClaveSat}
                onSearch={handleClaveSatSearch}
              />
            </div>

            <div className={styles.formField}>
              <SingleSelectSearch
                label="Unidad SAT"
                value={formData.claveUnidad}
                onChange={(value) => handleInputChange('claveUnidad', value)}
                options={claveUnidadOptions}
                placeholder="Buscar Unidad SAT..."
                searchKey="label"
                displayKey="label"
                subLabelKey="code"
                showOnlyCodeWhenSelected={false}
                isLoading={loadingClaveUnidad}
                onSearch={handleClaveUnidadSearch}
              />
            </div>
          </div>
        </Card>

        {/* Costos y Precios */}
        <Card title="Costos y Precios" className={styles.card}>
          <div className={styles.formGrid}>
            <div className={styles.formField}>
              <CurrencyInput
                label="Costo"
                value={formData.cost}
                onChange={(e) => handleInputChange('cost', e.target.value)}
                error={errors.cost}
                required
              />
            </div>

            <div className={styles.formFieldFull}>
              <PriceListSelector
                label="Listas de Precios"
                value={formData.prices}
                onChange={(value) => handleInputChange('prices', value)}
                error={errors.prices}
                required
                multiple={true}
                showPrices={true}
                showMargin={true}
                productPrices={productData?.prices || []}
                cost={parseFloat(formData.cost) || 0}
              />
            </div>


          </div>
        </Card>

        {/* Impuestos */}
        <Card title="Impuestos" className={styles.card}>
          <div className={styles.formGrid}>
            <div className={styles.formFieldFull}>
              <label className={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  checked={formData.hasTax}
                  onChange={(e) => handleInputChange('hasTax', e.target.checked)}
                />
                Cobrar impuestos del producto
              </label>
            </div>

            {formData.hasTax && (
              <>
                <div className={styles.formField}>
                  <label className={styles.selectLabel}>IVA</label>
                  <select
                    className={styles.select}
                    value={formData.ivaRate || ''}
                    onChange={(e) => handleInputChange('ivaRate', e.target.value)}
                  >
                    <option value="0.16">16%</option>
                    <option value="0.08">8%</option>
                    <option value="0">Exento</option>
                  </select>
                  {errors.ivaRate && <span className={styles.errorText}>{errors.ivaRate}</span>}
                </div>

                <div className={styles.formField}>
                  <label className={styles.selectLabel}>IEPS</label>
                  <select
                    className={styles.select}
                    value={formData.iepsRate || ''}
                    onChange={(e) => handleInputChange('iepsRate', e.target.value || null)}
                  >
                    <option value="">No aplica</option>
                    <option value="1.60">160%</option>
                    <option value="0.53">53%</option>
                    <option value="0.50">50%</option>
                    <option value="0.304">30.4%</option>
                    <option value="0.30">30%</option>
                    <option value="0.265">26.5%</option>
                    <option value="0.25">25%</option>
                    <option value="0.09">9%</option>
                    <option value="0.08">8%</option>
                    <option value="0.07">7%</option>
                    <option value="0.06">6%</option>
                    <option value="0.03">3%</option>
                  </select>
                </div>
              </>
            )}
          </div>
        </Card>

        {/* Inventario */}
        <Card title="Stock por Sucursal" className={styles.card}>
          <div className={styles.formGrid}>
            <div className={styles.formFieldFull}>
              <StockByBranch
                label="Stock por Sucursal"
                value={formData.stocks}
                onChange={(value) => handleInputChange('stocks', value)}
                error={errors.stocks}
                showMinStock={true}
              />
            </div>
          </div>
        </Card>

        {/* Características */}
        <Card title="Características del Producto" className={styles.card}>
          <div className={styles.formGrid}>
            <div className={styles.formFieldFull}>
              <MultiSelect
                label="Años"
                value={formData.yearIds}
                onChange={(value) => handleInputChange('yearIds', value)}
                options={years}
                placeholder="Selecciona uno o más años"
                isLoading={loadingCharacteristics}
              />
            </div>

            <div className={styles.formFieldFull}>
              <MultiSelect
                label="Marcas"
                value={formData.brandIds}
                onChange={(value) => handleInputChange('brandIds', value)}
                options={getValidBrands()}
                placeholder="Selecciona una o más marcas"
                isLoading={loadingCharacteristics}
              />
            </div>

            <div className={styles.formFieldFull}>
              <MultiSelect
                label="Modelos"
                value={formData.modelIds}
                onChange={(value) => handleInputChange('modelIds', value)}
                options={filteredModels}
                placeholder={
                  formData.brandIds.length === 0
                    ? 'Primero selecciona una marca'
                    : 'Selecciona uno o más modelos'
                }
                isLoading={loadingCharacteristics}
                disabled={formData.brandIds.length === 0}
              />
            </div>

            <div className={styles.formField}>
              <MultiSelect
                label="Colores"
                value={formData.colorIds}
                onChange={(value) => handleInputChange('colorIds', value)}
                options={colors}
                placeholder="Selecciona uno o más colores"
                isLoading={loadingCharacteristics}
              />
            </div>

            <div className={styles.formField}>
              <MultiSelect
                label="Tallas/Medidas"
                value={formData.sizeIds}
                onChange={(value) => handleInputChange('sizeIds', value)}
                options={sizes}
                placeholder="Selecciona una o más tallas"
                isLoading={loadingCharacteristics}
              />
            </div>
          </div>
        </Card>

        {/* Configuración de Catálogo en Línea */}
        <Card title="Catálogo en Línea" className={styles.card}>
          <div className={styles.formGrid}>
            <div className={styles.formFieldFull}>
              <label className={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  checked={formData.includeOnline}
                  onChange={(e) => handleInputChange('includeOnline', e.target.checked)}
                />
                Incluir en catálogo en línea
              </label>
              <p className={styles.helpText}>
                Este producto será visible en tu catálogo público si está activado
              </p>
            </div>

            <div className={styles.formFieldFull}>
              <label className={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  checked={formData.isActive}
                  onChange={(e) => handleInputChange('isActive', e.target.checked)}
                />
                Producto activo
              </label>
              <p className={styles.helpText}>
                Los productos inactivos no aparecen en el POS ni en el catálogo
              </p>
            </div>
          </div>
        </Card>

        {/* Actions */}
        <div className={styles.actions}>
          <Button type="button" variant="outline" onClick={handleCancel} disabled={loading}>
            <X size={16} />
            Cancelar
          </Button>

          <Button type="submit" variant="primary" disabled={loading}>
            <Save size={16} />
            {loading ? 'Guardando...' : mode === 'create' ? 'Crear Producto' : 'Guardar Cambios'}
          </Button>
        </div>
      </form>
    </div>
  );
};

export default ProductForm;
