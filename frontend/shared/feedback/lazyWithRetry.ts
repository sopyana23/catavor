import React, { type ComponentType, type LazyExoticComponent } from 'react';
import { retryDynamicImport } from './resilientHelpers';

export { readSafeLocalJson, retryDynamicImport, safeParseJson } from './resilientHelpers';

export interface LazyRetryOptions {
  retries?: number;
  delayMs?: number;
}

export function lazyWithRetry<T extends ComponentType<any>>(
  importer: () => Promise<{ default: T }>,
  options?: LazyRetryOptions,
): LazyExoticComponent<T> {
  const retries = options?.retries ?? 2;
  const delayMs = options?.delayMs ?? 180;
  return React.lazy(() => retryDynamicImport(importer, retries, delayMs));
}
