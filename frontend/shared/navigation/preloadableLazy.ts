import React from 'react';
import { createCachedModuleLoader } from './preloadableLoader';

export interface PreloadableLazyHandle<T extends React.ComponentType<any>> {
  Component: React.FC<React.ComponentProps<T>>;
  preload: () => Promise<{ default: T }>;
  isLoaded: () => boolean;
}

/**
 * Wraps React.lazy so once `preload()` resolves, subsequent mounts render
 * synchronously without triggering a 1-frame Suspense fallback flash.
 */
export function createPreloadableLazy<T extends React.ComponentType<any>>(
  loader: () => Promise<{ default: T }>,
): PreloadableLazyHandle<T> {
  const handle = createCachedModuleLoader<T>(loader);
  const Lazy = React.lazy(handle.load);

  const Component: React.FC<React.ComponentProps<T>> = (props) => {
    const Resolved = handle.getResolved();
    if (Resolved) {
      return React.createElement(Resolved, props);
    }
    return React.createElement(Lazy as React.ComponentType<any>, props);
  };

  return {
    Component,
    preload: handle.load,
    isLoaded: () => handle.getResolved() !== null,
  };
}
