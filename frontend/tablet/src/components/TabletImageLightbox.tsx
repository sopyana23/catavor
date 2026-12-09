import React, { useState } from 'react';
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
  const clampedInitialIndex = Math.max(0, Math.min(initialIndex, Math.max(0, images.length - 1)));
  const [currentIndex, setCurrentIndex] = useState<number>(clampedInitialIndex);
  const syncKey = `${isOpen}:${initialIndex}:${images.length}`;
  const [prevSyncKey, setPrevSyncKey] = useState<string>(syncKey);
  if (prevSyncKey !== syncKey) {
    setPrevSyncKey(syncKey);
    if (isOpen) {
      setCurrentIndex(clampedInitialIndex);
    }
  }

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
