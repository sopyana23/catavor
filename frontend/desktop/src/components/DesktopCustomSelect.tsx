import React, { useState, useRef, useEffect, useId, useMemo } from 'react';
import { ChevronDown, Check, Search, X } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
  count?: number;
  icon?: React.ReactNode;
}

export interface DesktopCustomSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  icon?: React.ReactNode;
  label?: string;
  highlight?: boolean;
  disabled?: boolean;
  className?: string;
  style?: React.CSSProperties;
  triggerStyle?: React.CSSProperties;
  dropdownStyle?: React.CSSProperties;
  ariaLabel?: string;
  direction?: 'down' | 'up' | 'auto';
  align?: 'left' | 'right' | 'auto';
  showCheckmark?: boolean;
  searchable?: boolean;
  searchPlaceholder?: string;
  maxHeight?: number | string;
}

export const DesktopCustomSelect: React.FC<DesktopCustomSelectProps> = ({
  value,
  onChange,
  options,
  placeholder = 'Pilih opsi...',
  icon,
  label,
  highlight = false,
  disabled = false,
  className = '',
  style,
  triggerStyle,
  dropdownStyle,
  ariaLabel,
  direction = 'auto',
  align = 'auto',
  showCheckmark = true,
  searchable,
  searchPlaceholder = 'Cari opsi...',
  maxHeight = 260,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [autoDropdownDir, setAutoDropdownDir] = useState<'down' | 'up'>('down');
  const [autoDropdownAlign, setAutoDropdownAlign] = useState<'left' | 'right'>('left');
  const [searchQuery, setSearchQuery] = useState('');
  const [canScrollUp, setCanScrollUp] = useState(false);
  const [canScrollDown, setCanScrollDown] = useState(false);

  const dropdownDir: 'down' | 'up' = direction === 'up' || direction === 'down' ? direction : autoDropdownDir;
  const dropdownAlign: 'left' | 'right' = align === 'left' || align === 'right' ? align : autoDropdownAlign;

  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
  if (prevIsOpen !== isOpen) {
    setPrevIsOpen(isOpen);
    if (!isOpen) {
      setSearchQuery('');
    }
  }

  const containerRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const selectedItemRef = useRef<HTMLDivElement>(null);
  const selectId = useId();

  const selectedOption = options.find((opt) => opt.value === value);

  // Auto-enable search bar when there are 8 or more items
  const isSearchEnabled = searchable !== undefined ? searchable : options.length >= 8;

  // Filtered options based on user search query
  const filteredOptions = useMemo(() => {
    if (!searchQuery.trim()) return options;
    const q = searchQuery.toLowerCase().trim();
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.value && opt.value.toLowerCase().includes(q))
    );
  }, [options, searchQuery]);

  // Update scroll hints (subtle top & bottom shadows)
  const checkScrollState = () => {
    const el = listRef.current;
    if (!el) return;
    const hasTop = el.scrollTop > 4;
    const hasBottom = el.scrollHeight - el.scrollTop - el.clientHeight > 4;
    setCanScrollUp(hasTop);
    setCanScrollDown(hasBottom);
  };

  const handleToggleOpen = () => {
    if (disabled) return;
    if (!isOpen && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      if (direction === 'auto') {
        const spaceBelow = window.innerHeight - rect.bottom;
        const spaceAbove = rect.top;
        setAutoDropdownDir(spaceBelow < 260 && spaceAbove > 200 ? 'up' : 'down');
      }
      if (align === 'auto') {
        setAutoDropdownAlign(window.innerWidth - rect.right < 80 && rect.left > 120 ? 'right' : 'left');
      }
    }
    setIsOpen((prev) => !prev);
  };

  // Focus search input and scroll selected item into view when opened
  useEffect(() => {
    if (!isOpen) return;

    let focusTimer: ReturnType<typeof setTimeout> | undefined;
    if (isSearchEnabled) {
      focusTimer = setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
    }

    const scrollTimer = setTimeout(() => {
      if (selectedItemRef.current) {
        selectedItemRef.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
      checkScrollState();
    }, 60);

    return () => {
      if (focusTimer) clearTimeout(focusTimer);
      clearTimeout(scrollTimer);
    };
  }, [isOpen, isSearchEnabled]);

  // Close when clicking outside or pressing Escape
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleSelect = (optValue: string) => {
    onChange(optValue);
    setIsOpen(false);
  };

  const parsedMaxHeight = typeof maxHeight === 'number' ? `${maxHeight}px` : maxHeight;

  return (
    <div
      ref={containerRef}
      className={`desktop-custom-select-container ${className}`}
      style={{
        position: 'relative',
        width: '100%',
        minWidth: 0,
        userSelect: 'none',
        zIndex: isOpen ? 60 : 1,
        ...style,
      }}
    >
      {/* Trigger Button */}
      {(() => {
        const rawExplicitHeight = triggerStyle?.height ?? style?.height;
        const parsedHeightPx = rawExplicitHeight !== undefined ? parseFloat(String(rawExplicitHeight)) : NaN;
        const hasFixedHeight = rawExplicitHeight !== undefined && !Number.isNaN(parsedHeightPx);
        const compactHeight = hasFixedHeight && parsedHeightPx <= 38;
        const resolvedHeight = triggerStyle?.height ? String(triggerStyle.height) : style?.height ? String(style.height) : label ? '46px' : '40px';
        return (
      <button
        id={selectId}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={ariaLabel || (label ? `${label}: ${selectedOption?.label || placeholder}` : placeholder)}
        onClick={handleToggleOpen}
        className="desktop-select-trigger"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          width: '100%',
          minWidth: 0,
          ...(compactHeight || hasFixedHeight ? { height: resolvedHeight } : { minHeight: resolvedHeight }),
          padding: triggerStyle?.padding ? String(triggerStyle.padding) : style?.padding ? String(style.padding) : compactHeight ? '0 0.6rem' : '0.45rem 0.75rem',
          borderRadius: '0.6rem',
          border: isOpen
            ? '1px solid var(--primary, #10b981)'
            : highlight
              ? '1px solid var(--primary, #10b981)'
              : '1px solid var(--border-light, rgba(255, 255, 255, 0.1))',
          background: 'var(--bg-card, #0f172a)',
          color: 'var(--text-primary, #ffffff)',
          fontSize: compactHeight ? '0.76rem' : '0.84rem',
          fontWeight: 500,
          cursor: disabled ? 'not-allowed' : 'pointer',
          outline: 'none',
          boxShadow: isOpen
            ? '0 0 0 2px var(--primary-glow, rgba(16, 185, 129, 0.2))'
            : highlight
              ? '0 0 0 1px var(--primary-glow, rgba(16, 185, 129, 0.2))'
              : '0 1px 3px rgba(0,0,0,0.06)',
          transition: 'border-color 0.2s ease, box-shadow 0.2s ease, background-color 0.2s ease',
          opacity: disabled ? 0.6 : 1,
          boxSizing: 'border-box',
          gap: '0.4rem',
          overflow: 'hidden',
          ...triggerStyle,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', minWidth: 0, flex: 1, overflow: 'hidden' }}>
          {icon && (
            <span style={{ color: highlight || isOpen ? 'var(--primary, #10b981)' : 'var(--text-secondary, #94a3b8)', display: 'flex', alignItems: 'center', flexShrink: 0, transition: 'color 0.2s ease' }}>
              {icon}
            </span>
          )}
          {label ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', minWidth: 0, flex: 1, textAlign: 'left', overflow: 'hidden' }}>
              <span style={{ fontSize: '0.64rem', color: highlight ? 'var(--primary, #10b981)' : 'var(--text-muted, #94a3b8)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.02em', lineHeight: 1, marginBottom: '2px' }}>
                {label}
              </span>
              <span
                style={{
                  ...(compactHeight || hasFixedHeight
                    ? { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' as const, width: '100%' }
                    : { whiteSpace: 'normal' as const, overflowWrap: 'break-word' as const, width: '100%' }),
                  lineHeight: 1.25,
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  color: triggerStyle?.color || (selectedOption ? 'var(--text-primary, #ffffff)' : 'var(--text-muted, #94a3b8)'),
                }}
              >
                {selectedOption ? selectedOption.label : placeholder}
              </span>
            </div>
          ) : (
            <span
              style={{
                ...(compactHeight || hasFixedHeight
                  ? { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' as const, minWidth: 0, flex: 1, textAlign: 'left' as const }
                  : { whiteSpace: 'normal' as const, overflowWrap: 'break-word' as const, textAlign: 'left' as const, width: '100%' }),
                lineHeight: 1.35,
                color: triggerStyle?.color || (selectedOption ? 'var(--text-primary, #ffffff)' : 'var(--text-muted, #94a3b8)'),
              }}
            >
              {selectedOption ? selectedOption.label : placeholder}
            </span>
          )}
          {selectedOption && typeof selectedOption.count === 'number' && (
            <span
              style={{
                fontSize: '0.68rem',
                fontWeight: 700,
                color: triggerStyle?.color ? 'inherit' : 'var(--text-secondary, #94a3b8)',
                backgroundColor: 'rgba(148, 163, 184, 0.16)',
                padding: '0.08rem 0.38rem',
                borderRadius: '999px',
                flexShrink: 0,
                lineHeight: 1.25,
              }}
            >
              {selectedOption.count}
            </span>
          )}
        </div>

        <ChevronDown
          size={14}
          style={{
            color: isOpen ? 'var(--primary, #10b981)' : 'var(--text-secondary, #94a3b8)',
            transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
            transition: 'transform 0.2s ease, color 0.2s ease',
            flexShrink: 0,
            marginLeft: '0.1rem',
          }}
        />
      </button>
        );
      })()}

      {/* Floating Options Dropdown Menu */}
      {isOpen && (
        <div
          role="listbox"
          tabIndex={-1}
          className="desktop-select-dropdown animate-fade-in"
          style={{
            position: 'absolute',
            ...(dropdownDir === 'up'
              ? { bottom: 'calc(100% + 6px)', top: 'auto', boxShadow: '0 -12px 32px rgba(0, 0, 0, 0.45), 0 -2px 8px rgba(0, 0, 0, 0.25)' }
              : { top: 'calc(100% + 6px)', bottom: 'auto', boxShadow: '0 12px 32px rgba(0, 0, 0, 0.4), 0 2px 8px rgba(0, 0, 0, 0.2)' }),
            ...(dropdownAlign === 'right'
              ? { right: 0, left: 'auto' }
              : { left: 0, right: 'auto' }),
            minWidth: '100%',
            borderRadius: '0.65rem',
            border: '1px solid var(--border-light, rgba(255, 255, 255, 0.1))',
            background: 'var(--card-bg-gradient, #0f172a)',
            backgroundColor: 'var(--bg-card, #0f172a)',
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
            zIndex: 1000,
            boxSizing: 'border-box',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            ...dropdownStyle,
          }}
        >
          {/* Optional Sticky Search Filter Box */}
          {isSearchEnabled && (
            <div
              style={{
                padding: '0.45rem 0.5rem',
                borderBottom: '1px solid var(--border-light)',
                backgroundColor: 'rgba(0, 0, 0, 0.08)',
                flexShrink: 0,
              }}
            >
              <div
                style={{
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'center',
                }}
              >
                <Search
                  size={13}
                  style={{
                    position: 'absolute',
                    left: '0.55rem',
                    color: 'var(--text-muted)',
                    pointerEvents: 'none',
                  }}
                />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={searchPlaceholder}
                  style={{
                    width: '100%',
                    height: '30px',
                    padding: '0 1.5rem 0 1.8rem',
                    borderRadius: '0.4rem',
                    border: '1px solid var(--border-light)',
                    backgroundColor: 'var(--bg-deep)',
                    color: 'var(--text-primary)',
                    fontSize: '0.78rem',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && filteredOptions.length > 0) {
                      handleSelect(filteredOptions[0].value);
                    }
                  }}
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label="Hapus pencarian"
                    onClick={() => setSearchQuery('')}
                    style={{
                      position: 'absolute',
                      right: '0.4rem',
                      background: 'none',
                      border: 'none',
                      color: 'var(--text-muted)',
                      fontSize: '0.72rem',
                      cursor: 'pointer',
                      padding: '2px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Scrollable Items Container with Professional Capped Max-Height */}
          <div style={{ position: 'relative', flex: 1, minHeight: 0 }}>
            {/* Top Scroll Indicator Shadow */}
            {canScrollUp && (
              <div
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: '6px',
                  height: '14px',
                  background: 'linear-gradient(to bottom, rgba(0, 0, 0, 0.25), transparent)',
                  pointerEvents: 'none',
                  zIndex: 2,
                }}
              />
            )}

            <div
              ref={listRef}
              onScroll={checkScrollState}
              className="desktop-select-scroll-area"
              style={{
                maxHeight: parsedMaxHeight,
                overflowY: 'auto',
                overscrollBehavior: 'contain',
                scrollBehavior: 'smooth',
                padding: '0.35rem',
                boxSizing: 'border-box',
              }}
            >
              {filteredOptions.length === 0 ? (
                <div style={{ padding: '1rem 0.5rem', textAlign: 'center', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  {searchQuery ? `Tidak ada opsi "${searchQuery}"` : 'Tidak ada pilihan'}
                </div>
              ) : (
                filteredOptions.map((opt) => {
                  const isSelected = opt.value === value;
                  return (
                    <div
                      key={opt.value}
                      ref={isSelected ? selectedItemRef : undefined}
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => handleSelect(opt.value)}
                      className="desktop-select-item"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '0.52rem 0.72rem',
                        borderRadius: '0.45rem',
                        fontSize: '0.82rem',
                        lineHeight: 1.35,
                        cursor: 'pointer',
                        color: isSelected ? 'var(--primary)' : (dropdownStyle?.color || 'var(--text-primary)'),
                        fontWeight: isSelected ? 600 : 400,
                        backgroundColor: isSelected ? 'var(--primary-glow)' : 'transparent',
                        transition: 'background-color 0.15s ease, color 0.15s ease',
                        marginBottom: '2px',
                      }}
                      onMouseEnter={(e) => {
                        if (!isSelected) {
                          e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.05)';
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (!isSelected) {
                          e.currentTarget.style.backgroundColor = 'transparent';
                        }
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0, flex: 1 }}>
                        {opt.icon && (
                          <span style={{ color: isSelected ? 'var(--primary)' : 'var(--text-secondary)', display: 'flex', flexShrink: 0 }}>
                            {opt.icon}
                          </span>
                        )}
                        <span style={{ whiteSpace: 'normal', lineHeight: 1.3, textAlign: 'left', overflowWrap: 'break-word' }}>
                          {opt.label}
                        </span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexShrink: 0, marginLeft: '0.5rem' }}>
                        {typeof opt.count === 'number' && (
                          <span
                            style={{
                              fontSize: '0.7rem',
                              fontWeight: 600,
                              color: isSelected ? 'var(--primary)' : 'var(--text-secondary)',
                              backgroundColor: isSelected ? 'rgba(var(--primary-rgb), 0.15)' : 'rgba(255, 255, 255, 0.06)',
                              padding: '0.1rem 0.42rem',
                              borderRadius: '999px',
                            }}
                          >
                            {opt.count}
                          </span>
                        )}
                        {isSelected && showCheckmark && (
                          <Check size={14} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Bottom Scroll Indicator Shadow */}
            {canScrollDown && (
              <div
                style={{
                  position: 'absolute',
                  bottom: 0,
                  left: 0,
                  right: '6px',
                  height: '14px',
                  background: 'linear-gradient(to top, rgba(0, 0, 0, 0.25), transparent)',
                  pointerEvents: 'none',
                  zIndex: 2,
                }}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
};
