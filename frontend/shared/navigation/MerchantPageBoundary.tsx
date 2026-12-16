import { createContext, Suspense, useContext, type ReactNode } from 'react';

const MerchantGate = createContext<ReactNode>(null);

// Share the device's existing splash between lazy routes and their initial data load.
export function MerchantPageBoundary({ fallback, children }: { fallback: ReactNode; children: ReactNode }) {
  return (
    <MerchantGate.Provider value={fallback}>
      <Suspense fallback={fallback}>{children}</Suspense>
    </MerchantGate.Provider>
  );
}

export function MerchantPageLoading() {
  return useContext(MerchantGate);
}
