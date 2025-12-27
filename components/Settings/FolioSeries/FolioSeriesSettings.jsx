'use client';

import React, { useState, useEffect } from 'react';
import { Hash, Plus, Edit2, RotateCcw, Power, Trash2, Star, ShoppingCart, FileText, Receipt, Package } from 'lucide-react';
import { useFolioSeries } from '../../../hooks/useFolioSeries';
import { useUser } from '../../../contexts/UserContext';
import Select from '../../UI/Select/Select';
import Tooltip from '../../UI/Tooltip/Tooltip';
import FolioSeriesForm from './FolioSeriesForm';
import ResetConsecutiveModal from './ResetConsecutiveModal';
import styles from './FolioSeriesSettings.module.css';

const FolioSeriesSettings = () => {
  const { user } = useUser();
  const [activeModule, setActiveModule] = useState('SALES');
  const [selectedBranchId, setSelectedBranchId] = useState('');
  const [branches, setBranches] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editingSerie, setEditingSerie] = useState(null);
  const [showResetModal, setShowResetModal] = useState(false);
  const [resetingSerie, setResetingSerie] = useState(null);

  const { series, loading, fetchSeries, deleteSerie, setPreferred, toggleActive } = useFolioSeries(activeModule, selectedBranchId);

  // Cargar sucursales
  useEffect(() => {
    const loadBranches = async () => {
      try {
        const response = await fetch('/api/branches');
        const data = await response.json();
        // La API de branches devuelve { branches } directamente, no { success, branches }
        const branchesList = data.branches || data.success ? data.branches : [];
        if (branchesList.length > 0) {
          setBranches(branchesList);
          if (!selectedBranchId) {
            setSelectedBranchId(branchesList[0].id);
          }
        }
      } catch (error) {
        console.error('Error al cargar sucursales:', error);
      }
    };
    loadBranches();
  }, []);

  // Cargar series cuando cambia el módulo o sucursal
  useEffect(() => {
    if (selectedBranchId) {
      fetchSeries();
    }
  }, [activeModule, selectedBranchId, fetchSeries]);

  const modules = [
    { id: 'SALES', name: 'Ventas', icon: <Receipt size={18} /> },
    { id: 'INVOICES', name: 'Facturas', icon: <FileText size={18} /> },
    { id: 'PURCHASES', name: 'Compras', icon: <ShoppingCart size={18} /> },
    { id: 'ORDERS', name: 'Pedidos', icon: <Package size={18} /> }
  ];

  const handleAddSerie = () => {
    setEditingSerie(null);
    setShowForm(true);
  };

  const handleEditSerie = (serie) => {
    setEditingSerie(serie);
    setShowForm(true);
  };

  const handleCloseForm = () => {
    setShowForm(false);
    setEditingSerie(null);
  };

  const handleDeleteSerie = async (serie) => {
    if (window.confirm(`¿Estás seguro de eliminar la serie "${serie.serie}"?\nSolo se pueden eliminar series sin folios generados.`)) {
      await deleteSerie(serie.id);
    }
  };

  const handleSetPreferred = async (serie) => {
    await setPreferred(serie.id);
  };

  const handleToggleActive = async (serie) => {
    await toggleActive(serie.id, !serie.isActive);
  };

  const handleResetConsecutive = (serie) => {
    setResetingSerie(serie);
    setShowResetModal(true);
  };

  const handleCloseResetModal = () => {
    setShowResetModal(false);
    setResetingSerie(null);
  };

  // La API ya filtra por módulo y branchId, así que usamos directamente las series
  // Solo filtramos por si acaso hay alguna discrepancia
  const filteredSeries = series.filter(s => {
    // Comparar módulo (case-insensitive)
    const moduleMatch = !activeModule || s.module.toUpperCase() === activeModule.toUpperCase();
    // Comparar branchId (puede ser null, así que comparamos con == en lugar de ===)
    const branchMatch = !selectedBranchId || s.branchId == selectedBranchId;
    return moduleMatch && branchMatch;
  });

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.titleSection}>
          <Hash size={24} className={styles.icon} />
          <div>
            <h2 className={styles.title}>Series y Folios Consecutivos</h2>
            <p className={styles.subtitle}>
              Gestiona las series y folios para cada módulo del sistema
            </p>
          </div>
        </div>
        <button onClick={handleAddSerie} className={styles.addButton}>
          <Plus size={20} />
          Nueva Serie
        </button>
      </div>

      {/* Selector de Sucursal */}
      <div className={styles.branchSelector}>
        <Select
          label="Sucursal"
          value={selectedBranchId}
          onChange={(value) => setSelectedBranchId(value)}
          options={branches.map(branch => ({
            value: branch.id,
            label: `${branch.name} (${branch.code})`
          }))}
          placeholder="Seleccionar sucursal..."
          required
        />
      </div>

      {/* Tabs de Módulos */}
      <div className={styles.tabs}>
        {modules.map(module => (
          <button
            key={module.id}
            onClick={() => setActiveModule(module.id)}
            className={`${styles.tab} ${activeModule === module.id ? styles.tabActive : ''}`}
          >
            {module.icon}
            {module.name}
          </button>
        ))}
      </div>

      {/* Lista de Series */}
      <div className={styles.content}>
        {loading ? (
          <div className={styles.loading}>Cargando series...</div>
        ) : filteredSeries.length === 0 ? (
          <div className={styles.empty}>
            <Hash size={48} className={styles.emptyIcon} />
            <p>No hay series configuradas para este módulo</p>
            <button onClick={handleAddSerie} className={styles.emptyButton}>
              <Plus size={18} />
              Crear Primera Serie
            </button>
          </div>
        ) : (
          <div className={styles.seriesList}>
            {filteredSeries.map(serie => (
              <div key={serie.id} className={`${styles.serieCard} ${!serie.isActive ? styles.serieInactive : ''}`}>
                <div className={styles.serieHeader}>
                  <div className={styles.serieTitle}>
                    <span className={styles.serieName}>{serie.serie}</span>
                    {serie.isPreferred && (
                      <span className={styles.preferredBadge}>
                        <Star size={14} />
                        Preferida
                      </span>
                    )}
                    {!serie.isActive && (
                      <span className={styles.inactiveBadge}>Inactiva</span>
                    )}
                  </div>
                  <div className={styles.serieActions}>
                    <Tooltip
                      content={serie.isPreferred ? 'Ya es la preferida' : 'Marcar como preferida'}
                      position="top"
                    >
                      <button
                        onClick={() => handleSetPreferred(serie)}
                        className={styles.actionButton}
                        disabled={serie.isPreferred}
                      >
                        <Star size={18} />
                      </button>
                    </Tooltip>
                    <Tooltip
                      content={serie.isActive ? 'Desactivar serie' : 'Activar serie'}
                      position="top"
                    >
                      <button
                        onClick={() => handleToggleActive(serie)}
                        className={styles.actionButton}
                      >
                        <Power size={18} />
                      </button>
                    </Tooltip>
                    <Tooltip
                      content="Reiniciar consecutivo"
                      position="top"
                    >
                      <button
                        onClick={() => handleResetConsecutive(serie)}
                        className={styles.actionButton}
                      >
                        <RotateCcw size={18} />
                      </button>
                    </Tooltip>
                    <Tooltip
                      content="Editar serie"
                      position="top"
                    >
                      <button
                        onClick={() => handleEditSerie(serie)}
                        className={styles.actionButton}
                      >
                        <Edit2 size={18} />
                      </button>
                    </Tooltip>
                    <Tooltip
                      content={serie.currentNumber > 0 ? 'No se puede eliminar' : 'Eliminar serie'}
                      position="top"
                    >
                      <button
                        onClick={() => handleDeleteSerie(serie)}
                        className={`${styles.actionButton} ${styles.deleteButton}`}
                        disabled={serie.currentNumber > 0}
                      >
                        <Trash2 size={18} />
                      </button>
                    </Tooltip>
                  </div>
                </div>

                {serie.description && (
                  <p className={styles.serieDescription}>{serie.description}</p>
                )}

                <div className={styles.serieInfo}>
                  <div className={styles.infoItem}>
                    <span className={styles.infoLabel}>Consecutivo Actual:</span>
                    <span className={styles.infoValue}>{serie.currentNumber}</span>
                  </div>
                  <div className={styles.infoItem}>
                    <span className={styles.infoLabel}>Siguiente Folio:</span>
                    <span className={styles.infoValue}>{serie.serie}-{serie.currentNumber + 1}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal de Formulario */}
      {showForm && (
        <FolioSeriesForm
          serie={editingSerie}
          module={activeModule}
          branchId={selectedBranchId}
          onClose={handleCloseForm}
          onSuccess={() => {
            handleCloseForm();
            fetchSeries();
          }}
        />
      )}

      {/* Modal de Reiniciar Consecutivo */}
      {showResetModal && resetingSerie && (
        <ResetConsecutiveModal
          serie={resetingSerie}
          onClose={handleCloseResetModal}
          onSuccess={() => {
            handleCloseResetModal();
            fetchSeries();
          }}
        />
      )}
    </div>
  );
};

export default FolioSeriesSettings;

