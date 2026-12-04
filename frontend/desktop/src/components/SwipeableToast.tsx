import React from 'react';
import {
  SharedSwipeableToast,
  type ToastItem,
} from '../../../shared/feedback/SharedSwipeableToast';
export { compactToastMessage } from '../../../shared/feedback/toastHelpers';
export type { ToastItem };

interface SwipeableToastProps {
  toast: ToastItem | null;
  onClose: () => void;
  position?: 'top' | 'bottom';
  className?: string;
}

export const SwipeableToast: React.FC<SwipeableToastProps> = (props) => (
  <SharedSwipeableToast {...props} formFactor="desktop" />
);
