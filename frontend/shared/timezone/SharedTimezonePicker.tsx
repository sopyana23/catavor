import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Globe, Search, X } from 'lucide-react';
import {
  DEFAULT_TIMEZONE,
  selectedTimezoneOption,
  filterTimezoneOptions,
  type TimezoneOption,
} from './timezoneHelpers';
import { TimezonePager } from './TimezonePager';
import { useTimezoneOptions, ZONES_PER_PAGE } from './useTimezoneOptions';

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
  const panelRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const selectedOption = useMemo(() => selectedTimezoneOption(value || DEFAULT_TIMEZONE), [value]);
  const normalizedValue = selectedOption.value;
  const { options, loading } = useTimezoneOptions(isOpen, normalizedValue, browserTimezone);
  const filtered = useMemo(() => filterTimezoneOptions(options, searchQuery), [options, searchQuery]);
  const page = Math.floor(activeIndex / ZONES_PER_PAGE);
  const start = page * ZONES_PER_PAGE;
  const visible = filtered.slice(start, start + ZONES_PER_PAGE);
  const popularOptions = visible.filter(opt => opt.group === 'popular');
  const worldOptions = visible.slice(popularOptions.length);
  const activeId = `${listboxId}-${activeIndex}`;

  useLayoutEffect(() => {
    if (!isOpen) return;
    const row = document.getElementById(activeId);
    const list = document.getElementById(listboxId);
    if (!row || !list) return;
    const bounds = list.getBoundingClientRect();
    const item = row.getBoundingClientRect();
    if (item.top < bounds.top) list.scrollTop -= bounds.top - item.top;
    if (item.bottom > bounds.bottom) list.scrollTop += item.bottom - bounds.bottom;
  }, [isOpen, activeId, listboxId, searchQuery]);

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
      const selectedIdx = filtered.findIndex((o) => o.value === normalizedValue);
      setActiveIndex(selectedIdx >= 0 ? selectedIdx : 0);
    } else {
      setSearchQuery('');
    }
  }

  const maxVisibleIndex = Math.max(0, filtered.length - 1);
  if (activeIndex > maxVisibleIndex) {
    setActiveIndex(maxVisibleIndex);
  }

  useLayoutEffect(() => {
    if (!isOpen) return;
    const panel = panelRef.current;
    const trigger = triggerRef.current;
    if (panel && trigger) {
      const bounds = panel.getBoundingClientRect();
      // Prefer opening above the field to moving the entire dashboard.
      if (bounds.bottom > window.innerHeight && trigger.getBoundingClientRect().top > bounds.height + 80) {
        panel.style.top = 'auto';
        panel.style.bottom = 'calc(100% + 6px)';
      } else {
        panel.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      }
    }
    searchInputRef.current?.focus({ preventScroll: true });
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
        filtered.length === 0 ? 0 : (prev + 1) % filtered.length
      );
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((prev) =>
        filtered.length === 0
          ? 0
          : (prev - 1 + filtered.length) % filtered.length
      );
      return;
    }

    if (event.key === 'Enter' && event.target === searchInputRef.current) {
      const target = filtered[activeIndex];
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
              id={`${listboxId}-${flatIdx}`}
              tabIndex={-1}
              aria-posinset={flatIdx + 1}
              aria-setsize={filtered.length}
              aria-selected={isSelected}
              onMouseMove={() => setActiveIndex(flatIdx)}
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
                    whiteSpace: 'normal',
                    overflowWrap: 'anywhere',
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
          ref={panelRef}
          style={{
            position: 'absolute',
            scrollMarginBlock: '12px',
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
                role="combobox"
                aria-expanded={isOpen}
                aria-controls={listboxId}
                aria-activedescendant={filtered.length ? activeId : undefined}
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setActiveIndex(0);
                }}
                placeholder="Cari kota, zona waktu, atau UTC"
                aria-label="Cari zona waktu seluruh dunia"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                style={{
                  width: '100%',
                  minHeight: touchFriendly ? '44px' : '36px',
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
                    setActiveIndex(0);
                    searchInputRef.current?.focus();
                  }}
                  style={{
                    position: 'absolute',
                    right: '0.35rem',
                    minWidth: touchFriendly ? '44px' : '28px',
                    minHeight: touchFriendly ? '44px' : '28px',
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
            key={page}
            id={listboxId}
            role="listbox"
            aria-label="Daftar zona waktu dunia"
            style={{
              maxHeight: 'min(310px, 42dvh)',
              overflowY: 'auto',
              overscrollBehavior: 'contain',
            }}
          >
            {filtered.length === 0 && !loading ? (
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
                {renderGroup('Indonesia & Populer', popularOptions, start)}
                {renderGroup(
                  'Zona Waktu Dunia',
                  worldOptions,
                  start + popularOptions.length
                )}
              </>
            )}
          </div>
          <TimezonePager page={page} total={filtered.length} loading={loading}
            onPage={next => {
              setActiveIndex(next * ZONES_PER_PAGE);
              searchInputRef.current?.focus({ preventScroll: true });
            }} />
        </div>
      )}
    </div>
  );
};
