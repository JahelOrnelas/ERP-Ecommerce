'use client';

import { useState, useEffect } from 'react';
import { X, Coins, Calculator } from 'lucide-react';
import { usePointsRedemption } from './hooks/usePointsRedemption';
import styles from './PointsRedemptionModal.module.css';

const PointsRedemptionModal = ({
  isOpen,
  onClose,
  customer,
  totalAmount,
  onConfirmRedemption
}) => {
  const {
    calculateRedemptionOptions,
    getCustomerPointsInfo,
    calculatePointsValue,
    isValidPointsRedemption,
    POINTS_CONFIG
  } = usePointsRedemption();

  const [selectedOption, setSelectedOption] = useState(null);
  const [customPoints, setCustomPoints] = useState('');

  const customerPointsInfo = getCustomerPointsInfo(customer);
  const redemptionOptions = calculateRedemptionOptions(customerPointsInfo.availablePoints, totalAmount);

  // Limpiar selección cuando cambia el modal
  useEffect(() => {
    if (!isOpen) {
      setSelectedOption(null);
      setCustomPoints('');
    }
  }, [isOpen]);

  const handleCustomPointsChange = (e) => {
    const value = e.target.value;
    setCustomPoints(value);

    // Si hay valor personalizado, limpiar selección de opciones
    if (value) {
      setSelectedOption(null);
    }
  };

  const handleOptionSelect = (option) => {
    setSelectedOption(option);
    setCustomPoints(''); // Limpiar puntos personalizados
  };

  const handleCustomPointsSubmit = () => {
    const points = parseInt(customPoints);
    if (isValidPointsRedemption(points) && points <= customerPointsInfo.availablePoints) {
      const amountWithPoints = calculatePointsValue(points);
      const remainingAmount = totalAmount - amountWithPoints;

      const customOption = {
        id: 'custom_points',
        label: `Canjear ${points} puntos ($${amountWithPoints.toFixed(2)})`,
        pointsToRedeem: points,
        amountToPay: Math.max(0, remainingAmount),
        remainingAmount: Math.max(0, remainingAmount),
        type: remainingAmount <= 0 ? 'full_points' : 'partial_points'
      };

      handleConfirm(customOption);
    }
  };

  const handleConfirm = (option = selectedOption) => {
    if (option) {
      onConfirmRedemption(option);
      onClose();
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN'
    }).format(amount);
  };

  if (!isOpen) return null;

  return (
    <div className={styles.overlay}>
      <div className={styles.modal}>
        <div className={styles.header}>
          <div className={styles.headerIcon}>
            <Coins size={24} />
          </div>
          <div className={styles.headerContent}>
            <h3>Canjear Puntos</h3>
            <p>Cliente: {customer?.name || 'Sin nombre'}</p>
          </div>
          <button className={styles.closeButton} onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className={styles.content}>
          {/* Información del cliente */}
          <div className={styles.customerInfo}>
            <div className={styles.pointsDisplay}>
              <div className={styles.pointsLabel}>Puntos disponibles</div>
              <div className={styles.pointsAmount}>
                {customerPointsInfo.availablePoints.toLocaleString()} puntos
              </div>
              <div className={styles.pointsValue}>
                = {formatCurrency(customerPointsInfo.pointsValue)}
              </div>
            </div>

            <div className={styles.totalDisplay}>
              <div className={styles.totalLabel}>Total de la venta</div>
              <div className={styles.totalAmount}>{formatCurrency(totalAmount)}</div>
            </div>
          </div>

          {/* Opciones de canje */}
          {redemptionOptions.length > 0 && (
            <div className={styles.optionsSection}>
              <h4>Opciones de canje</h4>
              <div className={styles.optionsList}>
                {redemptionOptions.map((option) => (
                  <div
                    key={option.id}
                    className={`${styles.optionCard} ${selectedOption?.id === option.id ? styles.selected : ''}`}
                    onClick={() => handleOptionSelect(option)}
                  >
                    <div className={styles.optionHeader}>
                      <div className={styles.optionIcon}>
                        {option.type === 'full_points' ? '💯' : '🪙'}
                      </div>
                      <div className={styles.optionTitle}>{option.label}</div>
                    </div>

                    <div className={styles.optionDetails}>
                      <div className={styles.optionRow}>
                        <span>Puntos a canjear:</span>
                        <strong>{option.pointsToRedeem.toLocaleString()}</strong>
                      </div>
                      <div className={styles.optionRow}>
                        <span>Descuento:</span>
                        <strong>{formatCurrency(calculatePointsValue(option.pointsToRedeem))}</strong>
                      </div>
                      {option.remainingAmount > 0 && (
                        <div className={styles.optionRow}>
                          <span>Restante a pagar:</span>
                          <strong className={styles.remainingAmount}>
                            {formatCurrency(option.remainingAmount)}
                          </strong>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Canje personalizado */}
          <div className={styles.customSection}>
            <h4>Canje personalizado</h4>
            <div className={styles.customInputGroup}>
              <div className={styles.customInput}>
                <label>Puntos a canjear (múltiplos de {POINTS_CONFIG.POINTS_TO_PESO_RATIO})</label>
                <input
                  type="number"
                  value={customPoints}
                  onChange={handleCustomPointsChange}
                  placeholder={`Mínimo: ${POINTS_CONFIG.MIN_POINTS_TO_REDEEM}`}
                  min={POINTS_CONFIG.MIN_POINTS_TO_REDEEM}
                  max={customerPointsInfo.availablePoints}
                  step={POINTS_CONFIG.POINTS_TO_PESO_RATIO}
                />
              </div>

              {customPoints && (
                <div className={styles.customPreview}>
                  <div className={styles.previewRow}>
                    <span>Valor en pesos:</span>
                    <strong>{formatCurrency(calculatePointsValue(parseInt(customPoints) || 0))}</strong>
                  </div>
                  <div className={styles.previewRow}>
                    <span>Restante:</span>
                    <strong>
                      {formatCurrency(Math.max(0, totalAmount - calculatePointsValue(parseInt(customPoints) || 0)))}
                    </strong>
                  </div>
                </div>
              )}

              <button
                className={styles.customSubmitButton}
                onClick={handleCustomPointsSubmit}
                disabled={
                  !customPoints ||
                  !isValidPointsRedemption(parseInt(customPoints)) ||
                  parseInt(customPoints) > customerPointsInfo.availablePoints
                }
              >
                <Calculator size={16} />
                Aplicar canje personalizado
              </button>
            </div>
          </div>
        </div>

        <div className={styles.footer}>
          <button className={styles.cancelButton} onClick={onClose}>
            Cancelar
          </button>

          {selectedOption && (
            <button
              className={styles.confirmButton}
              onClick={() => handleConfirm()}
            >
              <Coins size={16} />
              Confirmar canje
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default PointsRedemptionModal;
