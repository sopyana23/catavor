import { useEffect, useLayoutEffect, useRef, useState } from 'react';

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

  // Guard notifications as well as state when the request outlives its quote.
  const active = useRef<CheckoutProof | null>(null);
  useLayoutEffect(() => {
    active.current = proof;
    return () => { active.current = null; };
  }, [proof]);

  const preview = proof?.preview;
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  function beginProofUpload(file: File) {
    const pending = { quote, preview: URL.createObjectURL(file), url: '' };
    active.current = pending;
    setProof(pending);
    return (url?: string) => {
      if (active.current !== pending) return false;
      setProof(current => current !== pending ? current : url ? { ...pending, url } : null);
      return true;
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
