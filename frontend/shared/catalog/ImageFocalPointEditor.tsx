import React, { useRef, useState } from 'react';
import { Check, Crosshair, RotateCcw } from 'lucide-react';
import {
  DEFAULT_IMAGE_FOCUS,
  formatImageFocusCoords,
  parseImageFocusCoords,
} from './productFocusAndPromo';

export interface ImageFocalPointEditorProps {
  imageUrl: string;
  focus: string;
  onChange: (nextFocus: string) => void;
  onClose?: () => void;
  compact?: boolean;
}

const QUICK_FOCUS_PRESETS: ReadonlyArray<{ label: string; value: string }> = [
  { label: 'Atas', value: '50% 15%' },
  { label: 'Tengah', value: '50% 50%' },
  { label: 'Bawah', value: '50% 85%' },
  { label: 'Kiri', value: '20% 50%' },
  { label: 'Kanan', value: '80% 50%' },
];

/**
 * Inline interactive 1:1 focal-point selector (`X% Y%`) for product thumbnails.
 * Uses direct click/drag coordinate mapping without spawning stacked modals on mobile.
 */
export const ImageFocalPointEditor: React.FC<ImageFocalPointEditorProps> = ({
  imageUrl,
  focus,
  onChange,
  onClose,
  compact = false,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const coords = parseImageFocusCoords(focus);

  const updateFromPointer = (clientX: number, clientY: number) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const xPct = ((clientX - rect.left) / rect.width) * 100;
    const yPct = ((clientY - rect.top) / rect.height) * 100;
    onChange(formatImageFocusCoords(xPct, yPct));
  };

  return (
    <div
      style={{
        marginTop: '0.5rem',
        padding: compact ? '0.75rem' : '0.85rem 1rem',
        borderRadius: '0.65rem',
        border: '1px solid var(--border-light)',
        backgroundColor: 'var(--bg-card)',
        display: 'flex',
        flexDirection: compact ? 'column' : 'row',
        gap: compact ? '0.75rem' : '1rem',
        alignItems: compact ? 'stretch' : 'center',
      }}
    >
      {/* Interactive 1:1 Target Canvas */}
      <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', justifyContent: compact ? 'center' : 'flex-start' }}>
        <div
          ref={stageRef}
          role="slider"
          aria-label="Pilih titik fokus foto produk"
          aria-valuetext={`${coords.x}% horizontal, ${coords.y}% vertikal`}
          tabIndex={0}
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture?.(e.pointerId);
            setIsDragging(true);
            updateFromPointer(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (!isDragging) return;
            updateFromPointer(e.clientX, e.clientY);
          }}
          onPointerUp={() => setIsDragging(false)}
          onPointerCancel={() => setIsDragging(false)}
          style={{
            position: 'relative',
            width: compact ? '148px' : '156px',
            height: compact ? '148px' : '156px',
            borderRadius: '0.65rem',
            overflow: 'hidden',
            border: '1.5px solid var(--primary)',
            backgroundColor: 'var(--bg-deep)',
            cursor: 'crosshair',
            touchAction: 'none',
            userSelect: 'none',
            flexShrink: 0,
          }}
        >
          <img
            src={imageUrl}
            alt="Area titik fokus"
            draggable={false}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              display: 'block',
              pointerEvents: 'none',
            }}
          />
          {/* Subtle rule-of-thirds overlay */}
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              pointerEvents: 'none',
              backgroundImage:
                'linear-gradient(to right, transparent 33%, rgba(255,255,255,0.22) 33.4%, transparent 33.8%, transparent 66%, rgba(255,255,255,0.22) 66.4%, transparent 66.8%), linear-gradient(to bottom, transparent 33%, rgba(255,255,255,0.22) 33.4%, transparent 33.8%, transparent 66%, rgba(255,255,255,0.22) 66.4%, transparent 66.8%)',
            }}
          />
          {/* Focal point crosshair marker */}
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: `${coords.x}%`,
              top: `${coords.y}%`,
              transform: 'translate(-50%, -50%)',
              width: '22px',
              height: '22px',
              borderRadius: '999px',
              border: '2.5px solid #ffffff',
              backgroundColor: 'var(--primary, #2563eb)',
              boxShadow: '0 2px 8px rgba(0, 0, 0, 0.45)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              pointerEvents: 'none',
            }}
          >
            <span style={{ width: '5px', height: '5px', borderRadius: '999px', backgroundColor: '#ffffff' }} />
          </div>
        </div>

        {/* Live 1:1 Catalog Card Crop Preview */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
          <div
            style={{
              width: compact ? '96px' : '104px',
              height: compact ? '96px' : '104px',
              borderRadius: '0.65rem',
              overflow: 'hidden',
              border: '1px solid var(--border-light)',
              backgroundColor: 'var(--bg-deep)',
            }}
          >
            <img
              src={imageUrl}
              alt="Pratinjau crop kartu 1:1"
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                objectPosition: `${coords.x}% ${coords.y}%`,
                display: 'block',
              }}
            />
          </div>
          <span style={{ fontSize: '0.66rem', fontWeight: 700, color: 'var(--text-muted)' }}>
            Crop Kartu 1:1
          </span>
        </div>
      </div>

      {/* Controls & Quick Presets */}
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            <Crosshair size={14} style={{ color: 'var(--primary)' }} />
            <span>Titik Fokus ({coords.x}% {coords.y}%)</span>
          </div>
          <button
            type="button"
            onClick={() => onChange(DEFAULT_IMAGE_FOCUS)}
            style={{
              minHeight: compact ? '36px' : '30px',
              padding: '0.2rem 0.55rem',
              borderRadius: '0.4rem',
              border: '1px solid var(--border-light)',
              backgroundColor: 'var(--bg-deep)',
              color: 'var(--text-secondary)',
              fontSize: '0.7rem',
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.3rem',
              cursor: 'pointer',
            }}
          >
            <RotateCcw size={12} />
            <span>Reset Tengah</span>
          </button>
        </div>

        <p style={{ margin: 0, fontSize: '0.72rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
          Ketuk atau geser titik pada gambar untuk menentukan bagian yang diprioritaskan saat dipotong rasio 1:1.
        </p>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
          {QUICK_FOCUS_PRESETS.map((preset) => {
            const active = `${coords.x}% ${coords.y}%` === preset.value;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => onChange(preset.value)}
                style={{
                  minHeight: compact ? '36px' : '32px',
                  padding: '0.2rem 0.6rem',
                  borderRadius: '999px',
                  border: active ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                  backgroundColor: active ? 'var(--primary-glow)' : 'var(--bg-deep)',
                  color: active ? 'var(--primary-strong, var(--primary))' : 'var(--text-secondary)',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {preset.label}
              </button>
            );
          })}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              style={{
                minHeight: compact ? '36px' : '32px',
                marginLeft: 'auto',
                padding: '0.25rem 0.75rem',
                borderRadius: '0.45rem',
                border: 'none',
                backgroundColor: 'var(--primary)',
                color: 'var(--on-primary, #ffffff)',
                fontSize: '0.72rem',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
                cursor: 'pointer',
              }}
            >
              <Check size={13} />
              <span>Selesai</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
