'use client';

import React, { useState, useEffect } from 'react';
import { Calendar, Tag, Box, Palette, Ruler, ArrowLeft, FolderTree } from 'lucide-react';
import PermissionGate from '../../UI/PermissionGate/PermissionGate';
import ConfirmDialog from '../../UI/ConfirmDialog/ConfirmDialog';
import useCharacteristics from '../../../hooks/useCharacteristics';
import { useCategoryTree } from '../../../hooks/useCategoryTree';
import { usePermissions } from '../../../hooks/usePermissions';
import EntityList from '../../EntityList/EntityList';
import YearForm from './YearForm';
import BrandForm from './BrandForm';
import ModelForm from './ModelForm';
import ColorForm from './ColorForm';
import SizeForm from './SizeForm';
import CategoriesList from '../Categories/CategoriesList';
import { SkeletonLine, SkeletonCircle } from '../../UI/Skeleton/Skeleton';
import styles from './CharacteristicsMain.module.css';

const CharacteristicsMain = () => {
  const { hasPermission } = usePermissions();
  const [activeScreen, setActiveScreen] = useState('overview');
  const [formData, setFormData] = useState({
    type: null,
    mode: 'create',
    data: null
  });
  const [confirmDialog, setConfirmDialog] = useState({
    open: false,
    title: '',
    message: '',
    item: null,
    type: null
  });
  const {
    loading,
    error,
    years,
    brands,
    models,
    colors,
    sizes,
    fetchYears,
    fetchBrands,
    fetchModels,
    fetchColors,
    fetchSizes,
    createYear,
    createBrand,
    createModel,
    createColor,
    createSize,
    updateYear,
    updateBrand,
    updateModel,
    updateColor,
    updateSize,
    deleteYear,
    deleteBrand,
    deleteModel,
    deleteColor,
    deleteSize
  } = useCharacteristics();

  const { categories, loadRootCategories, loading: categoriesLoading } = useCategoryTree();

  // Cargar datos al montar el componente
  useEffect(() => {
    fetchYears();
    fetchBrands();
    fetchModels();
    fetchColors();
    fetchSizes();
    loadRootCategories();
  }, [fetchYears, fetchBrands, fetchModels, fetchColors, fetchSizes, loadRootCategories]);

  // Escuchar eventos para navegar a una pantalla específica
  useEffect(() => {
    const handleNavigateToScreen = (event) => {
      const { screenId } = event.detail;
      if (screenId && ['overview', 'categories', 'years', 'brands', 'models', 'colors', 'sizes'].includes(screenId)) {
        setActiveScreen(screenId);
      }
    };

    window.addEventListener('navigateToCharacteristicsScreen', handleNavigateToScreen);

    return () => {
      window.removeEventListener('navigateToCharacteristicsScreen', handleNavigateToScreen);
    };
  }, []);

  const menuOptions = [
    {
      id: 'categories',
      title: 'Categorías',
      icon: <FolderTree size={24} />,
      description: 'Gestión de categorías de productos',
      count: categories.length,
      color: 'primary'
    },
    {
      id: 'years',
      title: 'Años',
      icon: <Calendar size={24} />,
      description: 'Gestión de años de productos',
      count: years.length,
      color: 'secondary'
    },
    {
      id: 'brands',
      title: 'Marcas',
      icon: <Tag size={24} />,
      description: 'Gestión de marcas de productos',
      count: brands.length,
      color: 'success'
    },
    {
      id: 'models',
      title: 'Modelos',
      icon: <Box size={24} />,
      description: 'Gestión de modelos de productos',
      count: models.length,
      color: 'warning'
    },
    {
      id: 'colors',
      title: 'Colores',
      icon: <Palette size={24} />,
      description: 'Gestión de colores de productos',
      count: colors.length,
      color: 'info'
    },
    {
      id: 'sizes',
      title: 'Medidas',
      icon: <Ruler size={24} />,
      description: 'Gestión de medidas de productos',
      count: sizes.length,
      color: 'accent'
    }
  ];


  const handleCardClick = (screenId) => {
    setActiveScreen(screenId);
  };

  const handleFormNavigation = (type, mode = 'create', data = null) => {
    // Verificar permisos según el tipo de característica
    const permission = mode === 'create' ? 'CHARACTERISTICS_CREATE' : 'CHARACTERISTICS_EDIT';

    if (!hasPermission(permission)) {
      const action = mode === 'create' ? 'crear' : 'editar';
      const characteristicType = type === 'year' ? 'años' :
        type === 'brand' ? 'marcas' :
          type === 'model' ? 'modelos' :
            type === 'color' ? 'colores' : 'medidas';

      if (window.uiAlert?.warning) {
        window.uiAlert.warning('Sin permisos', `No tienes permiso para ${action} ${characteristicType}.`);
      }
      return;
    }

    setFormData({ type, mode, data });
    setActiveScreen('form');
  };

  const handleFormSave = async (saveData) => {
    try {
      if (formData.mode === 'create') {
        switch (formData.type) {
          case 'year':
            await createYear(saveData);
            break;
          case 'brand':
            await createBrand(saveData);
            break;
          case 'model':
            await createModel(saveData);
            break;
          case 'color':
            await createColor(saveData);
            break;
          case 'size':
            await createSize(saveData);
            break;
        }
      } else {
        switch (formData.type) {
          case 'year':
            await updateYear(formData.data.id, saveData);
            break;
          case 'brand':
            await updateBrand(formData.data.id, saveData);
            break;
          case 'model':
            await updateModel(formData.data.id, saveData);
            break;
          case 'color':
            await updateColor(formData.data.id, saveData);
            break;
          case 'size':
            await updateSize(formData.data.id, saveData);
            break;
        }
      }
      // Regresar a la lista después de guardar
      setActiveScreen(formData.type + 's');
      setFormData({ type: null, mode: 'create', data: null });
    } catch (error) {
      console.error('Error saving:', error);
      throw error;
    }
  };

  const handleFormCancel = () => {
    // Regresar a la lista correspondiente
    setActiveScreen(formData.type + 's');
    setFormData({ type: null, mode: 'create', data: null });
  };

  const handleDeleteClick = (item, type) => {
    if (!hasPermission('CHARACTERISTICS_DELETE')) {
      if (window.uiAlert?.warning) {
        window.uiAlert.warning('Sin permisos', 'No tienes permiso para eliminar características.');
      }
      return;
    }

    const messages = {
      year: {
        title: 'Eliminar Año',
        message: `¿Está seguro de eliminar el año ${item.value}? Se desvincularán automáticamente todas las marcas, modelos y productos asociados.`
      },
      brand: {
        title: 'Eliminar Marca',
        message: `¿Está seguro de eliminar la marca ${item.name}? Se desvincularán automáticamente todos los años, modelos y productos asociados.`
      },
      model: {
        title: 'Eliminar Modelo',
        message: `¿Está seguro de eliminar el modelo ${item.name}? Se desvincularán automáticamente todos los años y productos asociados.`
      },
      color: {
        title: 'Eliminar Color',
        message: `¿Está seguro de eliminar el color ${item.name}? Se desvincularán automáticamente todos los productos asociados.`
      },
      size: {
        title: 'Eliminar Medida',
        message: `¿Está seguro de eliminar la medida ${item.name}? Se desvincularán automáticamente todos los productos asociados.`
      }
    };

    setConfirmDialog({
      open: true,
      title: messages[type].title,
      message: messages[type].message,
      item,
      type
    });
  };

  const handleConfirmDelete = async () => {
    try {
      const { item, type } = confirmDialog;

      switch (type) {
        case 'year':
          await deleteYear(item.id);
          break;
        case 'brand':
          await deleteBrand(item.id);
          break;
        case 'model':
          await deleteModel(item.id);
          break;
        case 'color':
          await deleteColor(item.id);
          break;
        case 'size':
          await deleteSize(item.id);
          break;
      }

      // Si llegamos aquí, la eliminación fue exitosa
      setConfirmDialog({
        open: false,
        title: '',
        message: '',
        item: null,
        type: null
      });
    } catch (error) {
      console.error('Error deleting item:', error);

      // Mostrar notificación emergente sin reemplazar la lista
      showNotification(error.message || 'Error al eliminar el elemento', 'error');

      // Cerrar el diálogo de confirmación
      setConfirmDialog({
        open: false,
        title: '',
        message: '',
        item: null,
        type: null
      });
    }
  };

  const handleCancelDelete = () => {
    setConfirmDialog({
      open: false,
      title: '',
      message: '',
      item: null,
      type: null
    });
  };

  // Función para mostrar notificación emergente
  const showNotification = (message, type = 'error') => {
    // Crear elemento de notificación
    const notification = document.createElement('div');
    notification.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      background: ${type === 'error' ? '#dc2626' : '#059669'};
      color: white;
      padding: 16px 20px;
      border-radius: 12px;
      box-shadow: 0 8px 25px rgba(0, 0, 0, 0.15);
      z-index: 10000;
      max-width: 450px;
      font-size: 14px;
      line-height: 1.5;
      font-weight: 500;
      border-left: 4px solid ${type === 'error' ? '#b91c1c' : '#047857'};
      animation: slideInRight 0.3s ease-out;
      word-wrap: break-word;
    `;

    // Agregar estilos de animación
    const style = document.createElement('style');
    style.textContent = `
      @keyframes slideInRight {
        from {
          transform: translateX(100%);
          opacity: 0;
        }
        to {
          transform: translateX(0);
          opacity: 1;
        }
      }
      @keyframes slideOutRight {
        from {
          transform: translateX(0);
          opacity: 1;
        }
        to {
          transform: translateX(100%);
          opacity: 0;
        }
      }
    `;
    document.head.appendChild(style);

    notification.textContent = message;
    document.body.appendChild(notification);

    // Remover después de 6 segundos con animación
    setTimeout(() => {
      if (notification.parentNode) {
        notification.style.animation = 'slideOutRight 0.3s ease-in';
        setTimeout(() => {
          if (notification.parentNode) {
            notification.parentNode.removeChild(notification);
          }
        }, 300);
      }
    }, 6000);
  };

  const renderOverview = () => {
    // Si está cargando características o categorías, mostrar skeleton
    if (loading || categoriesLoading) {
      return (
        <div className={styles.overview}>
          <div className={styles.overviewHeader}>
            <SkeletonLine width="300px" height="32px" style={{ margin: '0 auto 12px' }} />
            <SkeletonLine width="500px" height="20px" style={{ margin: '0 auto' }} />
          </div>

          {/* Cards Grid Skeleton */}
          <div className={styles.cardsGrid}>
            {Array.from({ length: 6 }).map((_, index) => (
              <div
                key={index}
                className={styles.card}
                style={{ cursor: 'default', pointerEvents: 'none' }}
              >
                <SkeletonCircle size="60px" />
                <div className={styles.cardContent}>
                  <SkeletonLine width="120px" height="24px" style={{ marginBottom: '8px' }} />
                  <SkeletonLine width="200px" height="16px" style={{ marginBottom: '8px' }} />
                  <SkeletonLine width="100px" height="20px" />
                </div>
                <SkeletonLine width="24px" height="24px" />
              </div>
            ))}
          </div>
        </div>
      );
    }

    return (
      <div className={styles.overview}>
        <div className={styles.overviewHeader}>
          <h2 className={styles.overviewTitle}>Gestión de Características</h2>
          <p className={styles.overviewSubtitle}>
            Gestiona las características de tus productos: años, marcas, modelos, colores y medidas
          </p>
        </div>

        {/* Cards Grid */}
        <div className={styles.cardsGrid}>
          {menuOptions.map((option) => (
            <div
              key={option.id}
              className={`${styles.card} ${styles[`card${option.color.charAt(0).toUpperCase() + option.color.slice(1)}`]}`}
              onClick={() => handleCardClick(option.id)}
            >
              <div className={styles.cardIcon}>
                {option.icon}
              </div>
              <div className={styles.cardContent}>
                <h3 className={styles.cardTitle}>{option.title}</h3>
                <p className={styles.cardDescription}>{option.description}</p>
                <div className={styles.cardCount}>
                  {option.count} {option.count === 1 ? 'elemento' : 'elementos'}
                </div>
              </div>
              <div className={styles.cardArrow}>
                →
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderForm = () => {
    const commonProps = {
      onSave: handleFormSave,
      onCancel: handleFormCancel,
      initialData: formData.data,
      mode: formData.mode
    };

    switch (formData.type) {
      case 'year':
        return (
          <YearForm
            {...commonProps}
            brands={brands}
            models={models}
          />
        );
      case 'brand':
        return (
          <BrandForm
            {...commonProps}
            years={years}
            models={models}
          />
        );
      case 'model':
        return (
          <ModelForm
            {...commonProps}
            brands={brands}
            years={years}
          />
        );
      case 'color':
        return <ColorForm {...commonProps} />;
      case 'size':
        return <SizeForm {...commonProps} />;
      default:
        return null;
    }
  };

  const renderActiveScreen = () => {
    if (activeScreen === 'form') {
      return renderForm();
    }

    const backButton = (
      <button
        className={styles.backButton}
        onClick={() => setActiveScreen('overview')}
      >
        <ArrowLeft size={16} />
        Volver a Características
      </button>
    );

    switch (activeScreen) {
      case 'categories':
        return (
          <PermissionGate permission="CATEGORIES_VIEW">
            <div className={styles.listContainer}>
              {backButton}
              <div className={styles.listHeader}>
                <FolderTree size={24} />
                <h2>Gestión de Categorías</h2>
              </div>
              <CategoriesList />
            </div>
          </PermissionGate>
        );
      case 'years':
        return (
          <PermissionGate permission="CHARACTERISTICS_VIEW">
            <div className={styles.listContainer}>
              {backButton}
              <div className={styles.listHeader}>
                <Calendar size={24} />
                <h2>Gestión de Años</h2>
              </div>
              <EntityList
                items={years}
                loading={loading}
                columns={[
                  { key: 'value', label: 'Año' },
                  {
                    key: 'brandsCount', label: 'Marcas', render: (value) => (
                      <span className={styles.badge}>{value}</span>
                    )
                  },
                  {
                    key: 'modelsCount', label: 'Modelos', render: (value) => (
                      <span className={styles.badge}>{value}</span>
                    )
                  },
                  {
                    key: 'productsCount', label: 'Productos', render: (value) => (
                      <span className={styles.badge}>{value}</span>
                    )
                  }
                ]}
                onAdd={() => handleFormNavigation('year', 'create')}
                onEdit={(item) => handleFormNavigation('year', 'edit', item)}
                onDelete={(item) => handleDeleteClick(item, 'year')}
                emptyMessage="No hay años registrados"
                addButtonText="Agregar Año"
                renderItem={(item) => (
                  <div className={styles.itemContainer}>
                    <div className={styles.itemMain}>
                      <div className={styles.itemInfo}>
                        <div className={styles.itemName}>
                          {item.value}
                        </div>
                        <div className={styles.itemMeta}>
                          <span className={styles.itemMetaItem}>
                            <Tag size={14} />
                            {item.brandsCount} marcas
                          </span>
                          <span className={styles.itemMetaItem}>
                            <Box size={14} />
                            {item.modelsCount} modelos
                          </span>
                          <span className={styles.itemMetaItem}>
                            Productos: {item.productsCount}
                          </span>
                        </div>
                      </div>
                    </div>
                    {item.relatedBrands && item.relatedBrands.length > 0 && (
                      <div className={styles.relationsPreview}>
                        {item.relatedBrands.slice(0, 4).map(brand => (
                          <span key={brand.id} className={styles.relationTag}>
                            {brand.name}
                          </span>
                        ))}
                        {item.relatedBrands.length > 4 && (
                          <span className={styles.moreRelations}>
                            +{item.relatedBrands.length - 4} más
                          </span>
                        )}
                      </div>
                    )}
                    {item.relatedModels && item.relatedModels.length > 0 && (
                      <div className={styles.relationsPreview}>
                        <span className={styles.relationLabel}>Modelos:</span>
                        {item.relatedModels.slice(0, 3).map(model => (
                          <span key={model.id} className={styles.relationTag}>
                            {model.name} ({model.brand?.name})
                          </span>
                        ))}
                        {item.relatedModels.length > 3 && (
                          <span className={styles.moreRelations}>
                            +{item.relatedModels.length - 3} más
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                )}
              />
            </div>
          </PermissionGate>
        );
      case 'brands':
        return (
          <PermissionGate permission="CHARACTERISTICS_VIEW">
            <div className={styles.listContainer}>
              {backButton}
              <div className={styles.listHeader}>
                <Tag size={24} />
                <h2>Gestión de Marcas</h2>
              </div>
              <EntityList
                items={brands}
                loading={loading}
                columns={[
                  { key: 'name', label: 'Marca' },
                  {
                    key: 'modelsCount', label: 'Modelos', render: (value) => (
                      <span className={styles.badge}>{value}</span>
                    )
                  },
                  {
                    key: 'productsCount', label: 'Productos', render: (value) => (
                      <span className={styles.badge}>{value}</span>
                    )
                  }
                ]}
                onAdd={() => handleFormNavigation('brand', 'create')}
                onEdit={(item) => handleFormNavigation('brand', 'edit', item)}
                onDelete={(item) => handleDeleteClick(item, 'brand')}
                emptyMessage="No hay marcas registradas"
                addButtonText="Agregar Marca"
                renderItem={(item) => (
                  <div className={styles.itemContainer}>
                    <div className={styles.itemMain}>
                      <div className={styles.itemInfo}>
                        <div className={styles.itemName}>
                          {item.name}
                        </div>
                        <div className={styles.itemMeta}>
                          <span className={styles.itemMetaItem}>
                            <Box size={14} />
                            {item.modelsCount} modelos
                          </span>
                          <span className={styles.itemMetaItem}>
                            <Calendar size={14} />
                            {item.yearsCount} años
                          </span>
                          <span className={styles.itemMetaItem}>
                            Productos: {item.productsCount}
                          </span>
                        </div>
                      </div>
                    </div>
                    {item.relatedYears && item.relatedYears.length > 0 && (
                      <div className={styles.relationsPreview}>
                        <span className={styles.relationLabel}>Años:</span>
                        {item.relatedYears.slice(0, 4).map(year => (
                          <span key={year.id} className={styles.relationTag}>
                            {year.value}
                          </span>
                        ))}
                        {item.relatedYears.length > 4 && (
                          <span className={styles.moreRelations}>
                            +{item.relatedYears.length - 4} más
                          </span>
                        )}
                      </div>
                    )}
                    {item.relatedModels && item.relatedModels.length > 0 && (
                      <div className={styles.relationsPreview}>
                        <span className={styles.relationLabel}>Modelos:</span>
                        {item.relatedModels.slice(0, 3).map(model => (
                          <span key={model.id} className={styles.relationTag}>
                            {model.name}
                          </span>
                        ))}
                        {item.relatedModels.length > 3 && (
                          <span className={styles.moreRelations}>
                            +{item.relatedModels.length - 3} más
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                )}
              />
            </div>
          </PermissionGate>
        );
      case 'models':
        return (
          <PermissionGate permission="CHARACTERISTICS_VIEW">
            <div className={styles.listContainer}>
              {backButton}
              <div className={styles.listHeader}>
                <Box size={24} />
                <h2>Gestión de Modelos</h2>
              </div>
              <EntityList
                items={models}
                loading={loading}
                columns={[
                  { key: 'name', label: 'Modelo' },
                  { key: 'brand.name', label: 'Marca' },
                  {
                    key: 'productsCount', label: 'Productos', render: (value) => (
                      <span className={styles.badge}>{value}</span>
                    )
                  }
                ]}
                onAdd={() => handleFormNavigation('model', 'create')}
                onEdit={(item) => handleFormNavigation('model', 'edit', item)}
                onDelete={(item) => handleDeleteClick(item, 'model')}
                emptyMessage="No hay modelos registrados"
                addButtonText="Agregar Modelo"
                renderItem={(item) => (
                  <div className={styles.itemContainer}>
                    <div className={styles.itemMain}>
                      <div className={styles.itemInfo}>
                        <div className={styles.itemName}>
                          {item.name}
                        </div>
                        <div className={styles.itemMeta}>
                          <span className={styles.itemMetaItem}>
                            <Tag size={14} />
                            {item.brand?.name || 'Sin marca'}
                          </span>
                          <span className={styles.itemMetaItem}>
                            <Calendar size={14} />
                            {item.yearsCount} años
                          </span>
                          <span className={styles.itemMetaItem}>
                            Productos: {item.productsCount}
                          </span>
                        </div>
                      </div>
                    </div>
                    {item.relatedYears && item.relatedYears.length > 0 && (
                      <div className={styles.relationsPreview}>
                        <span className={styles.relationLabel}>Años:</span>
                        {item.relatedYears.slice(0, 4).map(year => (
                          <span key={year.id} className={styles.relationTag}>
                            {year.value}
                          </span>
                        ))}
                        {item.relatedYears.length > 4 && (
                          <span className={styles.moreRelations}>
                            +{item.relatedYears.length - 4} más
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                )}
              />
            </div>
          </PermissionGate>
        );
      case 'colors':
        return (
          <PermissionGate permission="CHARACTERISTICS_VIEW">
            <div className={styles.listContainer}>
              {backButton}
              <div className={styles.listHeader}>
                <Palette size={24} />
                <h2>Gestión de Colores</h2>
              </div>
              <EntityList
                items={colors}
                loading={loading}
                columns={[
                  { key: 'name', label: 'Color' },
                  {
                    key: 'productsCount', label: 'Productos', render: (value) => (
                      <span className={styles.badge}>{value}</span>
                    )
                  }
                ]}
                onAdd={() => handleFormNavigation('color', 'create')}
                onEdit={(item) => handleFormNavigation('color', 'edit', item)}
                onDelete={(item) => handleDeleteClick(item, 'color')}
                emptyMessage="No hay colores registrados"
                addButtonText="Agregar Color"
              />
            </div>
          </PermissionGate>
        );
      case 'sizes':
        return (
          <PermissionGate permission="CHARACTERISTICS_VIEW">
            <div className={styles.listContainer}>
              {backButton}
              <div className={styles.listHeader}>
                <Ruler size={24} />
                <h2>Gestión de Medidas</h2>
              </div>
              <EntityList
                items={sizes}
                loading={loading}
                columns={[
                  { key: 'name', label: 'Medida' },
                  {
                    key: 'productsCount', label: 'Productos', render: (value) => (
                      <span className={styles.badge}>{value}</span>
                    )
                  }
                ]}
                onAdd={() => handleFormNavigation('size', 'create')}
                onEdit={(item) => handleFormNavigation('size', 'edit', item)}
                onDelete={(item) => handleDeleteClick(item, 'size')}
                emptyMessage="No hay medidas registradas"
                addButtonText="Agregar Medida"
              />
            </div>
          </PermissionGate>
        );
      default:
        return renderOverview();
    }
  };

  // El loading ahora se maneja dentro de renderOverview y renderActiveScreen
  // Solo mostrar loading general si hay un error de carga inicial

  if (error) {
    return (
      <div className={styles.error}>
        <h3>Error al cargar características</h3>
        <p>{error}</p>
        <button onClick={() => window.location.reload()}>Reintentar</button>
      </div>
    );
  }

  return (
    <PermissionGate permission="CHARACTERISTICS_VIEW">
      <div className={styles.container}>
        {renderActiveScreen()}
        <ConfirmDialog
          open={confirmDialog.open}
          title={confirmDialog.title}
          message={confirmDialog.message}
          onConfirm={handleConfirmDelete}
          onCancel={handleCancelDelete}
          variant="danger"
        />
      </div>
    </PermissionGate>
  );
};

export default CharacteristicsMain;
