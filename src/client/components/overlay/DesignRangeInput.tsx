import React, { useEffect, useRef, useState } from 'react';

interface RangeEventLike {
  target: { value: string };
}

interface DesignRangeInputProps {
  min: number;
  max: number;
  step?: number;
  value: number;
  onChange: (event: RangeEventLike) => void;
  'aria-label'?: string;
}

/**
 * Range slider paired with a numeric field so exact values can be typed.
 * Keeps a compatible event-shaped onChange so existing call sites stay simple.
 */
export const DesignRangeInput: React.FC<DesignRangeInputProps> = ({
  min,
  max,
  step,
  value,
  onChange,
  'aria-label': ariaLabel
}) => {
  const safeValue = Number.isFinite(value) ? value : min;
  const [draft, setDraft] = useState(String(safeValue));
  const editingRef = useRef(false);

  useEffect(() => {
    if (!editingRef.current) setDraft(String(safeValue));
  }, [safeValue]);

  const clamp = (raw: number) => {
    if (!Number.isFinite(raw)) return safeValue;
    return Math.max(min, Math.min(max, raw));
  };

  const commit = () => {
    const parsed = Number(draft);
    if (!Number.isFinite(parsed) || draft.trim() === '') {
      setDraft(String(safeValue));
      return;
    }
    const next = clamp(parsed);
    setDraft(String(next));
    editingRef.current = false;
    if (next !== safeValue) onChange({ target: { value: String(next) } });
  };

  return (
    <span className="range-control">
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={safeValue}
        aria-label={ariaLabel}
        onChange={(e) => {
          editingRef.current = false;
          setDraft(e.target.value);
          onChange({ target: { value: e.target.value } });
        }}
      />
      <input
        type="number"
        className="input range-number"
        min={min}
        max={max}
        step="any"
        inputMode="decimal"
        value={draft}
        aria-label={ariaLabel ? `${ariaLabel} exact value` : 'Exact value'}
        onFocus={() => {
          editingRef.current = true;
        }}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            commit();
          } else if (e.key === 'Escape') {
            editingRef.current = false;
            setDraft(String(safeValue));
          }
        }}
        onBlur={() => {
          // Commit on blur so the Apply button still works when clicking it
          // takes focus away from the number field first.
          editingRef.current = false;
          commit();
        }}
      />
      <button
        type="button"
        className="range-apply-btn"
        onClick={commit}
        title="Apply typed value"
        aria-label="Apply value"
      >
        Apply
      </button>
    </span>
  );
};
