import React, { type ReactNode } from 'react';
import { SharedErrorBoundary } from '../../../shared/feedback/SharedErrorBoundary';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
  sectionName?: string;
  isRoot?: boolean;
  onReset?: () => void;
}

export const ErrorBoundary: React.FC<ErrorBoundaryProps> = ({
  children,
  fallback,
  sectionName,
  isRoot,
  onReset,
}) => (
  <SharedErrorBoundary
    formFactor="desktop"
    fallback={fallback}
    sectionName={sectionName}
    isRoot={isRoot}
    onReset={onReset}
  >
    {children}
  </SharedErrorBoundary>
);
