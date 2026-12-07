import React from 'react';
import { Check, LayoutTemplate } from 'lucide-react';
import { ABOUT_LAYOUTS, type AboutLayoutId } from './storefrontThemeStudio';

export interface SharedAboutLayoutPickerProps {
  value: AboutLayoutId;
  onChange: (nextLayout: AboutLayoutId) => void;
  formFactor?: 'desktop' | 'tablet' | 'mobile';
  showHeader?: boolean;
  helperText?: string;
}

const renderWireframe = (layoutId: AboutLayoutId, active: boolean) => {
  const accent = active ? 'var(--primary)' : 'var(--text-muted)';
  const subtle = active ? 'var(--primary-glow)' : 'var(--bg-deep)';
  const border = active ? 'var(--primary)' : 'var(--border-light)';

  if (layoutId === 'editorial') {
    return (
      <div
        aria-hidden="true"
        style={{
          width: '100%',
          height: '52px',
          borderRadius: '7px',
          border: `1px solid ${border}`,
          backgroundColor: 'var(--bg-deep)',
          padding: '6px 8px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '4px',
        }}
      >
        <span style={{ width: '12px', height: '12px', borderRadius: '50%', backgroundColor: accent, opacity: 0.85 }} />
        <span style={{ width: '48%', height: '4px', borderRadius: '99px', backgroundColor: accent }} />
        <span style={{ width: '68%', height: '3px', borderRadius: '99px', backgroundColor: border }} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '3px', width: '82%', marginTop: '2px' }}>
          <span style={{ height: '10px', borderRadius: '3px', backgroundColor: subtle, border: `1px solid ${border}` }} />
          <span style={{ height: '10px', borderRadius: '3px', backgroundColor: subtle, border: `1px solid ${border}` }} />
          <span style={{ height: '10px', borderRadius: '3px', backgroundColor: subtle, border: `1px solid ${border}` }} />
        </div>
      </div>
    );
  }

  if (layoutId === 'showcase') {
    return (
      <div
        aria-hidden="true"
        style={{
          width: '100%',
          height: '52px',
          borderRadius: '7px',
          border: `1px solid ${border}`,
          backgroundColor: 'var(--bg-deep)',
          padding: '6px 8px',
          display: 'flex',
          flexDirection: 'column',
          gap: '5px',
        }}
      >
        <div
          style={{
            height: '20px',
            borderRadius: '4px',
            backgroundColor: subtle,
            border: `1px solid ${border}`,
            padding: '0 6px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span style={{ width: '44%', height: '4px', borderRadius: '99px', backgroundColor: accent }} />
          <span style={{ width: '20px', height: '8px', borderRadius: '99px', backgroundColor: accent }} />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.8fr', gap: '4px', flex: 1 }}>
          <span style={{ borderRadius: '3px', backgroundColor: 'var(--bg-card)', border: `1px solid ${border}` }} />
          <span style={{ borderRadius: '3px', backgroundColor: 'var(--bg-card)', border: `1px solid ${border}` }} />
        </div>
      </div>
    );
  }

  if (layoutId === 'compact') {
    return (
      <div
        aria-hidden="true"
        style={{
          width: '100%',
          height: '52px',
          borderRadius: '7px',
          border: `1px solid ${border}`,
          backgroundColor: 'var(--bg-deep)',
          padding: '6px 8px',
          display: 'grid',
          gridTemplateColumns: '0.95fr 1.25fr',
          gap: '5px',
        }}
      >
        <div
          style={{
            borderRadius: '4px',
            backgroundColor: subtle,
            border: `1px solid ${border}`,
            padding: '4px',
            display: 'flex',
            flexDirection: 'column',
            gap: '3px',
          }}
        >
          <span style={{ width: '75%', height: '4px', borderRadius: '99px', backgroundColor: accent }} />
          <span style={{ width: '100%', height: '6px', borderRadius: '3px', backgroundColor: 'var(--bg-card)' }} />
          <span style={{ width: '100%', height: '6px', borderRadius: '3px', backgroundColor: 'var(--bg-card)' }} />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <span style={{ flex: 1, borderRadius: '4px', backgroundColor: 'var(--bg-card)', border: `1px solid ${border}` }} />
          <span style={{ height: '14px', borderRadius: '4px', backgroundColor: 'var(--bg-card)', border: `1px solid ${border}` }} />
        </div>
      </div>
    );
  }

  // Default: bento
  return (
    <div
      aria-hidden="true"
      style={{
        width: '100%',
        height: '52px',
        borderRadius: '7px',
        border: `1px solid ${border}`,
        backgroundColor: 'var(--bg-deep)',
        padding: '6px 8px',
        display: 'grid',
        gridTemplateColumns: '1.35fr 0.85fr',
        gap: '5px',
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <div style={{ flex: 1, borderRadius: '4px', backgroundColor: 'var(--bg-card)', border: `1px solid ${border}`, padding: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
          <span style={{ width: '9px', height: '9px', borderRadius: '3px', backgroundColor: accent }} />
          <span style={{ flex: 1, height: '4px', borderRadius: '99px', backgroundColor: accent }} />
        </div>
        <span style={{ height: '14px', borderRadius: '4px', backgroundColor: 'var(--bg-card)', border: `1px solid ${border}` }} />
      </div>
      <div style={{ borderRadius: '4px', backgroundColor: subtle, border: `1px solid ${border}` }} />
    </div>
  );
};

export const SharedAboutLayoutPicker: React.FC<SharedAboutLayoutPickerProps> = ({
  value,
  onChange,
  formFactor = 'desktop',
  showHeader = true,
  helperText,
}) => {
  const isMobile = formFactor === 'mobile';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
      {showHeader && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-primary)' }}>
            <LayoutTemplate size={15} style={{ color: 'var(--primary)' }} />
            <span>Tata Letak Halaman Tentang Kami</span>
          </div>
          {helperText && (
            <p style={{ margin: 0, fontSize: '0.73rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
              {helperText}
            </p>
          )}
        </div>
      )}

      <div
        role="radiogroup"
        aria-label="Pilihan tata letak halaman Tentang Kami"
        style={{
          display: 'grid',
          gridTemplateColumns: isMobile ? '1fr' : 'repeat(2, minmax(0, 1fr))',
          gap: '0.6rem',
        }}
      >
        {ABOUT_LAYOUTS.map((al) => {
          const active = value === al.id;
          return (
            <button
              key={al.id}
              type="button"
              role="radio"
              aria-checked={active}
              data-about-layout-option={al.id}
              onClick={() => onChange(al.id)}
              style={{
                minHeight: '44px',
                textAlign: 'left',
                padding: '0.75rem 0.85rem',
                borderRadius: '10px',
                border: active ? '2px solid var(--primary)' : '1px solid var(--border-light)',
                backgroundColor: 'var(--bg-card)',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.45rem',
                boxShadow: active ? '0 0 0 3px var(--primary-glow)' : 'none',
                transition: 'all 0.16s ease',
              }}
            >
              {renderWireframe(al.id, active)}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem', width: '100%' }}>
                <span style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                  {al.name}
                </span>
                <span
                  style={{
                    fontSize: '0.64rem',
                    fontWeight: 700,
                    padding: '0.12rem 0.45rem',
                    borderRadius: '999px',
                    backgroundColor: active ? 'var(--primary)' : 'var(--bg-deep)',
                    color: active ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.2rem',
                    flexShrink: 0,
                  }}
                >
                  {active ? <Check size={10} /> : null}
                  {al.tag}
                </span>
              </div>
              <span style={{ fontSize: '0.71rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                {al.desc}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
