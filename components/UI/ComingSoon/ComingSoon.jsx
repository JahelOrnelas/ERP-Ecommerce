'use client';

import React from 'react';
import { Clock, ArrowRight } from 'lucide-react';
import styles from './ComingSoon.module.css';

const ComingSoon = ({
  title = "Próximamente",
  description = "Esta funcionalidad estará disponible pronto.",
  icon = <Clock size={48} />,
  features = [],
  estimatedDate = null
}) => {
  return (
    <div className={styles.container}>
      <div className={styles.content}>
        <div className={styles.iconContainer}>
          {icon}
        </div>

        <h1 className={styles.title}>{title}</h1>

        <p className={styles.description}>{description}</p>

        {features.length > 0 && (
          <div className={styles.features}>
            <h3 className={styles.featuresTitle}>Funcionalidades que incluirá:</h3>
            <ul className={styles.featuresList}>
              {features.map((feature, index) => (
                <li key={index} className={styles.featureItem}>
                  <ArrowRight size={16} className={styles.featureIcon} />
                  {feature}
                </li>
              ))}
            </ul>
          </div>
        )}

        {estimatedDate && (
          <div className={styles.dateInfo}>
            <p className={styles.dateText}>
              <strong>Fecha estimada:</strong> {estimatedDate}
            </p>
          </div>
        )}

        <div className={styles.footer}>
          <p className={styles.footerText}>
            Estamos trabajando para brindarte la mejor experiencia
          </p>
        </div>
      </div>
    </div>
  );
};

export default ComingSoon;
