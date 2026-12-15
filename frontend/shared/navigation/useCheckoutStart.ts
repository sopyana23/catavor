import { useLayoutEffect, useRef } from 'react';

/** Reset only on entry. A modal must not move the merchant page behind it. */
export function useCheckoutStart(active: boolean, modal = false) {
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!active) return;
    const reset = () => {
      let node: HTMLElement | null = root.current;
      while (node && node !== document.body) {
        if (node.scrollTop) node.scrollTo({ top: 0, behavior: 'instant' });
        if (modal) return;
        node = node.parentElement;
      }
      if (!modal) window.scrollTo({ top: 0, behavior: 'instant' });
    };
    reset();
    // History restoration may run after React commits a popstate transition.
    const frame = requestAnimationFrame(reset);
    return () => cancelAnimationFrame(frame);
  }, [active, modal]);
  return root;
}
