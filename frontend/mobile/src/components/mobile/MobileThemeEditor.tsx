import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft, Check, ChevronLeft, ChevronRight, Grid2x2, LayoutTemplate, Maximize2,
  Minimize2, Monitor, Palette, RotateCcw, Shuffle, SlidersHorizontal, Smartphone, Type, Undo2,
} from 'lucide-react';
import type { MobileStudioProps, StudioSection } from '../../../../shared/theme/SharedThemeStudioPanel';
import {
  FONT_PAIRING_MAP, PALETTE_MAP, SURFACE_STYLES, TEMPLATE_CATEGORIES, THEME_STUDIO_TEMPLATES,
  resolveAccessibleAccent, resolveCardRatioDisplayLabel, type StorefrontThemeConfig,
} from '../../../../shared/theme/storefrontThemeStudio';
import { ImpactConfirmDialog } from '../../../../shared/admin/ImpactConfirmDialog';
import { MobileCustomSelect } from '../MobileCustomSelect';
import { smartBack, useModalBackHandler } from '../../utils/navigation';
import './MobileMerchantHeader.css';
import './MobileThemeEditor.css';

const axes = {
  color: { name: 'Warna', Icon: Palette, parts: { palette: 'Palet warna', accent: 'Warna merek' } },
  typography: { name: 'Tulisan', Icon: Type, parts: { fonts: 'Jenis tulisan' } },
  surface: { name: 'Gaya kartu', Icon: Grid2x2, parts: {
    surface: 'Bentuk kartu', ornament: 'Ornamen', canvas: 'Latar halaman', detail: 'Latar detail item',
  } },
  layout: { name: 'Tata letak', Icon: LayoutTemplate, parts: {
    phone: 'Kolom HP & orientasi', ratio: 'Rasio foto', header: 'Header etalase',
    density: 'Informasi kartu', about: 'Tentang Kami', desktop: 'Ukuran desktop & tablet', advanced: 'Pengaturan lanjutan',
  } },
} as const;
type Axis = keyof typeof axes;
const axisKeys = Object.keys(axes) as Axis[];
const categories = TEMPLATE_CATEGORIES.map(({ id, label }) => ({
  value: id, label: id === 'all' ? 'Semua kategori' : label,
  count: THEME_STUDIO_TEMPLATES.filter(t => id === 'all' || t.category === id).length,
})).filter(option => option.count > 0);
const views = [
  { value: 'catalog-mobile', label: 'Etalase · HP' },
  { value: 'about-mobile', label: 'Tentang Kami · HP' },
  { value: 'catalog-desktop', label: 'Etalase · Desktop' },
  { value: 'about-desktop', label: 'Tentang Kami · Desktop' },
];
const flatTrigger = { background: 'transparent', border: 0, padding: '0 2px', gap: 4, fontSize: '0.81rem' };

function TemplateGallery({ studio, category }: { studio: MobileStudioProps; category: string }) {
  return (
    <div className="mte-gallery">
      {THEME_STUDIO_TEMPLATES.filter(t => category === 'all' || t.category === category).map(t => {
        const c = t.config;
        const palette = PALETTE_MAP[c.palette];
        const font = FONT_PAIRING_MAP[c.font_pairing];
        const accent = resolveAccessibleAccent(c.accent_color, c.palette)?.primary || palette.primary;
        const selected = t.id === studio.draft.template_id;
        const horizontal = c.card_orientation === 'horizontal';
        return (
          <button key={t.id} type="button" data-template-id={t.id} aria-pressed={selected}
            onClick={() => { studio.selectPage('catalog'); studio.applyTemplate(t.id, c); }} aria-label={t.name}>
            <span className="mte-mini" aria-hidden="true" style={{
              background: palette.bgDeep, color: palette.textPrimary, fontFamily: font.headingFamily,
              textAlign: c.hero_layout === 'centered' ? 'center' : 'left',
            }}>
              <strong>{studio.title}</strong>
              <span className="mte-mini-items" data-row={horizontal}>
                {[0, 1].map(i => <span key={i} style={{
                  background: palette.bgCard, borderColor: palette.borderLight,
                  borderRadius: SURFACE_STYLES.find(s => s.id === c.surface_style)?.previewRadius,
                }}><i style={{ backgroundColor: accent }} /><b style={{ backgroundColor: palette.textPrimary }} /></span>)}
              </span>
            </span>
            <span className="mte-name">{t.name}{selected && <Check size={16} />}</span>
          </button>
        );
      })}
    </div>
  );
}

// The shared panel owns all draft changes, including presets, sliders and reset.
function useUndo(draft: StorefrontThemeConfig, persisted: StorefrontThemeConfig) {
  const saved = JSON.stringify(persisted);
  const [state, setState] = useState({ current: draft, saved, past: [] as StorefrontThemeConfig[] });
  if (state.saved !== saved) {
    setState({ current: draft, saved, past: [] });
  } else if (state.current !== draft) {
    const changed = JSON.stringify(state.current) !== JSON.stringify(draft);
    setState({ current: draft, saved, past: changed ? [...state.past.slice(-19), state.current] : state.past });
  }
  const previous = state.past.at(-1);
  return previous && (() => {
    setState({ current: previous, saved, past: state.past.slice(0, -1) });
    return previous;
  });
}

export function MobileThemeEditor(studio: MobileStudioProps) {
  const { draft, axis, selectAxis, selectPage, selectViewport, busy, dirty } = studio;
  const [custom, setCustom] = useState(() =>
    axis !== 'templates' || new URLSearchParams(location.search).get('studio') === 'custom',
  );
  const [section, setSection] = useState<StudioSection>(studio.page === 'about' ? 'about' : 'phone');
  const [category, setCategory] = useState('all');
  const [expanded, setExpanded] = useState(false);
  const [confirm, setConfirm] = useState<'reset' | 'exit' | null>(null);
  const [backEpoch, setBackEpoch] = useState(0);
  const exitRequested = useRef(false);
  const preview = useRef<HTMLDivElement>(null);
  const undo = useUndo(draft, studio.persisted);
  const inDetail = axis !== 'templates';
  const current = inDetail ? axes[axis] : null;
  const parts = current ? Object.entries(current.parts).map(([value, label]) => ({ value, label })) : [];
  const hasChanges = dirty || studio.invalidAccent;
  const guarded = Boolean(hasChanges || custom || inDetail || expanded || confirm || busy);
  const isDark = document.documentElement.dataset.theme?.includes('dark') || document.body.dataset.theme?.includes('dark') || false;
  const exit = () => smartBack(studio.slug ? '/' + encodeURIComponent(studio.slug) + '/admin/settings' : '/admin/settings');

  // Keep one history entry for the active editor step. Option sheets add their own above it.
  useModalBackHandler({
    isOpen: guarded,
    modalId: 'theme_editor_' + backEpoch,
    lockScroll: false,
    onClose: () => {
      if (exitRequested.current) {
        // Let the modal pop finish before the router handles the actual page navigation.
        window.setTimeout(exit, 50);
        return;
      }
      setBackEpoch(n => n + 1);
      if (busy) return;
      if (confirm) setConfirm(null);
      else if (expanded) setExpanded(false);
      else if (inDetail) selectAxis('templates');
      else if (custom) setCustom(false);
      else if (hasChanges) setConfirm('exit');
    },
  });
  useEffect(() => {
    const url = new URL(window.location.href);
    if (custom) url.searchParams.set('studio', 'custom');
    else url.searchParams.delete('studio');
    if (url.href !== window.location.href) window.history.replaceState(window.history.state, '', url);
  }, [custom, backEpoch]);

  useEffect(() => {
    if (!hasChanges) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = true; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [hasChanges]);

  useLayoutEffect(() => {
    preview.current?.querySelector('[data-studio-preview]')?.scrollTo(0, 0);
    preview.current?.scrollTo(0, 0);
  }, [studio.page, studio.viewport, expanded, section]);
  const openPart = (next: StudioSection) => {
    setSection(next);
    if (next === 'about') selectPage('about');
    else if (next in axes.layout.parts) selectPage('catalog');
    if (next === 'phone') selectViewport('mobile');
    if (next === 'desktop') selectViewport('desktop');
  };
  const openAxis = (id: Axis) => {
    selectAxis(id);
    openPart(Object.keys(axes[id].parts)[0] as StudioSection);
  };
  const summary = {
    color: [PALETTE_MAP[draft.palette].name, draft.accent_color].filter(Boolean).join(' · '),
    typography: [FONT_PAIRING_MAP[draft.font_pairing].headingLabel, FONT_PAIRING_MAP[draft.font_pairing].bodyLabel].join(' · '),
    surface: SURFACE_STYLES.find(s => s.id === draft.surface_style)?.name,
    layout: 'HP · ' + (draft.card_orientation === 'horizontal' ? '1' : draft.mobile_columns || '2') +
      ' kolom · Foto ' + resolveCardRatioDisplayLabel(draft.card_ratio, draft.card_custom_ratio),
  };
  const goBack = () => guarded ? window.history.back() : exit();
  const template = THEME_STUDIO_TEMPLATES.find(t => t.id === draft.template_id);
  return createPortal(
    <div className="mte" data-expanded={expanded}>
      <header className="merchant-title-bar">
        <button type="button" aria-label="Kembali" disabled={busy} onClick={goBack}><ArrowLeft /></button>
        <h2>{expanded ? 'Pratinjau' : 'Tema & Tampilan'}</h2>
        <button type="button" aria-label="Reset tema" disabled={busy} onClick={() => setConfirm('reset')}><RotateCcw /></button>
      </header>
      <div className="mte-preview-tools">
        <MobileCustomSelect searchable={false} value={studio.page + '-' + studio.viewport} options={views} isDark={isDark}
          title="Pratinjau halaman" triggerStyle={flatTrigger} disabled={busy}
          icon={studio.viewport === 'mobile' ? <Smartphone size={16} /> : <Monitor size={16} />}
          onChange={value => {
            selectPage(value.startsWith('about') ? 'about' : 'catalog');
            selectViewport(value.endsWith('mobile') ? 'mobile' : 'desktop');
          }} />
        <button type="button" onClick={() => setExpanded(!expanded)}>
          {expanded ? <Minimize2 /> : <Maximize2 />} {expanded ? 'Perkecil' : 'Perbesar'}
        </button>
      </div>
      <div ref={preview} className="mte-preview" aria-label="Pratinjau langsung etalase publik">
        {studio.sample && studio.page === 'catalog' && expanded && <small className="mte-example">Pratinjau dengan produk contoh</small>}
        {studio.preview}
      </div>
      <div className="mte-edit" hidden={expanded} inert={busy}>
        {!current ? (
          <nav className="mte-tabs" aria-label="Editor tampilan">
            <button type="button" aria-pressed={!custom} onClick={() => setCustom(false)}>Template</button>
            <button type="button" aria-pressed={custom} onClick={() => setCustom(true)}>Sesuaikan</button>
          </nav>
        ) : (
          <div className="mte-detail-bar">
            <button aria-label="Kembali ke Sesuaikan" type="button" onClick={goBack}><ChevronLeft />{current.name}</button>
            {parts.length > 1 && <MobileCustomSelect searchable={false} value={section} options={parts} title={current.name}
              icon={<SlidersHorizontal size={15} />} isDark={isDark} triggerStyle={flatTrigger}
              onChange={value => openPart(value as StudioSection)} />}
          </div>
        )}
        <div className="mte-templates" hidden={custom || inDetail}>
          <div className="mte-line">
            <MobileCustomSelect searchable={false} title="Kategori template" options={categories} value={category} isDark={isDark}
              triggerStyle={flatTrigger} onChange={setCategory} />
            <button type="button" data-testid="studio-surprise-me-btn" onClick={() => {
              studio.selectPage('catalog');
              studio.randomize();
              setCategory('all');
            }}><Shuffle /> Acak</button>
          </div>
          <div className="mte-scroll" key={category}><TemplateGallery studio={studio} category={category} /></div>
        </div>
        <div className="mte-scroll mte-summary" hidden={!custom || inDetail}>
          <div className="mte-line"><strong>{template?.name || 'Gaya kustom'}</strong>
            <small>{hasChanges ? 'Belum diterapkan' : 'Aktif'}</small>
          </div>
          {axisKeys.map(id => {
            const { name, Icon } = axes[id];
            return <button key={id} type="button" onClick={() => openAxis(id)}>
              <Icon /><span>{name}<small>{summary[id]}</small></span><ChevronRight />
            </button>;
          })}
        </div>
        {current && <div className="mte-scroll mte-options" key={section} data-section={section}>
          {studio.controls(section)}
        </div>}
      </div>
      <footer hidden={expanded}>
        <button type="button" aria-label="Urungkan perubahan" disabled={busy || !undo}
          onClick={() => undo && studio.restore(undo())}><Undo2 /></button>
        <button type="button" data-testid="studio-save-theme-btn" disabled={busy || !dirty || studio.invalidAccent}
          onClick={studio.save}>{busy ? 'Menyimpan…' : studio.invalidAccent ? 'Periksa warna merek' : dirty ? 'Terapkan ke etalase' : 'Tema aktif'}</button>
      </footer>
      <ImpactConfirmDialog device="mobile" open={!!confirm} isDark={isDark}
        title={confirm === 'exit' ? 'Buang perubahan?' : 'Reset ke tema bawaan?'}
        subtitle={confirm === 'exit' ? 'Perubahan belum diterapkan ke etalase.' : 'Anda bisa melihat hasilnya sebelum menerapkan.'}
        cancelLabel={confirm === 'exit' ? 'Lanjut edit' : 'Batal'}
        confirmLabel={confirm === 'exit' ? 'Buang perubahan' : 'Reset tema'}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (confirm === 'exit') {
            exitRequested.current = true;
            window.history.back();
          } else {
            studio.reset();
            setConfirm(null);
          }
        }} />
    </div>, document.body,
  );
}
