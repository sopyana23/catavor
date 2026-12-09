import React from 'react';
import { useAuthenticatedMediaUrl } from '../../../shared/finance/useAuthenticatedMediaUrl';
import { ResponsiveImageLightbox } from '../../../shared/media/ResponsiveImageLightbox';

export interface ProofLightboxProps {
  imageUrl: string;
  onClose: () => void;
  isMobile?: boolean;
}

export const ProofLightbox: React.FC<ProofLightboxProps> = ({ imageUrl, onClose }) => {
  const { resolvedUrl } = useAuthenticatedMediaUrl(imageUrl);

  return (
    <ResponsiveImageLightbox
      isOpen={Boolean(imageUrl)}
      images={[{ src: resolvedUrl || imageUrl, alt: 'Foto Bukti Pembayaran', title: 'Bukti Pembayaran' }]}
      currentIndex={0}
      onClose={onClose}
      formFactor="desktop"
      showCounter={false}
      zIndex={1000000}
    />
  );
};
