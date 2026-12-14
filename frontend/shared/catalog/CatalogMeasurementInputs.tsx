import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Ruler } from 'lucide-react';
import {
  formatMeasuredValue,
  parseMeasuredValue,
  sanitizeNumericOnlyInput,
  sanitizeRangeOrNumberInput,
} from './measurementHelpers';

export interface MeasuredValueInputProps<U extends string = string> {
  value: string;
  onChange: (nextFormattedValue: string) => void;
  units: readonly U[];
  defaultUnit: U;
  placeholder?: string;
  allowRange?: boolean;
  allowDecimal?: boolean;
  invalidStyle?: React.CSSProperties;
  compact?: boolean;
  ariaLabel?: string;
  testId?: string;
}

/**
 * Combined numeric/range input with an inline segmented unit selector (e.g. cm | mm | m, gram | kg).
 * Zero native <select> elements so mobile, tablet, and desktop stay consistent and touch-friendly.
 */
export function MeasuredValueInput<U extends string = string>({
  value,
  onChange,
  units,
  defaultUnit,
  placeholder,
  allowRange = true,
  allowDecimal = true,
  invalidStyle,
  compact = false,
  ariaLabel,
  testId,
}: MeasuredValueInputProps<U>) {
  const parsed = parseMeasuredValue(value, units, defaultUnit);
  const [selectedUnit, setSelectedUnit] = useState<U>(parsed.unit);
  const [prevValue, setPrevValue] = useState<string>(value);
  if (prevValue !== value) {
    setPrevValue(value);
    if (parsed.amount && parsed.unit !== selectedUnit) {
      setSelectedUnit(parsed.unit);
    }
  }

  const activeUnit = parsed.amount ? parsed.unit : selectedUnit;
  const compactWeight = compact && units.length === 2 && units[0] === 'gram';
  const isStackedMobileUnits = compact && units.length >= 4;

  const handleAmountChange = (raw: string) => {
    const cleaned = allowRange
      ? sanitizeRangeOrNumberInput(raw)
      : sanitizeNumericOnlyInput(raw, allowDecimal);
    onChange(formatMeasuredValue(cleaned, activeUnit));
  };

  const handleUnitSelect = (nextUnit: U) => {
    setSelectedUnit(nextUnit);
    if (parsed.amount && !parsed.isLegacyFreeText) {
      onChange(formatMeasuredValue(parsed.amount, nextUnit));
    }
  };

  const renderUnitButtons = () => (
    <div
      role="group"
      aria-label={ariaLabel ? `Satuan ${ariaLabel}` : 'Pilih satuan'}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '2px',
        padding: compactWeight ? 0 : '3px',
        backgroundColor: 'var(--bg-card)',
        borderLeft: isStackedMobileUnits ? 'none' : '1px solid var(--border-light)',
        borderTop: isStackedMobileUnits ? '1px solid var(--border-light)' : 'none',
        flexShrink: 0,
        ...(isStackedMobileUnits ? { width: '100%' } : {}),
      }}
    >
      {units.map((u) => {
        const isActive = activeUnit === u;
        return (
          <button
            key={u}
            type="button"
            onClick={() => handleUnitSelect(u)}
            aria-pressed={isActive}
            style={{
              flex: isStackedMobileUnits ? 1 : undefined,
              minHeight: compactWeight ? 44 : compact ? '34px' : '32px',
              minWidth: compactWeight ? 44 : compact ? '36px' : '38px',
              padding: compactWeight ? 0 : compact ? '0 0.45rem' : '0 0.55rem',
              borderRadius: '0.35rem',
              border: compactWeight ? 'none' : isActive ? '1px solid var(--primary)' : '1px solid transparent',
              backgroundColor: isActive && !compactWeight ? 'var(--primary-glow)' : 'transparent',
              color: isActive ? 'var(--primary)' : 'var(--text-secondary)',
              fontSize: compact ? '0.73rem' : '0.75rem',
              fontWeight: isActive ? 700 : 600,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              transition: 'background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease',
            }}
          >
            {compactWeight && isActive ? (
              <span style={{ display: 'block', padding: '6px 4px', borderRadius: 6, background: 'var(--primary-glow)' }}>{u}</span>
            ) : u}
          </button>
        );
      })}
    </div>
  );

  return (
    <div
      data-testid={testId}
      style={{
        display: 'flex',
        flexDirection: isStackedMobileUnits ? 'column' : 'row',
        alignItems: isStackedMobileUnits ? 'stretch' : 'center',
        width: '100%',
        minHeight: compact ? '44px' : '42px',
        borderRadius: '0.5rem',
        backgroundColor: 'var(--bg-deep)',
        border: '1px solid var(--border-light)',
        overflow: 'hidden',
        boxSizing: 'border-box',
        ...invalidStyle,
      }}
    >
      <input
        type="text"
        inputMode="decimal"
        aria-label={ariaLabel}
        placeholder={placeholder}
        value={parsed.amount}
        onChange={(e) => handleAmountChange(e.target.value)}
        style={{
          flex: 1,
          minWidth: 0,
          width: '100%',
          minHeight: compact ? '42px' : '40px',
          padding: compact ? '0.45rem 0.65rem' : '0.45rem 0.75rem',
          border: 'none',
          background: 'transparent',
          color: 'var(--text-primary)',
          fontSize: compact ? '0.84rem' : '0.86rem',
          fontWeight: 500,
          outline: 'none',
          boxSizing: 'border-box',
        }}
      />
      {renderUnitButtons()}
    </div>
  );
}

export interface SuffixNumberInputProps {
  value: string;
  onChange: (nextNumericValue: string) => void;
  suffix: string;
  placeholder?: string;
  allowDecimal?: boolean;
  invalidStyle?: React.CSSProperties;
  compact?: boolean;
  ariaLabel?: string;
  testId?: string;
}

/**
 * Pure numeric input with a fixed non-editable unit suffix inside the field box (e.g. m², VA, cm, Kamar).
 * Prevents users from typing duplicate units like "120 m2".
 */
export const SuffixNumberInput: React.FC<SuffixNumberInputProps> = ({
  value,
  onChange,
  suffix,
  placeholder,
  allowDecimal = false,
  invalidStyle,
  compact = false,
  ariaLabel,
  testId,
}) => {
  return (
    <div
      data-testid={testId}
      style={{
        display: 'flex',
        alignItems: 'center',
        width: '100%',
        minHeight: compact ? '44px' : '42px',
        borderRadius: '0.5rem',
        backgroundColor: 'var(--bg-deep)',
        border: '1px solid var(--border-light)',
        overflow: 'hidden',
        boxSizing: 'border-box',
        ...invalidStyle,
      }}
    >
      <input
        type="text"
        inputMode={allowDecimal ? 'decimal' : 'numeric'}
        aria-label={ariaLabel}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(sanitizeNumericOnlyInput(e.target.value, allowDecimal))}
        style={{
          flex: 1,
          minWidth: 0,
          width: '100%',
          minHeight: compact ? '42px' : '40px',
          padding: compact ? '0.45rem 0.65rem' : '0.45rem 0.75rem',
          border: 'none',
          background: 'transparent',
          color: 'var(--text-primary)',
          fontSize: compact ? '0.84rem' : '0.86rem',
          fontWeight: 500,
          outline: 'none',
          boxSizing: 'border-box',
        }}
      />
      <span
        style={{
          padding: compact ? '0 0.65rem' : '0 0.75rem',
          minHeight: compact ? '42px' : '40px',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: compact ? '0.74rem' : '0.76rem',
          fontWeight: 700,
          color: 'var(--text-secondary)',
          backgroundColor: 'var(--bg-card)',
          borderLeft: '1px solid var(--border-light)',
          whiteSpace: 'nowrap',
          flexShrink: 0,
          userSelect: 'none',
        }}
      >
        {suffix}
      </span>
    </div>
  );
};

export interface DimensionToggleSectionProps {
  hasValue: boolean;
  summaryText?: string;
  label?: string;
  helperText?: string;
  compact?: boolean;
  children: React.ReactNode;
}

/**
 * Collapsible optional dimensions panel hidden behind "Tambah Dimensi (Opsional)".
 * Automatically expands if existing data is present (e.g. when editing an item with saved dimensions).
 */
export const DimensionToggleSection: React.FC<DimensionToggleSectionProps> = ({
  hasValue,
  summaryText,
  label = 'Tambah Dimensi (Opsional)',
  helperText,
  compact = false,
  children,
}) => {
  const [expanded, setExpanded] = useState<boolean>(hasValue);
  const [prevHasValue, setPrevHasValue] = useState<boolean>(hasValue);
  if (prevHasValue !== hasValue) {
    setPrevHasValue(hasValue);
    if (hasValue) {
      setExpanded(true);
    }
  }

  return (
    <div
      style={{
        borderRadius: '0.65rem',
        border: expanded ? '1px solid var(--border-light)' : '1px dashed var(--border-light)',
        backgroundColor: expanded ? 'rgba(255, 255, 255, 0.02)' : 'transparent',
        overflow: 'hidden',
        transition: 'border-color 0.15s ease',
      }}
    >
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        style={{
          width: '100%',
          minHeight: compact ? '44px' : '40px',
          padding: compact ? '0.55rem 0.75rem' : '0.5rem 0.85rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.5rem',
          background: 'transparent',
          border: 'none',
          color: 'var(--text-primary)',
          cursor: 'pointer',
          textAlign: 'left',
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', minWidth: 0, flex: 1 }}>
          <Ruler size={15} style={{ color: 'var(--primary)', flexShrink: 0 }} />
          <span style={{ fontSize: compact ? '0.8rem' : '0.82rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            {label}
          </span>
          {hasValue && (
            <span
              style={{
                fontSize: '0.68rem',
                fontWeight: 700,
                padding: '0.1rem 0.45rem',
                borderRadius: '999px',
                backgroundColor: 'var(--primary-glow)',
                color: 'var(--primary)',
                border: '1px solid rgba(16, 185, 129, 0.25)',
                whiteSpace: 'nowrap',
              }}
            >
              {summaryText || 'Terisi'}
            </span>
          )}
        </span>
        {expanded ? (
          <ChevronUp size={16} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
        ) : (
          <ChevronDown size={16} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
        )}
      </button>

      {expanded && (
        <div
          style={{
            padding: compact ? '0.65rem 0.75rem 0.75rem' : '0.75rem 0.9rem 0.9rem',
            borderTop: '1px solid var(--border-light)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.65rem',
          }}
        >
          {helperText && (
            <p style={{ margin: 0, fontSize: '0.73rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
              {helperText}
            </p>
          )}
          {children}
        </div>
      )}
    </div>
  );
};
