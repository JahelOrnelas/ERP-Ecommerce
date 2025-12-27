'use client';

import { X, Keyboard } from 'lucide-react';
import styles from './KeyboardShortcutsHelp.module.css';

const KeyboardShortcutsHelp = ({ isVisible, onClose }) => {
  if (!isVisible) return null;

  const shortcuts = [
    {
      category: 'Productos',
      items: [
        { key: 'F2', description: 'Buscar producto (en tabla)' },
        { key: 'Ctrl + Enter', description: 'Nueva fila' },
        { key: 'Ctrl + Supr', description: 'Eliminar fila' },
        { key: '↑↓←→', description: 'Navegar tabla' }
      ]
    },
    {
      category: 'Checkout',
      items: [
        { key: 'F8', description: 'Ir al checkout (campo de monto)' },
        { key: 'F2', description: 'Buscar cliente (en checkout)' },
        { key: 'F4', description: 'Cambiar método de pago' },
        { key: 'F6', description: 'Focus en monto recibido' }
      ]
    },
    {
      category: 'Finalización',
      items: [
        { key: 'Enter', description: 'Finalizar venta' },
        { key: 'F12', description: 'Guardar pendiente' },
        { key: 'F7', description: 'Focus en tabla de productos' },
        { key: 'Ctrl + N', description: 'Nuevo ticket' }
      ]
    },
    {
      category: 'Navegación Global',
      items: [
        { key: 'F9', description: 'Focus global en tabla de productos' }
      ]
    },
    {
      category: 'General',
      items: [
        { key: 'Esc', description: 'Cancelar/Cerrar' },
        { key: 'F11', description: 'Mostrar/Ocultar ayuda' }
      ]
    }
  ];

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <div className={styles.title}>
            <Keyboard size={20} />
            <h3>Atajos de Teclado</h3>
          </div>
          <button className={styles.closeButton} onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className={styles.content}>
          <div className={styles.shortcutsGrid}>
            {shortcuts.map((section) => (
              <div key={section.category} className={styles.section}>
                <h4 className={styles.sectionTitle}>{section.category}</h4>
                <div className={styles.shortcutsList}>
                  {section.items.map((shortcut) => (
                    <div key={shortcut.key} className={styles.shortcutItem}>
                      <div className={styles.keys}>
                        {shortcut.key.split(' + ').map((key, index) => (
                          <span key={index}>
                            <kbd className={styles.key}>{key}</kbd>
                            {index < shortcut.key.split(' + ').length - 1 && (
                              <span className={styles.plus}>+</span>
                            )}
                          </span>
                        ))}
                      </div>
                      <span className={styles.description}>{shortcut.description}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className={styles.footer}>
            <p className={styles.footerText}>
              💡 Estos atajos están disponibles cuando no estás escribiendo en un campo de texto
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default KeyboardShortcutsHelp;
