import { useEffect } from 'react';
import { syncLcpPreloadLink, type MinimalHeadDoc } from './lcpPreload';

/**
 * Conditionally maintains a deduplicated high-priority `<link rel="preload" as="image">`
 * in `document.head` when an LCP hero cover or product detail hero image becomes active.
 */
export function useLcpImagePreload(imageUrl?: string | null, enabled = true): void {
  useEffect(() => {
    if (!enabled || typeof document === 'undefined') return;
    return syncLcpPreloadLink(document as unknown as MinimalHeadDoc, imageUrl);
  }, [imageUrl, enabled]);
}
