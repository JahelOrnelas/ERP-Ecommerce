'use client';

import React from 'react';
import { ChevronRight, Home } from 'lucide-react';
import styles from './CategoryBreadcrumbs.module.css';

const CategoryBreadcrumbs = ({ breadcrumbs = [], onNavigate = () => { } }) => {
  if (breadcrumbs.length === 0) {
    return null;
  }

  return (
    <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
      <ol className={styles.breadcrumbList}>
        {breadcrumbs.map((crumb, index) => (
          <li key={crumb.id} className={styles.breadcrumbItem}>
            {index > 0 && (
              <ChevronRight size={14} className={styles.separator} />
            )}
            <button
              onClick={() => onNavigate(crumb.id)}
              className={`${styles.breadcrumbLink} ${index === breadcrumbs.length - 1 ? styles.current : ''
                }`}
              aria-current={index === breadcrumbs.length - 1 ? 'page' : undefined}
            >
              {index === 0 && <Home size={14} className={styles.homeIcon} />}
              {crumb.name}
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
};

export default CategoryBreadcrumbs;

