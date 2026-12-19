import { useEffect, useState } from 'react';

interface CheckoutProof {
  quote: string;
  preview: string;
  url: string;
}

export function useCheckoutProof(store: string, plan: string | undefined, price: number, credit: number, coupon: unknown) {
  const quote = JSON.stringify([store, plan, price, credit, coupon]);
  const [proof, setProof] = useState<CheckoutProof | null>(null);
  // Discard on render so changing a coupon back cannot restore a previous proof.
  if (proof && proof.quote !== quote) setProof(null);

  const preview = proof?.preview;
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  function beginProofUpload(file: File) {
    const pending = { quote, preview: URL.createObjectURL(file), url: '' };
    setProof(pending);
    return (url?: string) => {
      // A late response must not replace a newer upload or a cleared quote.
      setProof(current => current !== pending ? current : url ? { ...pending, url } : null);
    };
  }

  return {
    beginProofUpload,
    clearProof: () => setProof(null),
    paymentProofUrl: proof?.url ?? '',
    proofPreview: preview,
    isUploadingProof: !!proof && !proof.url,
  };
}
