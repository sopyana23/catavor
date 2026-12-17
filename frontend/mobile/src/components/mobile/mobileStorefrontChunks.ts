import { createPreloadableLazy } from '../../../../shared/navigation/preloadableLazy';

export const mobileStorefrontCatalogLazy = createPreloadableLazy(() =>
  import('./MobileStorefrontCatalogView').then((m) => ({ default: m.MobileStorefrontCatalogView })),
);

export const mobileStorefrontAboutLazy = createPreloadableLazy(() =>
  import('./MobileStorefrontAboutTab').then((m) => ({ default: m.MobileStorefrontAboutTab })),
);
