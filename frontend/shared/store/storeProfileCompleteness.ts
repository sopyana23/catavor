/**
 * Computes profile completeness metrics strictly from saved store settings
 * (or fallback snapshot) so unsaved form typing never inflates persisted
 * store readiness prematurely.
 */

export interface StoreCompletenessSnapshot {
  store_title?: string | null;
  store_slogan?: string | null;
  whatsapp_number?: string | null;
  official_website?: string | null;
  about_description?: string | null;
  about_location?: string | null;
  about_hours?: string | null;
  store_theme?: string | null;
  slug?: string | null;
}

export interface ProfileCompletenessItem {
  id: 'identity' | 'contact' | 'about' | 'theme';
  label: string;
  done: boolean;
}

export interface ProfileCompletenessResult {
  items: ProfileCompletenessItem[];
  completedCount: number;
  totalCount: number;
  progressPct: number;
  hasUnsavedDraftChanges: boolean;
}

const COMPARE_KEYS: Array<keyof StoreCompletenessSnapshot> = [
  'store_title',
  'store_slogan',
  'whatsapp_number',
  'official_website',
  'about_description',
  'about_location',
  'about_hours',
  'store_theme',
];

function cleanStr(v: unknown): string {
  return typeof v === 'string' ? v.trim() : '';
}

export function computeStoreProfileCompleteness(params: {
  savedSettings?: StoreCompletenessSnapshot | null;
  draftSettings?: StoreCompletenessSnapshot | null;
  themeLabel: string;
}): ProfileCompletenessResult {
  const { savedSettings, draftSettings, themeLabel } = params;
  // Evaluate completeness strictly from savedSettings when available so
  // unsaved keystrokes do not claim 100% completion prior to saving.
  const source = savedSettings && Object.keys(savedSettings).length > 0 ? savedSettings : draftSettings;

  const hasIdentity = Boolean(cleanStr(source?.store_title) && cleanStr(source?.store_slogan));
  const hasContact = Boolean(cleanStr(source?.whatsapp_number) || cleanStr(source?.official_website));
  // Require both narrative description AND location before marking "Profil & Lokasi Tentang Kami" done.
  const hasAbout = Boolean(cleanStr(source?.about_description) && cleanStr(source?.about_location));
  const hasTheme = Boolean(cleanStr(source?.store_theme));

  const items: ProfileCompletenessItem[] = [
    { id: 'identity', label: 'Identitas & Slogan Utama', done: hasIdentity },
    { id: 'contact', label: 'Saluran WhatsApp / Kontak', done: hasContact },
    { id: 'about', label: 'Profil & Lokasi Tentang Kami', done: hasAbout },
    { id: 'theme', label: `Tema Visual (${themeLabel})`, done: hasTheme },
  ];

  const completedCount = items.filter((item) => item.done).length;
  const totalCount = items.length;
  const progressPct = Math.round((completedCount / totalCount) * 100);

  const hasUnsavedDraftChanges = Boolean(
    savedSettings &&
    draftSettings &&
    COMPARE_KEYS.some((key) => cleanStr(savedSettings[key]) !== cleanStr(draftSettings[key])),
  );

  return {
    items,
    completedCount,
    totalCount,
    progressPct,
    hasUnsavedDraftChanges,
  };
}
