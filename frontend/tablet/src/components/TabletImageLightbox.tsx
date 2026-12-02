import React, { useEffect, useState } from 'react';
import { useModalBackHandler } from '../utils/navigation';
import { DEFAULT_PRODUCT_PLACEHOLDER } from '../constants';
import { ResponsiveImageLightbox } from '../../../shared/media/ResponsiveImageLightbox';

export interface TabletImageLightboxProps {
  isOpen: boolean;
  images: string[];
  initialIndex?: number;
  productName?: string;
  showCounter?: boolean;
  onClose: () => void;
}

export const TabletImageLightbox: React.FC<TabletImageLightboxProps> = ({
  isOpen,
  images,
  initialIndex = 0,
  productName,
  showCounter = true,
  onClose
}) => {
  const [currentIndex, setCurrentIndex] = useState<number>(initialIndex);

  useEffect(() => {
    if (isOpen) {
      setCurrentIndex(Math.max(0, Math.min(initialIndex, Math.max(0, images.length - 1))));
    }
  }, [isOpen, initialIndex, images.length]);

  useModalBackHandler({
    isOpen,
    onClose,
    modalId: 'tablet_image_lightbox'
  });

  return (
    <ResponsiveImageLightbox
      isOpen={isOpen && images.length > 0}
      images={images.map((src, idx) => ({
        src,
        alt: productName ? `${productName} (${idx + 1})` : `Foto ${idx + 1}`,
        title: productName,
      }))}
      currentIndex={currentIndex}
      onIndexChange={setCurrentIndex}
      onClose={onClose}
      formFactor="tablet"
      fallbackSrc={DEFAULT_PRODUCT_PLACEHOLDER}
      showCounter={showCounter}
      zIndex={99999}
    />
  );
};
