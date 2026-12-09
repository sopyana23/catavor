import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Globe, Search, X } from 'lucide-react';
import {
  DEFAULT_TIMEZONE,
  buildTimezoneSelectOptions,
  detectBrowserTimezone,
  filterTimezoneOptions,
  normalizeIANATimezone,
  type TimezoneOption,
} from './timezoneHelpers';

export interface SharedTimezonePickerProps {
  value: string;
  onChange: (nextTimezone: string) => void;
  browserTimezone?: string;
  inputId?: string;
  disabled?: boolean;
  touchFriendly?: boolean;
  minTriggerHeight?: number;
}

/**
 * Searchable worldwide IANA timezone combobox shared by Desktop and Tablet Store Settings.
 */
export const SharedTimezonePicker: React.FC<SharedTimezonePickerProps> = ({
  value,
  onChange,
  browserTimezone,
  inputId,
  disabled = false,
  touchFriendly = false,
  minTriggerHeight,
}) => {
  const generatedId = useId();
  const controlId = inputId || `tz-picker-${generatedId}`;
  const listboxId = `tz-listbox-${generatedId}`;

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const detectedTz = useMemo(() => browserTimezone || detectBrowserTimezone(), [browserTimezone]);
  const normalizedValue = normalizeIANATimezone(value || DEFAULT_TIMEZONE);

  const allOptions = useMemo(
    () => buildTimezoneSelectOptions(normalizedValue, detectedTz),
    [normalizedValue, detectedTz]
  );

  const selectedOption = useMemo(
    () => allOptions.find((opt) => opt.value === normalizedValue) || allOptions[0],
    [allOptions, normalizedValue]
  );

  const filteredOptions = useMemo(
    () => filterTimezoneOptions(allOptions, searchQuery),
    [allOptions, searchQuery]
  );

  const popularOptions = useMemo(
    () => filteredOptions.filter((opt) => opt.group === 'popular'),
    [filteredOptions]
  );

  const worldOptions = useMemo(
    () => filteredOptions.filter((opt) => opt.group === 'world'),
    [filteredOptions]
  );

  const orderedVisibleOptions = useMemo(
    () => [...popularOptions, ...worldOptions],
    [popularOptions, worldOptions]
  );

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [isOpen]);

  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
  if (prevIsOpen !== isOpen) {
    setPrevIsOpen(isOpen);
    if (isOpen) {
      const selectedIdx = orderedVisibleOptions.findIndex((o) => o.value === normalizedValue);
      setActiveIndex(selectedIdx >= 0 ? selectedIdx : 0);
    } else {
      setSearchQuery('');
    }
  }

  const maxVisibleIndex = Math.max(0, orderedVisibleOptions.length - 1);
  if (activeIndex > maxVisibleIndex) {
    setActiveIndex(maxVisibleIndex);
  }

  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 10);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

  const handleSelect = (opt: TimezoneOption) => {
    onChange(opt.value);
    setIsOpen(false);
    setSearchQuery('');
    triggerRef.current?.focus();
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (!isOpen) {
      if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        if (!disabled) setIsOpen(true);
      }
      return;
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      setIsOpen(false);
      triggerRef.current?.focus();
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((prev) =>
        orderedVisibleOptions.length === 0 ? 0 : (prev + 1) % orderedVisibleOptions.length
      );
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((prev) =>
        orderedVisibleOptions.length === 0
          ? 0
          : (prev - 1 + orderedVisibleOptions.length) % orderedVisibleOptions.length
      );
      return;
    }

    if (event.key === 'Enter') {
      const target = orderedVisibleOptions[activeIndex];
      if (target) {
        event.preventDefault();
        handleSelect(target);
      }
    }
  };

  const triggerHeight = minTriggerHeight ?? (touchFriendly ? 44 : 42);
  const rowMinHeight = touchFriendly ? 44 : 38;

  const renderGroup = (title: string, items: TimezoneOption[], indexOffset: number) => {
    if (items.length === 0) return null;
    return (
      <div>
        <div
          style={{
            padding: '0.45rem 0.75rem 0.3rem 0.75rem',
            fontSize: '0.68rem',
            fontWeight: 800,
            letterSpacing: '0.04em',
            textTransform: 'uppercase',
            color: 'var(--text-muted, #64748b)',
            backgroundColor: 'var(--bg-deep, #f8fafc)',
            borderBottom: '1px solid var(--border-light, rgba(148,163,184,0.2))',
          }}
        >
          {title}
        </div>
        {items.map((opt, localIdx) => {
          const flatIdx = indexOffset + localIdx;
          const isSelected = opt.value === normalizedValue;
          const isActive = flatIdx === activeIndex;
          return (
            <button
              key={opt.value}
              type="button"
              role="option"
              aria-selected={isSelected}
              onMouseEnter={() => setActiveIndex(flatIdx)}
              onClick={() => handleSelect(opt)}
              style={{
                width: '100%',
                minHeight: `${rowMinHeight}px`,
                padding: touchFriendly ? '0.55rem 0.75rem' : '0.45rem 0.75rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.6rem',
                border: 'none',
                borderBottom: '1px solid var(--border-light, rgba(148,163,184,0.12))',
                backgroundColor: isSelected
                  ? 'var(--primary-glow, rgba(16, 185, 129, 0.14))'
                  : isActive
                    ? 'var(--bg-card-hover, rgba(148, 163, 184, 0.12))'
                    : 'transparent',
                color: isSelected ? 'var(--primary, #10b981)' : 'var(--text-primary, #0f172a)',
                cursor: 'pointer',
                textAlign: 'left',
                boxSizing: 'border-box',
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1 }}>
                <span
                  style={{
                    fontSize: touchFriendly ? '0.84rem' : '0.82rem',
                    fontWeight: isSelected ? 700 : 500,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {opt.label}
                </span>
                <span
                  style={{
                    fontSize: '0.7rem',
                    color: 'var(--text-muted, #64748b)',
                    marginTop: '0.08rem',
                  }}
                >
                  {opt.value}
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexShrink: 0 }}>
                <span
                  style={{
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    padding: '0.12rem 0.42rem',
                    borderRadius: '0.35rem',
                    backgroundColor: 'var(--bg-deep, rgba(148, 163, 184, 0.14))',
                    border: '1px solid var(--border-light, rgba(148, 163, 184, 0.25))',
                    color: 'var(--text-secondary, #475569)',
                  }}
                >
                  {opt.shortLabel}
                </span>
                {isSelected && <Check size={15} strokeWidth={2.5} style={{ color: 'var(--primary, #10b981)' }} />}
              </div>
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <div ref={containerRef} onKeyDown={handleKeyDown} style={{ position: 'relative', width: '100%' }}>
      <button
        ref={triggerRef}
        id={controlId}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        onClick={() => !disabled && setIsOpen((prev) => !prev)}
        className="form-input"
        style={{
          width: '100%',
          minHeight: `${triggerHeight}px`,
          padding: touchFriendly ? '0.55rem 0.75rem' : '0.5rem 0.75rem',
          borderRadius: '0.5rem',
          backgroundColor: 'var(--bg-deep)',
          border: isOpen
            ? '1px solid var(--primary, #10b981)'
            : '1px solid var(--border-light)',
          color: 'var(--text-primary)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.6rem',
          textAlign: 'left',
          cursor: disabled ? 'not-allowed' : 'pointer',
          boxSizing: 'border-box',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', minWidth: 0, flex: 1 }}>
          <Globe size={15} style={{ color: 'var(--primary, #10b981)', flexShrink: 0 }} />
          <span
            style={{
              fontSize: touchFriendly ? '0.86rem' : '0.85rem',
              fontWeight: 600,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {selectedOption?.label || normalizedValue}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexShrink: 0 }}>
          <span
            style={{
              fontSize: '0.7rem',
              fontWeight: 700,
              padding: '0.14rem 0.45rem',
              borderRadius: '0.35rem',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-light)',
              color: 'var(--text-secondary)',
            }}
          >
            {selectedOption?.offsetLabel || 'UTC'}
          </span>
          <ChevronDown
            size={16}
            style={{
              color: 'var(--text-muted)',
              transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
              transition: 'transform 0.16s ease',
            }}
          />
        </div>
      </button>

      {isOpen && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            left: 0,
            right: 0,
            zIndex: 80,
            backgroundColor: 'var(--bg-card, #0f172a)',
            border: '1px solid var(--border-hover, var(--border-light, #cbd5e1))',
            borderRadius: '0.65rem',
            boxShadow: '0 18px 42px rgba(2, 6, 23, 0.35)',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              padding: '0.55rem',
              backgroundColor: 'var(--bg-deep, #080c14)',
              borderBottom: '1px solid var(--border-light)',
            }}
          >
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <Search
                size={15}
                style={{
                  position: 'absolute',
                  left: '0.65rem',
                  color: 'var(--text-muted)',
                  pointerEvents: 'none',
                }}
              />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setActiveIndex(0);
                }}
                placeholder="Cari kota, wilayah, kode, atau UTC (mis. Riyadh, WITA, UTC+9)..."
                aria-label="Cari zona waktu seluruh dunia"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                style={{
                  width: '100%',
                  minHeight: touchFriendly ? '42px' : '36px',
                  padding: '0.45rem 2rem 0.45rem 2.15rem',
                  borderRadius: '0.45rem',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'var(--bg-card)',
                  color: 'var(--text-primary)',
                  fontSize: touchFriendly ? '1rem' : '0.84rem',
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Hapus pencarian zona waktu"
                  onClick={() => {
                    setSearchQuery('');
                    searchInputRef.current?.focus();
                  }}
                  style={{
                    position: 'absolute',
                    right: '0.35rem',
                    minWidth: '28px',
                    minHeight: '28px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                  }}
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </div>

          <div
            id={listboxId}
            role="listbox"
            aria-label="Daftar zona waktu dunia"
            style={{
              maxHeight: '310px',
              overflowY: 'auto',
              overscrollBehavior: 'contain',
            }}
          >
            {orderedVisibleOptions.length === 0 ? (
              <div
                style={{
                  padding: '1.5rem 1rem',
                  textAlign: 'center',
                  fontSize: '0.82rem',
                  color: 'var(--text-muted)',
                }}
              >
                Tidak ditemukan zona waktu yang cocok dengan &ldquo;{searchQuery}&rdquo;.
              </div>
            ) : (
              <>
                {renderGroup('Indonesia & Populer', popularOptions, 0)}
                {renderGroup(
                  `Seluruh Zona Waktu Dunia (${worldOptions.length})`,
                  worldOptions,
                  popularOptions.length
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
