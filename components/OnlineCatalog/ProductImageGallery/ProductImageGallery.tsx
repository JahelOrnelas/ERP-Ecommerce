'use client';

import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, ZoomIn } from 'lucide-react';
import styles from './ProductImageGallery.module.css';

interface ProductImage {
  id: string;
  imageUrl: string;
  position: number;
}

interface ProductImageGalleryProps {
  images: ProductImage[];
  fallbackImage?: string | null;
  productName: string;
}

export const ProductImageGallery: React.FC<ProductImageGalleryProps> = ({
  images,
  fallbackImage,
  productName
}) => {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isZoomed, setIsZoomed] = useState(false);

  // Combinar imágenes: primero productImages, luego fallbackImage si no hay productImages
  const allImages: string[] = [];
  if (images && images.length > 0) {
    allImages.push(...images.map(img => img.imageUrl));
  } else if (fallbackImage) {
    allImages.push(fallbackImage);
  }

  const hasImages = allImages.length > 0;
  const hasMultipleImages = allImages.length > 1;

  const handleThumbnailClick = (index: number) => {
    setSelectedIndex(index);
    setIsZoomed(false);
  };

  const handlePrevious = () => {
    setSelectedIndex((prev) => (prev === 0 ? allImages.length - 1 : prev - 1));
    setIsZoomed(false);
  };

  const handleNext = () => {
    setSelectedIndex((prev) => (prev === allImages.length - 1 ? 0 : prev + 1));
    setIsZoomed(false);
  };

  const handleMainImageClick = () => {
    if (hasImages) {
      setIsZoomed(!isZoomed);
    }
  };

  if (!hasImages) {
    return (
      <div className={styles.gallery}>
        <div className={styles.noImage}>
          <ZoomIn size={64} />
          <p>Sin imagen disponible</p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.gallery}>
      {/* Imagen principal */}
      <div className={styles.mainImageContainer}>
        <div className={styles.mainImageWrapper}>
          <img
            src={allImages[selectedIndex]}
            alt={`${productName} - Imagen ${selectedIndex + 1}`}
            className={`${styles.mainImage} ${isZoomed ? styles.zoomed : ''}`}
            onClick={handleMainImageClick}
            loading="eager"
          />
        </div>
        {hasMultipleImages && (
          <>
            <button
              className={styles.navButton}
              onClick={handlePrevious}
              aria-label="Imagen anterior"
            >
              <ChevronLeft size={24} />
            </button>
            <button
              className={`${styles.navButton} ${styles.navButtonRight}`}
              onClick={handleNext}
              aria-label="Imagen siguiente"
            >
              <ChevronRight size={24} />
            </button>
            <div className={styles.imageCounter}>
              {selectedIndex + 1} / {allImages.length}
            </div>
          </>
        )}
      </div>

      {/* Miniaturas */}
      {hasMultipleImages && (
        <div className={styles.thumbnails}>
          {allImages.map((imageUrl, index) => (
            <button
              key={index}
              className={`${styles.thumbnail} ${index === selectedIndex ? styles.active : ''}`}
              onClick={() => handleThumbnailClick(index)}
              aria-label={`Ver imagen ${index + 1} de ${allImages.length}`}
            >
              <img
                src={imageUrl}
                alt={`${productName} - Miniatura ${index + 1}`}
                className={styles.thumbnailImage}
                loading="lazy"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

