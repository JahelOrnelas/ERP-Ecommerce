import React, { useState, useEffect } from 'react';
import { Building2, Package, AlertTriangle } from 'lucide-react';
import styles from './StockByBranch.module.css';

const StockByBranch = ({
  label,
  value = [],
  onChange,
  error,
  placeholder = "Configurar stock por sucursal",
  required = false,
  disabled = false,
  showMinStock = true
}) => {
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);

  // Cargar sucursales disponibles
  useEffect(() => {
    const fetchBranches = async () => {
      try {
        setLoading(true);
        const response = await fetch('/api/branches');
        const data = await response.json();

        if (response.ok) {
          setBranches(data.branches || []);
        } else {
          console.error('Error al cargar sucursales:', data.error);
        }
      } catch (error) {
        console.error('Error al cargar sucursales:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchBranches();
  }, []);

  const handleStockChange = (branchId, field, newValue) => {
    if (disabled) return;

    const newValueArray = [...value];
    const existingIndex = newValueArray.findIndex(item => item.branchId === branchId);

    if (existingIndex >= 0) {
      // Actualizar valor existente
      newValueArray[existingIndex] = {
        ...newValueArray[existingIndex],
        [field]: newValue
      };
    } else {
      // Crear nuevo valor
      newValueArray.push({
        branchId,
        stock: field === 'stock' ? newValue : 0,
        minStock: field === 'minStock' ? newValue : null
      });
    }

    onChange(newValueArray);
  };

  const removeBranchStock = (branchId) => {
    if (disabled) return;

    const newValue = value.filter(item => item.branchId !== branchId);
    onChange(newValue);
  };

  const getBranchStock = (branchId) => {
    return value.find(item => item.branchId === branchId) || { stock: 0, apartado: 0, minStock: null };
  };

  const getStockStatus = (stock, apartado, minStock) => {
    const availableStock = stock - (apartado || 0);
    if (!minStock || minStock <= 0) {
      return availableStock <= 0 ? 'out-of-stock' : 'normal';
    }
    if (availableStock <= 0) return 'out-of-stock';
    if (availableStock <= minStock) return 'low-stock';
    return 'normal';
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'out-of-stock':
        return <AlertTriangle size={16} className={styles.errorIcon} />;
      case 'low-stock':
        return <AlertTriangle size={16} className={styles.warningIcon} />;
      default:
        return <Package size={16} className={styles.normalIcon} />;
    }
  };

  const getStatusText = (status) => {
    switch (status) {
      case 'out-of-stock':
        return 'Sin Stock';
      case 'low-stock':
        return 'Stock Bajo';
      default:
        return 'Stock Normal';
    }
  };

  return (
    <div className={styles.container}>
      {label && (
        <label className={styles.label}>
          {label}
          {required && <span className={styles.required}>*</span>}
        </label>
      )}

      {loading ? (
        <div className={styles.loading}>
          <Package size={20} />
          <span>Cargando sucursales...</span>
        </div>
      ) : branches.length === 0 ? (
        <div className={styles.noBranches}>
          <Building2 size={20} />
          <span>No hay sucursales configuradas</span>
        </div>
      ) : (
        <div className={styles.branchesList}>
          {branches.map((branch) => {
            const branchStock = getBranchStock(branch.id);
            const apartado = branchStock.apartado || 0;
            const availableStock = branchStock.stock - apartado;
            const status = getStockStatus(branchStock.stock, apartado, branchStock.minStock);

            return (
              <div key={branch.id} className={styles.branchItem}>
                <div className={styles.branchHeader}>
                  <div className={styles.branchInfo}>
                    <Building2 size={16} />
                    <span className={styles.branchName}>{branch.name}</span>
                    {branch.isDefault && (
                      <span className={styles.defaultBadge}>Principal</span>
                    )}
                  </div>
                  <div className={styles.stockStatus}>
                    {getStatusIcon(status)}
                    <span className={`${styles.statusText} ${styles[status]}`}>
                      {getStatusText(status)}
                    </span>
                  </div>
                </div>

                <div className={styles.stockInputs}>
                  <div className={styles.inputGroup}>
                    <label className={styles.inputLabel}>Stock Actual</label>
                    <input
                      type="number"
                      step="0.001"
                      min={apartado}
                      value={branchStock.stock}
                      onChange={(e) => {
                        const newStock = parseFloat(e.target.value) || 0;
                        if (newStock < apartado) {
                          alert(`El stock no puede ser menor que la cantidad apartada (${apartado}).`);
                          return;
                        }
                        handleStockChange(branch.id, 'stock', newStock);
                      }}
                      className={styles.stockInput}
                      placeholder="0"
                      disabled={disabled}
                    />
                    {apartado > 0 && (
                      <span className={styles.helperText} style={{ fontSize: '0.75rem', color: '#666', marginTop: '4px' }}>
                        Apartado: {apartado} | Disponible: {availableStock.toFixed(3)}
                      </span>
                    )}
                  </div>

                  {showMinStock && (
                    <div className={styles.inputGroup}>
                      <label className={styles.inputLabel}>Stock Mínimo</label>
                      <input
                        type="number"
                        step="0.001"
                        min="0"
                        value={branchStock.minStock || ''}
                        onChange={(e) => handleStockChange(branch.id, 'minStock', e.target.value ? parseFloat(e.target.value) : null)}
                        className={styles.stockInput}
                        placeholder="0"
                        disabled={disabled}
                      />
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => removeBranchStock(branch.id)}
                    className={styles.removeButton}
                    disabled={disabled || branch.isDefault}
                    title={branch.isDefault ? 'No se puede remover la sucursal principal' : 'Remover configuración'}
                  >
                    ×
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {error && <span className={styles.errorText}>{error}</span>}
    </div>
  );
};

export default StockByBranch;
