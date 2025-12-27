'use client';

import React from 'react';
import styles from './Avatar.module.css';

/**
 * Avatar - Componente reutilizable para mostrar avatares con imagen o iniciales
 * 
 * @param {String} src - URL de la imagen
 * @param {String} alt - Texto alternativo
 * @param {String} name - Nombre para generar iniciales
 * @param {String} size - Tamaño: 'xs', 'sm', 'md', 'lg', 'xl' (default: 'md')
 * @param {String} variant - Variante: 'circle', 'square', 'rounded' (default: 'circle')
 * @param {String} color - Color de fondo personalizado
 * @param {String} className - Clases CSS adicionales
 */
const Avatar = ({
  src,
  alt,
  name = '',
  size = 'md',
  variant = 'circle',
  color,
  className = ''
}) => {
  // Generar iniciales (primeras 2 letras)
  const getInitials = (text) => {
    if (!text) return '??';

    const words = text.trim().split(/\s+/);
    if (words.length === 1) {
      return words[0].substring(0, 2).toUpperCase();
    }

    return (words[0][0] + words[1][0]).toUpperCase();
  };

  // Generar color consistente basado en el texto
  const getColorFromText = (text) => {
    if (color) return color;
    if (!text) return 'var(--md-primary-500)';

    const colors = [
      'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
      'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
      'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)',
      'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
      'linear-gradient(135deg, #30cfd0 0%, #330867 100%)',
      'linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)',
      'linear-gradient(135deg, #ff9a9e 0%, #fecfef 100%)',
      'linear-gradient(135deg, #ffecd2 0%, #fcb69f 100%)',
      'linear-gradient(135deg, #ff6e7f 0%, #bfe9ff 100%)',
      'linear-gradient(135deg, #e0c3fc 0%, #8ec5fc 100%)',
      'linear-gradient(135deg, #f77062 0%, #fe5196 100%)',
    ];

    let hash = 0;
    for (let i = 0; i < text.length; i++) {
      hash = text.charCodeAt(i) + ((hash << 5) - hash);
    }

    return colors[Math.abs(hash) % colors.length];
  };

  const initials = getInitials(name || alt);
  const backgroundColor = getColorFromText(name || alt);
  const [imageError, setImageError] = React.useState(false);

  const handleImageError = () => {
    setImageError(true);
  };

  const showImage = src && !imageError;

  return (
    <div
      className={`
        ${styles.avatar} 
        ${styles[`size-${size}`]} 
        ${styles[`variant-${variant}`]}
        ${className}
      `}
      style={!showImage ? { background: backgroundColor } : {}}
      title={name || alt}
    >
      {showImage ? (
        <img
          src={src}
          alt={alt || name}
          onError={handleImageError}
          className={styles.image}
        />
      ) : (
        <span className={styles.initials}>{initials}</span>
      )}
    </div>
  );
};

export default Avatar;