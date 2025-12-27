import React, { useState, useEffect } from 'react';
import { DollarSign, Edit, Trash2, ToggleLeft, ToggleRight, Star } from 'lucide-react';
import EntityList from '../../EntityList/EntityList';
import ConfirmDialog from '../../UI/ConfirmDialog/ConfirmDialog';
import PermissionGate from '../../UI/PermissionGate/PermissionGate';
import { usePermissions } from '../../../hooks/usePermissions';
import styles from './PriceListsSettings.module.css';

const PriceListsSettings = ({ onNavigateToForm }) => {
  const [priceLists, setPriceLists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const { canAccess } = usePermissions();

  // Estados para diálogos de confirmación
  const [confirmDialog, setConfirmDialog] = useState({
    open: false,
    type: null, // 'delete' o 'toggle'
    priceList: null,
    loading: false
  });

  // Cargar listas de precios al montar el componente
  useEffect(() => {
    loadPriceLists();
  }, []);

  const loadPriceLists = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/price-lists');
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al cargar listas de precios');
      }

      setPriceLists(data.priceLists || []);
    } catch (err) {
      console.error('Error al cargar listas de precios:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    if (!canAccess('PRICE_LISTS', 'CREATE')) {
      return;
    }

    if (onNavigateToForm) {
      onNavigateToForm('price-list-form', {
        title: 'Nueva Lista de Precios',
        mode: 'create'
      });
    }
  };

  const handleEdit = (priceList) => {
    if (!canAccess('PRICE_LISTS', 'EDIT')) {
      return;
    }

    if (onNavigateToForm) {
      onNavigateToForm('price-list-form', {
        title: 'Editar Lista de Precios',
        mode: 'edit',
        priceListId: priceList.id,
        priceListData: priceList
      });
    }
  };

  const handleDelete = (priceList) => {
    console.log('Delete clicked for:', priceList.name);
    console.log('Can access DELETE:', canAccess('PRICE_LISTS', 'DELETE'));

    if (!canAccess('PRICE_LISTS', 'DELETE')) {
      console.log('No permission to delete');
      return;
    }

    console.log('Opening delete dialog');
    setConfirmDialog({
      open: true,
      type: 'delete',
      priceList,
      loading: false
    });
  };

  const handleToggleStatus = (priceList) => {
    console.log('Toggle clicked for:', priceList.name);
    console.log('Can access EDIT:', canAccess('PRICE_LISTS', 'EDIT'));
    console.log('Is default:', priceList.isDefault);

    if (!canAccess('PRICE_LISTS', 'EDIT')) {
      console.log('No permission to edit');
      return;
    }

    if (priceList.isDefault) {
      console.log('Cannot toggle default price list');
      return;
    }

    console.log('Opening toggle dialog');
    setConfirmDialog({
      open: true,
      type: 'toggle',
      priceList,
      loading: false
    });
  };

  const confirmAction = async () => {
    const { type, priceList, loading: dialogLoading } = confirmDialog;

    if (dialogLoading) return;

    setConfirmDialog(prev => ({ ...prev, loading: true }));

    try {
      if (type === 'delete') {
        const response = await fetch(`/api/price-lists/${priceList.id}`, {
          method: 'DELETE',
        });

        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.error || 'Error al eliminar lista de precios');
        }

        // Recargar la lista
        await loadPriceLists();
      } else if (type === 'toggle') {
        console.log('Toggling status for:', priceList.id, 'from', priceList.isActive, 'to', !priceList.isActive);

        const response = await fetch(`/api/price-lists/${priceList.id}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            isActive: !priceList.isActive
          }),
        });

        console.log('Toggle response status:', response.status);

        if (!response.ok) {
          const data = await response.json();
          console.error('Toggle error:', data);
          throw new Error(data.error || 'Error al cambiar estado');
        }

        const result = await response.json();
        console.log('Toggle result:', result);

        // Recargar la lista
        await loadPriceLists();
      }
    } catch (error) {
      console.error(`Error al ${type === 'delete' ? 'eliminar' : 'cambiar estado de'} lista de precios:`, error);
      alert(error.message);
    } finally {
      setConfirmDialog({
        open: false,
        type: null,
        priceList: null,
        loading: false
      });
    }
  };

  const cancelConfirm = () => {
    setConfirmDialog({
      open: false,
      type: null,
      priceList: null,
      loading: false
    });
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('es-ES', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getStatusBadge = (isActive) => {
    return (
      <span className={`${styles.statusBadge} ${isActive ? styles.active : styles.inactive}`}>
        {isActive ? 'Activa' : 'Inactiva'}
      </span>
    );
  };

  const getDefaultBadge = (isDefault) => {
    if (!isDefault) return null;

    return (
      <span className={styles.defaultBadge}>
        <Star size={12} />
        Por Defecto
      </span>
    );
  };

  const renderPriceListItem = (priceList) => (
    <div className={styles.priceListItem}>
      <div className={styles.priceListMain}>
        <div className={styles.priceListInfo}>
          <div className={styles.priceListName}>
            {priceList.name}
            {getDefaultBadge(priceList.isDefault)}
            {getStatusBadge(priceList.isActive)}
          </div>
          <div className={styles.priceListMeta}>
            <span className={styles.priceListMetaItem}>
              Creada: {formatDate(priceList.createdAt)}
            </span>
          </div>
        </div>
        <div className={styles.actions}>
          <PermissionGate permission="PRICE_LISTS_EDIT">
            <button
              onClick={() => handleEdit(priceList)}
              className={styles.actionButton}
              title="Editar lista de precios"
            >
              <Edit size={16} />
            </button>
          </PermissionGate>

          <PermissionGate permission="PRICE_LISTS_EDIT">
            <button
              onClick={() => handleToggleStatus(priceList)}
              className={styles.actionButton}
              disabled={priceList.isDefault}
              title={priceList.isDefault ? 'No se puede desactivar la lista por defecto' : (priceList.isActive ? 'Desactivar' : 'Activar')}
            >
              {priceList.isActive ? (
                <ToggleRight size={16} className={styles.activeIcon} />
              ) : (
                <ToggleLeft size={16} className={styles.inactiveIcon} />
              )}
            </button>
          </PermissionGate>

          <PermissionGate permission="PRICE_LISTS_DELETE">
            <button
              onClick={() => handleDelete(priceList)}
              className={styles.actionButton}
              disabled={priceList.isDefault}
              title={priceList.isDefault ? 'No se puede eliminar la lista por defecto' : 'Eliminar lista de precios'}
            >
              <Trash2 size={16} />
            </button>
          </PermissionGate>
        </div>
      </div>
    </div>
  );

  return (
    <div className={styles.container}>
      <EntityList
        title="Listas de Precios"
        subtitle="Gestiona las listas de precios para tus productos"
        items={priceLists}
        renderItem={renderPriceListItem}
        loading={loading}
        onAdd={handleAdd}
        addButtonText="Nueva Lista de Precios"
        emptyMessage="No hay listas de precios configuradas"
        searchPlaceholder="Buscar listas de precios..."
        enableAdd={canAccess('PRICE_LISTS', 'CREATE')}
      />

      <ConfirmDialog
        open={confirmDialog.open}
        onCancel={cancelConfirm}
        onConfirm={confirmAction}
        loading={confirmDialog.loading}
        title={
          confirmDialog.type === 'delete'
            ? 'Eliminar Lista de Precios'
            : confirmDialog.type === 'toggle'
              ? confirmDialog.priceList?.isActive
                ? 'Desactivar Lista de Precios'
                : 'Activar Lista de Precios'
              : 'Confirmar Acción'
        }
        message={
          confirmDialog.type === 'delete'
            ? `¿Estás seguro de que quieres eliminar la lista de precios "${confirmDialog.priceList?.name}"? Esta acción no se puede deshacer.`
            : confirmDialog.type === 'toggle'
              ? confirmDialog.priceList?.isActive
                ? `¿Estás seguro de que quieres desactivar la lista de precios "${confirmDialog.priceList?.name}"? Los productos que usen esta lista no estarán disponibles.`
                : `¿Estás seguro de que quieres activar la lista de precios "${confirmDialog.priceList?.name}"?`
              : '¿Estás seguro de que quieres realizar esta acción?'
        }
        confirmText={
          confirmDialog.type === 'delete'
            ? 'Eliminar'
            : confirmDialog.type === 'toggle'
              ? confirmDialog.priceList?.isActive
                ? 'Desactivar'
                : 'Activar'
              : 'Confirmar'
        }
        cancelText="Cancelar"
        variant={confirmDialog.type === 'delete' ? 'danger' : 'primary'}
      />
    </div>
  );
};

export default PriceListsSettings;
