import React, { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, ChevronLeft, ChevronRight, Check, Search, Filter, X } from 'lucide-react';
import { useModalBackHandler } from '../utils/navigation';

export interface MobileSelectOption {
  value: string;
  label: string;
  description?: string;
  searchText?: string;
  count?: number;
  icon?: React.ReactNode;
  badge?: string | number;
  badgeColor?: string;
  badgeBg?: string;
  disabled?: boolean;
}

export interface MobileCustomSelectProps {
  OptionList?: React.ComponentType<MobileOptionListProps>;
  value: string;
  onChange: (value: string) => void;
  options: MobileSelectOption[];
  placeholder?: string;
  title?: string;
  subtitle?: string;
  icon?: React.ReactNode;
  disabled?: boolean;
  searchable?: boolean;
  searchPlaceholder?: string;
  className?: string;
  style?: React.CSSProperties;
  triggerStyle?: React.CSSProperties;
  ariaLabel?: string;
  interceptBack?: boolean;
  zIndex?: number;
  isDark?: boolean;
}

interface SheetPickerRequest {
  OptionList: React.ComponentType<MobileOptionListProps>;
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  value: string;
  options: MobileSelectOption[];
  searchable?: boolean;
  searchPlaceholder?: string;
  onSelect: (val: string) => void;
}

interface MobileSheetStackContextValue {
  pushPicker: (req: SheetPickerRequest) => void;
}

const MobileSheetStackContext = createContext<MobileSheetStackContextValue | null>(null);

export interface MobileOptionListProps {
  page?: number;
  loading?: boolean;
  options: MobileSelectOption[];
  value: string;
  searchable?: boolean;
  searchPlaceholder: string;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelect: (val: string) => void;
  isDark?: boolean;
  padding?: string;
}

/** Shared search bar and touch option list used by both in-sheet drill-down and standalone picker. */
export const MobileOptionList: React.FC<MobileOptionListProps> = ({
  page,
  loading,
  options,
  value,
  searchable,
  searchPlaceholder,
  searchQuery,
  onSearchChange,
  onSelect,
  isDark = true,
  padding = '0.5rem 1.25rem calc(1.25rem + env(safe-area-inset-bottom, 0px)) 1.25rem',
}) => {
  const isSearchEnabled = searchable !== undefined ? searchable : options.length >= 7;

  const filteredOptions = useMemo(() => {
    if (page !== undefined || !searchQuery.trim()) return options;
    const q = searchQuery.toLowerCase().trim();
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.value && opt.value.toLowerCase().includes(q)) ||
        (opt.description && opt.description.toLowerCase().includes(q)) ||
        (opt.searchText && opt.searchText.includes(q))
    );
  }, [options, searchQuery, page]);

  const inputBg = isDark ? '#090d16' : '#f8fafc';
  const inputBorder = isDark ? 'rgba(255, 255, 255, 0.12)' : '#cbd5e1';
  const idleRowBg = isDark ? 'rgba(255, 255, 255, 0.03)' : '#ffffff';
  const idleRowBorder = isDark ? 'rgba(255, 255, 255, 0.08)' : '#e2e8f0';
  const primaryText = isDark ? '#f8fafc' : '#0f172a';
  const mutedText = isDark ? '#94a3b8' : '#64748b';
  const selectedText = isDark ? '#60a5fa' : '#1d4ed8';

  return (
    <>
      {isSearchEnabled && (
        <div style={{ padding: '0.75rem 1.25rem 0.35rem 1.25rem' }}>
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <Search size={14} style={{ position: 'absolute', left: '0.75rem', color: mutedText, pointerEvents: 'none' }} />
            <input
              type="text"
              aria-label={searchPlaceholder}
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder}
              style={{
                width: '100%',
                minHeight: '44px',
                padding: '0.55rem 2.5rem 0.55rem 2.2rem',
                borderRadius: '0.65rem',
                backgroundColor: inputBg,
                border: `1px solid ${inputBorder}`,
                color: primaryText,
                fontSize: '0.8rem',
                outline: 'none',
                boxSizing: 'border-box'
              }}
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Hapus pencarian"
                onClick={() => onSearchChange('')}
                style={{
                  position: 'absolute',
                  right: '0.15rem',
                  minWidth: '44px',
                  minHeight: '44px',
                  background: 'none',
                  border: 'none',
                  color: mutedText,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  padding: '0.25rem'
                }}
              >
                <X size={13} />
              </button>
            )}
          </div>
        </div>
      )}

      <div
        key={page}
        style={{
          flex: 1,
          overflowY: 'auto',
          WebkitOverflowScrolling: 'touch',
          overscrollBehavior: 'contain',
          padding,
          display: 'flex',
          flexDirection: 'column',
          gap: '0.45rem'
        }}
      >
        {!loading && filteredOptions.length === 0 ? (
          <div style={{ padding: '2rem 1rem', textAlign: 'center', color: mutedText, fontSize: '0.82rem' }}>
            Tidak ada opsi yang sesuai
          </div>
        ) : (
          filteredOptions.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                disabled={opt.disabled}
                aria-pressed={isSelected}
                onClick={() => onSelect(opt.value)}
                style={{
                  flexShrink: 0,
                  minHeight: '48px',
                  width: '100%',
                  padding: opt.description ? '0.55rem 0.75rem' : '0.7rem 0.95rem',
                  borderRadius: '0.85rem',
                  border: isSelected
                    ? '1.5px solid var(--primary, #2563eb)'
                    : `1px solid ${idleRowBorder}`,
                  backgroundColor: isSelected
                    ? 'rgba(37, 99, 235, 0.12)'
                    : idleRowBg,
                  color: isSelected ? selectedText : primaryText,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: isSelected || typeof opt.count === 'number' ? '0.75rem' : 0,
                  cursor: opt.disabled ? 'not-allowed' : 'pointer',
                  textAlign: 'left',
                  transition: 'all 0.15s ease',
                  boxSizing: 'border-box'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0, flex: 1 }}>
                  {opt.icon && (
                    <div style={{ display: 'flex', alignItems: 'center', flexShrink: 0, color: isSelected ? 'var(--primary, #2563eb)' : mutedText }}>
                      {opt.icon}
                    </div>
                  )}
                  <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1 }}>
                    <span style={{ fontSize: '0.84rem', fontWeight: isSelected ? 800 : 600, lineHeight: 1.3, whiteSpace: 'normal', overflowWrap: 'break-word' }}>
                      {opt.label}
                    </span>
                    {opt.description && (
                      <span style={{ fontSize: '0.75rem', lineHeight: 1.4, color: mutedText, marginTop: '0.15rem', whiteSpace: 'normal', overflowWrap: 'anywhere' }}>
                        {opt.description}
                      </span>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexShrink: 0 }}>
                  {typeof opt.count === 'number' && (
                    <span
                      style={{
                        fontSize: '0.72rem',
                        fontWeight: 800,
                        padding: '0.12rem 0.5rem',
                        borderRadius: '999px',
                        backgroundColor: isSelected ? 'rgba(37, 99, 235, 0.18)' : (isDark ? 'rgba(255, 255, 255, 0.08)' : '#f1f5f9'),
                        color: isSelected ? selectedText : mutedText
                      }}
                    >
                      {opt.count}
                    </span>
                  )}
                  {isSelected && (
                    <div
                      style={{
                        width: '22px',
                        height: '22px',
                        borderRadius: '999px',
                        backgroundColor: 'var(--primary, #2563eb)',
                        color: 'var(--on-primary, #ffffff)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}
                    >
                      <Check size={13} strokeWidth={3} />
                    </div>
                  )}
                </div>
              </button>
            );
          })
        )}
      </div>
    </>
  );
};

export interface MobileSheetStackProps {
  children: React.ReactNode;
  isDark?: boolean;
}

/**
 * Multi-view in-sheet drill-down container: pushes MobileCustomSelect options horizontally
 * inside the active bottom sheet instead of stacking a second modal overlay on top.
 */
export const MobileSheetStack: React.FC<MobileSheetStackProps> = ({ children, isDark = false }) => {
  const stackId = useId();
  const [renderedPicker, setRenderedPicker] = useState<SheetPickerRequest | null>(null);
  const [isPushed, setIsPushed] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');
  const popTimerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    if (popTimerRef.current !== null) {
      window.clearTimeout(popTimerRef.current);
      popTimerRef.current = null;
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  const popPicker = useCallback(() => {
    clearTimers();
    setIsPushed(false);
    popTimerRef.current = window.setTimeout(() => {
      setRenderedPicker(null);
      setPickerSearch('');
      popTimerRef.current = null;
    }, 290);
  }, [clearTimers]);

  const pushPicker = useCallback((req: SheetPickerRequest) => {
    clearTimers();
    setPickerSearch('');
    setRenderedPicker(req);
    rafRef.current = window.requestAnimationFrame(() => {
      setIsPushed(true);
      rafRef.current = null;
    });
  }, [clearTimers]);

  useModalBackHandler({
    isOpen: isPushed,
    onClose: popPicker,
    modalId: `mobile_sheet_stack_${stackId}`
  });

  const ctxValue = useMemo<MobileSheetStackContextValue>(() => ({ pushPicker }), [pushPicker]);
  const primaryText = isDark ? '#f8fafc' : '#0f172a';
  const mutedText = isDark ? '#94a3b8' : '#64748b';
  const borderCol = isDark ? 'rgba(148, 163, 184, 0.14)' : '#e2e8f0';

  return (
    <MobileSheetStackContext.Provider value={ctxValue}>
      <div style={{ width: '100%', overflow: 'hidden', boxSizing: 'border-box' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            width: '200%',
            transform: isPushed ? 'translateX(-50%)' : 'translateX(0%)',
            transition: 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)'
          }}
        >
          {/* Pane 0: Primary Form View */}
          <div
            aria-hidden={isPushed}
            style={{
              width: '50%',
              flexShrink: 0,
              maxHeight: 'calc(84vh - 36px)',
              overflowY: 'auto',
              WebkitOverflowScrolling: 'touch',
              overscrollBehavior: 'contain',
              padding: '0 1.25rem 1.75rem 1.25rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '1rem',
              boxSizing: 'border-box'
            }}
          >
            {children}
          </div>

          {/* Pane 1: Drill-Down Option Picker View (inside same sheet, zero double modal) */}
          <div
            aria-hidden={!isPushed}
            style={{
              width: '50%',
              flexShrink: 0,
              maxHeight: 'calc(84vh - 36px)',
              overflowY: 'auto',
              WebkitOverflowScrolling: 'touch',
              overscrollBehavior: 'contain',
              display: 'flex',
              flexDirection: 'column',
              boxSizing: 'border-box'
            }}
          >
            {renderedPicker && (
              <>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.5rem',
                    padding: '0.15rem 1.25rem 0.75rem 0.9rem',
                    borderBottom: `1px solid ${borderCol}`,
                    touchAction: 'none'
                  }}
                >
                  <button
                    type="button"
                    onClick={popPicker}
                    style={{
                      minHeight: '44px',
                      padding: '0 0.65rem',
                      borderRadius: '0.65rem',
                      backgroundColor: 'transparent',
                      border: 'none',
                      color: 'var(--primary, #2563eb)',
                      fontSize: '0.84rem',
                      fontWeight: 700,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.2rem',
                      cursor: 'pointer',
                      flexShrink: 0
                    }}
                  >
                    <ChevronLeft size={18} strokeWidth={2.4} />
                    <span>Kembali</span>
                  </button>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0, flex: 1, justifyContent: 'flex-end' }}>
                    <div
                      style={{
                        width: '28px',
                        height: '28px',
                        borderRadius: '0.55rem',
                        backgroundColor: 'rgba(37, 99, 235, 0.12)',
                        color: 'var(--primary, #2563eb)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}
                    >
                      {renderedPicker.icon ? renderedPicker.icon : <Filter size={14} />}
                    </div>
                    <div style={{ minWidth: 0, flex: 1, textAlign: 'right' }}>
                      <div style={{ fontSize: '0.88rem', fontWeight: 800, color: primaryText, lineHeight: 1.25, whiteSpace: 'normal', overflowWrap: 'break-word' }}>
                        {renderedPicker.title}
                      </div>
                      {renderedPicker.subtitle && (
                        <div style={{ fontSize: '0.68rem', color: mutedText, lineHeight: 1.3, marginTop: '0.1rem', whiteSpace: 'normal', overflowWrap: 'break-word' }}>
                          {renderedPicker.subtitle}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <renderedPicker.OptionList
                  options={renderedPicker.options}
                  value={renderedPicker.value}
                  searchable={renderedPicker.searchable}
                  searchPlaceholder={renderedPicker.searchPlaceholder || 'Cari pilihan...'}
                  searchQuery={pickerSearch}
                  onSearchChange={setPickerSearch}
                  onSelect={(val) => {
                    renderedPicker.onSelect(val);
                    popPicker();
                  }}
                  isDark={isDark}
                  padding="0.75rem 1.25rem 1.75rem 1.25rem"
                />
              </>
            )}
          </div>
        </div>
      </div>
    </MobileSheetStackContext.Provider>
  );
};

export const MobileCustomSelect: React.FC<MobileCustomSelectProps> = ({
  OptionList = MobileOptionList,
  value,
  onChange,
  options,
  placeholder = 'Pilih opsi...',
  title = 'Pilih Opsi',
  subtitle,
  icon,
  disabled = false,
  searchable,
  searchPlaceholder = 'Cari pilihan...',
  className = '',
  style,
  triggerStyle,
  ariaLabel,
  interceptBack = true,
  zIndex = 200000,
  isDark,
}) => {
  const sheetStack = useContext(MobileSheetStackContext);
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const touchStartY = useRef(0);
  const isDraggingRef = useRef(false);
  const dragYRef = useRef(0);
  const isClosingRef = useRef(false);
  const selectId = useId();

  const resolvedIsDark = useMemo(() => {
    void isOpen;
    if (typeof isDark === 'boolean') return isDark;
    if (typeof document !== 'undefined') {
      const portalEl = document.querySelector('[data-portal-theme]');
      if (portalEl) {
        return portalEl.getAttribute('data-portal-theme') === 'dark';
      }
      const docTheme = document.documentElement.getAttribute('data-theme');
      if (docTheme === 'dark') return true;
      if (docTheme === 'light') return false;
      if (document.documentElement.classList.contains('dark') || document.body.classList.contains('dark')) {
        return true;
      }
    }
    return false;
  }, [isDark, isOpen]);

  // Find currently selected option
  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value),
    [options, value]
  );

  // Back button interception conforming to Rule 2 & Mobile Modal standards (standalone portal only)
  useModalBackHandler({
    isOpen: !sheetStack && isOpen && interceptBack,
    onClose: () => setIsOpen(false),
    modalId: `mobile_select_${selectId}`
  });

  // Drag physics with ref-backed state, asymptotic upward rubber-banding (-24px max),
  // solid bottom apron coverage, and smooth >= 70px drag-down exit animation.
  const handleDragStart = (clientY: number) => {
    if (isClosingRef.current) return;
    touchStartY.current = clientY;
    isDraggingRef.current = true;
    dragYRef.current = 0;
    setIsDragging(true);
  };

  const handleDragMove = (clientY: number) => {
    if (!isDraggingRef.current || isClosingRef.current) return;
    const delta = clientY - touchStartY.current;
    const nextY = delta >= 0 ? delta : -24 * (1 - Math.exp(delta / 80));
    dragYRef.current = nextY;
    setDragY(nextY);
  };

  const handleDragEnd = () => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    setIsDragging(false);
    if (dragYRef.current >= 70) {
      isClosingRef.current = true;
      const exitY = typeof window !== 'undefined' ? Math.max(window.innerHeight, 640) : 720;
      dragYRef.current = exitY;
      setDragY(exitY);
      window.setTimeout(() => {
        setIsOpen(false);
        dragYRef.current = 0;
        setDragY(0);
        isClosingRef.current = false;
      }, 220);
      return;
    }
    dragYRef.current = 0;
    setDragY(0);
  };

  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
  if (prevIsOpen !== isOpen) {
    setPrevIsOpen(isOpen);
    if (!isOpen) {
      setDragY(0);
      setIsDragging(false);
      setSearchQuery('');
    }
  }

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const handleSelect = (val: string) => {
    onChange(val);
    setIsOpen(false);
  };

  const handleOpen = () => {
    if (disabled) return;
    if (sheetStack) {
      sheetStack.pushPicker({
        OptionList,
        title,
        subtitle,
        icon,
        value,
        options,
        searchable,
        searchPlaceholder,
        onSelect: onChange,
      });
      return;
    }
    setIsOpen(true);
  };

  return (
    <div className={`mobile-custom-select-wrapper ${className}`} style={{ width: '100%', minWidth: 0, ...style }}>
      {/* Trigger Button: Styled as Native Mobile Dropdown or In-Sheet Drill-Down Trigger */}
      <button
        id={selectId}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={sheetStack ? undefined : isOpen}
        aria-label={ariaLabel || (selectedOption ? `${title}: ${selectedOption.label}` : placeholder)}
        onClick={handleOpen}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.5rem',
          minHeight: '44px',
          width: '100%',
          padding: '0.55rem 0.85rem',
          borderRadius: '0.75rem',
          backgroundColor: 'var(--bg-card, #0f172a)',
          border: '1.5px solid var(--border-light, rgba(255, 255, 255, 0.1))',
          color: 'var(--text-primary, #ffffff)',
          fontSize: '0.82rem',
          fontWeight: 600,
          cursor: disabled ? 'not-allowed' : 'pointer',
          boxSizing: 'border-box',
          outline: 'none',
          transition: 'border-color 0.18s ease, background-color 0.18s ease',
          ...triggerStyle
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', minWidth: 0, flex: 1 }}>
          {icon ? (
            <span style={{ display: 'flex', alignItems: 'center', flexShrink: 0, color: 'var(--primary, #38bdf8)' }}>
              {icon}
            </span>
          ) : (
            <Filter size={15} style={{ flexShrink: 0, color: 'var(--primary, #38bdf8)' }} />
          )}
          <span style={{ whiteSpace: 'normal', lineHeight: 1.3, textAlign: 'left', overflowWrap: 'break-word', minWidth: 0, flex: 1 }}>
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexShrink: 0 }}>
          {selectedOption && (typeof selectedOption.count === 'number' || selectedOption.badge !== undefined) && (
            <span
              style={{
                fontSize: '0.7rem',
                fontWeight: 800,
                padding: '0.12rem 0.5rem',
                borderRadius: '999px',
                backgroundColor: selectedOption.badgeBg || 'rgba(56, 189, 248, 0.15)',
                color: selectedOption.badgeColor || 'var(--status-info-text, #0369a1)'
              }}
            >
              {selectedOption.badge !== undefined ? selectedOption.badge : selectedOption.count}
            </span>
          )}
          {sheetStack ? (
            <ChevronRight size={16} style={{ color: 'var(--text-muted, #94a3b8)' }} />
          ) : (
            <ChevronDown
              size={16}
              style={{
                color: 'var(--text-muted, #94a3b8)',
                transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                transition: 'transform 0.22s cubic-bezier(0.16, 1, 0.3, 1)'
              }}
            />
          )}
        </div>
      </button>

      {/* PORTAL: Standalone Mobile Option Picker Bottom Sheet Modal (when not nested in MobileSheetStack) */}
      {!sheetStack && isOpen && typeof document !== 'undefined' && createPortal(
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex,
            backgroundColor: 'rgba(0, 0, 0, 0.72)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'flex-end',
            animation: 'fadeIn 0.2s ease-out',
            touchAction: 'none'
          }}
          onTouchMove={(e) => {
            if (e.touches[0]) handleDragMove(e.touches[0].clientY);
          }}
          onTouchEnd={handleDragEnd}
          onTouchCancel={handleDragEnd}
          onMouseMove={(e) => handleDragMove(e.clientY)}
          onMouseUp={handleDragEnd}
          onClick={(e) => {
            e.stopPropagation();
            setIsOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={`${selectId}-title`}
            data-bottom-sheet="true"
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'relative',
              width: '100%',
              maxWidth: '640px',
              margin: '0 auto',
              maxHeight: '90dvh',
              overflow: 'visible',
              backgroundColor: resolvedIsDark ? '#0f172a' : '#ffffff',
              borderTopLeftRadius: '1.5rem',
              borderTopRightRadius: '1.5rem',
              border: `1px solid ${resolvedIsDark ? 'rgba(148, 163, 184, 0.22)' : '#e2e8f0'}`,
              borderBottom: 'none',
              boxShadow: resolvedIsDark ? '0 -10px 40px rgba(0, 0, 0, 0.55)' : '0 -10px 36px rgba(15, 23, 42, 0.16)',
              display: 'flex',
              flexDirection: 'column',
              paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom, 0px))',
              transform: `translateY(${dragY}px)`,
              transition: isDragging ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
              boxSizing: 'border-box',
              overscrollBehavior: 'contain'
            }}
          >
            <div
              data-sheet-apron="true"
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: '-64px',
                height: '65px',
                backgroundColor: resolvedIsDark ? '#0f172a' : '#ffffff',
                pointerEvents: 'none'
              }}
            />
            {/* Apple-style Smooth Drag Handle Bar (Touch Action Isolation).
                The bar itself is a small visual affordance; the drag surface is a
                44px-tall strip so the gesture is a legal touch target (WCAG 2.5.5)
                and can actually be grabbed with a thumb. */}
            <div
              data-sheet-drag-handle="true"
              style={{
                width: '100%',
                minHeight: '44px',
                height: '44px',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                cursor: 'grab',
                touchAction: 'none',
                userSelect: 'none'
              }}
              onTouchStart={(e) => handleDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleDragMove(e.touches[0].clientY)}
              onTouchEnd={handleDragEnd}
              onTouchCancel={handleDragEnd}
              onMouseDown={(e) => handleDragStart(e.clientY)}
              onMouseMove={(e) => handleDragMove(e.clientY)}
              onMouseUp={handleDragEnd}
            >
              <div
                style={{
                  width: '44px',
                  height: '5px',
                  borderRadius: '999px',
                  /* The modal surface is white (measured rgb(255,255,255)), so a
                     translucent-white bar sat at 1.00:1 contrast — literally
                     invisible. Use a slate tone that clears 3:1 against white and
                     darkens while the finger is down to signal the grab. */
                  backgroundColor: resolvedIsDark
                    ? (isDragging ? 'rgba(203, 213, 225, 0.85)' : 'rgba(148, 163, 184, 0.45)')
                    : (isDragging ? 'rgba(51, 65, 85, 0.92)' : 'rgba(71, 85, 105, 0.78)'),
                  transition: 'background-color 0.15s ease, transform 0.15s ease',
                  transform: isDragging ? 'scaleX(1.12)' : 'scaleX(1)'
                }}
              />
            </div>

            {/* Header. Per the mobile UI spec the modal header is centred: the
                grabber sits mid-header and the titles centre under it. The old
                layout put a 32px icon first in a flex row, which pushed the title
                to x=216 on a 390px viewport (measured) — visibly off-centre. */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '0.3rem',
                padding: '0 1.25rem 0.75rem 1.25rem',
                borderBottom: `1px solid ${resolvedIsDark ? 'rgba(255, 255, 255, 0.08)' : '#e2e8f0'}`,
                touchAction: 'none'
              }}
              onTouchStart={(e) => handleDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleDragMove(e.touches[0].clientY)}
              onTouchEnd={handleDragEnd}
              onMouseDown={(e) => handleDragStart(e.clientY)}
              onMouseMove={(e) => handleDragMove(e.clientY)}
              onMouseUp={handleDragEnd}
            >
              {/* Icon: 40px tile with a 20px glyph is the common mobile modal
                  ratio (2:1 surface-to-glyph). The previous 32/16 read as a tiny
                  chip floating above the title rather than a header mark. */}
              <div
                style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '0.75rem',
                  backgroundColor: 'rgba(37, 99, 235, 0.10)',
                  border: '1px solid rgba(37, 99, 235, 0.16)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--primary, #1d4ed8)',
                  flexShrink: 0
                }}
              >
                {icon ? icon : <Filter size={20} strokeWidth={1.9} />}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.15rem', minWidth: 0, width: '100%' }}>
                <h3
                  id={`${selectId}-title`}
                  style={{
                    margin: 0,
                    fontSize: '1.02rem',
                    fontWeight: 750,
                    lineHeight: 1.25,
                    textAlign: 'center',
                    color: resolvedIsDark ? '#f8fafc' : '#0f172a',
                    letterSpacing: '-0.011em'
                  }}
                >
                  {title}
                </h3>
                {subtitle && (
                  <span
                    style={{
                      fontSize: '0.75rem',
                      lineHeight: 1.35,
                      textAlign: 'center',
                      color: resolvedIsDark ? '#94a3b8' : '#64748b',
                      maxWidth: '30ch'
                    }}
                  >
                    {subtitle}
                  </span>
                )}
              </div>
            </div>

            <OptionList
              options={options}
              value={value}
              searchable={searchable}
              searchPlaceholder={searchPlaceholder}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onSelect={handleSelect}
              isDark={resolvedIsDark}
            />
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
