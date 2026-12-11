import React, { type ErrorInfo, type ReactNode } from 'react';
import { SharedErrorBoundary } from '../../../shared/feedback/SharedErrorBoundary';
import { reportClientError } from '../utils/crashReporter';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
  sectionName?: string;
  isRoot?: boolean;
  onReset?: () => void;
  onError?: (error: Error, errorInfo: ErrorInfo, errorCode: string) => void;
}

export const ErrorBoundary: React.FC<ErrorBoundaryProps> = ({
  children,
  fallback,
  sectionName,
  isRoot,
  onReset,
  onError,
}) => (
  <SharedErrorBoundary
    formFactor="desktop"
    fallback={fallback}
    sectionName={sectionName}
    isRoot={isRoot}
    onReset={onReset}
    onError={(error, errorInfo, errorCode) => {
      reportClientError({
        message: error?.message || String(error),
        stack: [error?.stack, errorInfo?.componentStack].filter(Boolean).join('\n'),
        section: sectionName || (isRoot ? 'Root (Desktop)' : 'Section (Desktop)'),
        component: errorInfo?.componentStack?.split('\n')[1]?.trim() || '',
        tags: errorCode ? [errorCode] : undefined,
      });
      onError?.(error, errorInfo, errorCode);
    }}
  >
    {children}
  </SharedErrorBoundary>
);
