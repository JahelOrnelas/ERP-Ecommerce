import { FileText, Clock } from 'lucide-react';
import styles from './ModeToggle.module.css';

const ModeToggle = ({ mode = 'normal', onModeChange }) => {
  return (
    <div className={styles.toggle}>
      <button
        className={`${styles.button} ${mode === 'normal' ? styles.active : ''}`}
        onClick={() => onModeChange('normal')}
        aria-label="Modo normal"
        title="Modo normal: completa todos los datos del receptor y timbra la factura"
      >
        <FileText size={16} />
        <span>Normal</span>
      </button>
      <button
        className={`${styles.button} ${mode === 'preliminar' ? styles.active : ''}`}
        onClick={() => onModeChange('preliminar')}
        aria-label="Modo preliminar"
        title="Modo preliminar: genera un link para que el receptor complete sus datos después"
      >
        <Clock size={16} />
        <span>Preliminar</span>
      </button>
    </div>
  );
};

export default ModeToggle;