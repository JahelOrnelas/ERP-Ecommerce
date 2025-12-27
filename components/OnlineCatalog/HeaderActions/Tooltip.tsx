'use client';

import React, { useState, useRef, useEffect } from 'react';
import styles from './HeaderActions.module.css';

interface TooltipProps {
  text: string;
  children: React.ReactNode;
}

export function Tooltip({ text, children }: TooltipProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const tooltipRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isVisible && triggerRef.current && tooltipRef.current) {
      const updatePosition = () => {
        if (triggerRef.current && tooltipRef.current) {
          const triggerRect = triggerRef.current.getBoundingClientRect();
          const tooltipRect = tooltipRef.current.getBoundingClientRect();

          // Posicionar abajo del botón, centrado
          const top = triggerRect.bottom + 8;
          let left = triggerRect.left + (triggerRect.width / 2) - (tooltipRect.width / 2);

          // Ajustar si se sale de la pantalla
          const padding = 8;
          if (left < padding) {
            left = padding;
          } else if (left + tooltipRect.width > window.innerWidth - padding) {
            left = window.innerWidth - tooltipRect.width - padding;
          }

          setPosition({ top, left });
        }
      };

      // Usar requestAnimationFrame para asegurar que el DOM esté actualizado
      requestAnimationFrame(updatePosition);
    }
  }, [isVisible]);

  return (
    <div
      ref={triggerRef}
      className={styles.tooltipWrapper}
      onMouseEnter={() => setIsVisible(true)}
      onMouseLeave={() => setIsVisible(false)}
    >
      {children}
      {isVisible && (
        <div
          ref={tooltipRef}
          className={styles.tooltip}
          style={{
            top: `${position.top}px`,
            left: `${position.left}px`,
          }}
        >
          {text}
        </div>
      )}
    </div>
  );
}
