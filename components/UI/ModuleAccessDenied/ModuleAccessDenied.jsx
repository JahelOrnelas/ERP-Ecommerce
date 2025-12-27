'use client';

import React, { useState } from 'react';
import { Lock } from 'lucide-react';
import UpgradeModal from '../UpgradeModal';
import styles from './ModuleAccessDenied.module.css';

/**
 * Componente reutilizable para mostrar cuando un módulo está bloqueado por el plan
 * @param {Object} props
 * @param {string} props.moduleName - Nombre del módulo bloqueado
 * @param {string} props.message - Mensaje personalizado (opcional)
 * @param {string} props.moduleCode - Código del módulo para el modal (opcional)
 */
export default function ModuleAccessDenied({ 
  moduleName, 
  message, 
  moduleCode 
}) {
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);

  const defaultMessage = message || `${moduleName} no está disponible en tu plan actual.`;

  return (
    <>
      <div className={styles.container}>
        <div className={styles.iconContainer}>
          <Lock size={48} />
        </div>
        <h2 className={styles.title}>{moduleName} No Disponible</h2>
        <p className={styles.message}>
          {defaultMessage}
        </p>
        <p className={styles.submessage}>
          Actualiza tu plan para desbloquear esta funcionalidad y muchas más.
        </p>
        <button
          onClick={() => setShowUpgradeModal(true)}
          className={styles.upgradeButton}
        >
          Ver Planes Disponibles
        </button>
      </div>
      <UpgradeModal
        isOpen={showUpgradeModal}
        onClose={() => setShowUpgradeModal(false)}
        featureName={moduleName}
        message={defaultMessage}
        limitCode={moduleCode}
      />
    </>
  );
}

