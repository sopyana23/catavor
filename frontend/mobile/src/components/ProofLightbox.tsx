import React from 'react';
import { useAuthenticatedMediaUrl } from '../../../shared/finance/useAuthenticatedMediaUrl';
import { MobileImmersiveLightbox } from './MobileImmersiveLightbox';

export interface ProofLightboxProps {
  imageUrl: string;
  onClose: () => void;
  isMobile?: boolean;
}

export const ProofLightbox: React.FC<ProofLightboxProps> = ({
  imageUrl,
  onClose,
}) => {
  const { resolvedUrl } = useAuthenticatedMediaUrl(imageUrl);

  return (
    <MobileImmersiveLightbox
      isOpen={Boolean(imageUrl)}
      images={[{ src: resolvedUrl || imageUrl, alt: 'Foto Bukti Pembayaran', title: 'Bukti Pembayaran' }]}
      currentIndex={0}
      onClose={onClose}
      zIndex={1000000}
    />
  );
};
