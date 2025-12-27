'use client';

import React, { useState, useEffect } from 'react';
import {
  Settings,
  Percent,
  Clock,
  CreditCard,
  Save,
  Loader2,
  AlertCircle,
  CheckCircle,
  Info,
  DollarSign,
  ArrowRightLeft,
} from 'lucide-react';
import styles from './PlatformConfigPanel.module.css';

const PlatformConfigPanel = () => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  
  const [config, setConfig] = useState({
    platformFeePercent: 1.5,
    retentionDays: 7,
    stripeFeePercent: 3.6,
    stripeFeeFixed: 3.00,
  });

  useEffect(() => {
    fetchConfig();
  }, []);

  const fetchConfig = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const response = await fetch('/api/admin/platform-config');
      
      if (!response.ok) {
        throw new Error('Error al cargar la configuración');
      }
      
      const data = await response.json();
      setConfig(data);
    } catch (err) {
      setError(err.message || 'Error desconocido');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      setError(null);
      setSuccess(null);
      
      const response = await fetch('/api/admin/platform-config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          platformFeePercent: config.platformFeePercent,
          retentionDays: config.retentionDays,
        }),
      });
      
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Error al guardar');
      }
      
      setSuccess('Configuración guardada correctamente');
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err.message || 'Error desconocido');
    } finally {
      setSaving(false);
    }
  };

  const calculateExample = () => {
    const saleAmount = 1000;
    const stripeFee = (saleAmount * (config.stripeFeePercent / 100)) + config.stripeFeeFixed;
    const platformFee = saleAmount * (config.platformFeePercent / 100);
    const totalFees = stripeFee + platformFee;
    const customerPays = saleAmount + totalFees;
    const tenantReceives = saleAmount;
    const platformEarns = platformFee;
    
    return {
      saleAmount,
      stripeFee: stripeFee.toFixed(2),
      platformFee: platformFee.toFixed(2),
      totalFees: totalFees.toFixed(2),
      customerPays: customerPays.toFixed(2),
      tenantReceives: tenantReceives.toFixed(2),
      platformEarns: platformEarns.toFixed(2),
    };
  };

  if (loading) {
    return (
      <div className={styles.container}>
        <div className={styles.loadingState}>
          <Loader2 className={styles.spinner} size={24} />
          <span>Cargando configuración...</span>
        </div>
      </div>
    );
  }

  const example = calculateExample();

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.headerIcon}>
          <Settings size={24} />
        </div>
        <div>
          <h1 className={styles.title}>Configuración de Plataforma</h1>
          <p className={styles.subtitle}>
            Administra las comisiones y tiempos de dispersión para pagos online
          </p>
        </div>
      </div>

      {error && (
        <div className={styles.errorBanner}>
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className={styles.successBanner}>
          <CheckCircle size={18} />
          <span>{success}</span>
        </div>
      )}

      <div className={styles.content}>
        {/* Configuración Editable */}
        <div className={styles.section}>
          <h2 className={styles.sectionTitle}>
            <Percent size={20} />
            Comisiones
          </h2>

          <div className={styles.formGroup}>
            <label className={styles.label}>
              Comisión de Plataforma (%)
              <span className={styles.labelHint}>
                Porcentaje que se cobra al cliente sobre el total de productos
              </span>
            </label>
            <div className={styles.inputWrapper}>
              <input
                type="number"
                step="0.1"
                min="0"
                max="50"
                value={config.platformFeePercent}
                onChange={(e) => setConfig(prev => ({
                  ...prev,
                  platformFeePercent: parseFloat(e.target.value) || 0,
                }))}
                className={styles.input}
              />
              <span className={styles.inputSuffix}>%</span>
            </div>
          </div>

          <div className={styles.infoCard}>
            <Info size={16} />
            <div>
              <strong>Comisión de Stripe (informativo)</strong>
              <p>
                {config.stripeFeePercent}% + ${config.stripeFeeFixed.toFixed(2)} MXN por transacción.
                Este cargo es fijo de Stripe y se cobra automáticamente al cliente.
              </p>
            </div>
          </div>
        </div>

        <div className={styles.section}>
          <h2 className={styles.sectionTitle}>
            <Clock size={20} />
            Dispersión de Fondos
          </h2>

          <div className={styles.formGroup}>
            <label className={styles.label}>
              Días de Retención
              <span className={styles.labelHint}>
                Tiempo antes de dispersar los fondos a la cuenta del comercio
              </span>
            </label>
            <div className={styles.inputWrapper}>
              <input
                type="number"
                step="1"
                min="0"
                max="30"
                value={config.retentionDays}
                onChange={(e) => setConfig(prev => ({
                  ...prev,
                  retentionDays: parseInt(e.target.value) || 0,
                }))}
                className={styles.input}
              />
              <span className={styles.inputSuffix}>días</span>
            </div>
          </div>

          <div className={styles.infoCard}>
            <Info size={16} />
            <div>
              <strong>¿Por qué retener fondos?</strong>
              <p>
                El periodo de retención permite procesar reembolsos fácilmente si el cliente
                cancela el pedido antes de que los fondos sean dispersados al comercio.
              </p>
            </div>
          </div>
        </div>

        {/* Ejemplo de Cálculo */}
        <div className={styles.exampleSection}>
          <h2 className={styles.sectionTitle}>
            <DollarSign size={20} />
            Ejemplo de Desglose
          </h2>
          <p className={styles.exampleSubtitle}>
            Para una venta de ${example.saleAmount.toLocaleString()} MXN
          </p>

          <div className={styles.exampleGrid}>
            <div className={styles.exampleCard}>
              <div className={styles.exampleIcon}>
                <CreditCard size={20} />
              </div>
              <div className={styles.exampleContent}>
                <span className={styles.exampleLabel}>Cliente paga</span>
                <span className={styles.exampleValue}>${example.customerPays}</span>
              </div>
            </div>

            <div className={styles.exampleCard}>
              <div className={styles.exampleIcon}>
                <ArrowRightLeft size={20} />
              </div>
              <div className={styles.exampleContent}>
                <span className={styles.exampleLabel}>Comisiones totales</span>
                <span className={styles.exampleValue}>${example.totalFees}</span>
                <span className={styles.exampleBreakdown}>
                  Stripe: ${example.stripeFee} | Plataforma: ${example.platformFee}
                </span>
              </div>
            </div>

            <div className={styles.exampleCard}>
              <div className={styles.exampleIcon}>
                <DollarSign size={20} />
              </div>
              <div className={styles.exampleContent}>
                <span className={styles.exampleLabel}>Comercio recibe</span>
                <span className={styles.exampleValue}>${example.tenantReceives}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className={styles.footer}>
        <button
          onClick={handleSave}
          disabled={saving}
          className={styles.saveButton}
        >
          {saving ? (
            <>
              <Loader2 className={styles.spinner} size={18} />
              Guardando...
            </>
          ) : (
            <>
              <Save size={18} />
              Guardar Configuración
            </>
          )}
        </button>
      </div>
    </div>
  );
};

export default PlatformConfigPanel;

