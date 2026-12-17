import { createPreloadableLazy } from '../../../shared/navigation/preloadableLazy';

export const desktopStorefrontAboutLazy = createPreloadableLazy(() => import('../views/DesktopStorefrontAboutTab').then(m => ({ default: m.DesktopStorefrontAboutTab })));
