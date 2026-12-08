import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import '../../shared/theme/editorialStorefrontThemes.css';
import '../../shared/theme/modularStorefrontEngine.css';
import { ErrorBoundary } from './components/ErrorBoundary';

export const TABLET_BUILD_VERSION = '2.1.0';
if (!(window as any).__IS_OAUTH_POPUP_CALLBACK__) {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <ErrorBoundary sectionName="Aplikasi Catavor Tablet" isRoot>
        <App />
      </ErrorBoundary>
    </StrictMode>,
  );
}
