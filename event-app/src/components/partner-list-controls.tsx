"use client";
import { useEffect, useRef } from "react";
import {
  matchesSelection,
  toggleSelection,
  type MultiSelection,
} from "@/lib/partner-list";
export function PartnerMultiFilter({
  label,
  options,
  selected,
  onChange,
  disabled = false,
}: {
  label: string;
  options: { value: string; label: string }[];
  selected: MultiSelection;
  onChange: (selected: MultiSelection) => void;
  disabled?: boolean;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    function outside(event: PointerEvent) {
      if (ref.current && !ref.current.contains(event.target as Node))
        ref.current.open = false;
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape" && ref.current?.open) {
        ref.current.open = false;
        ref.current.querySelector("summary")?.focus();
      }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  return (
    <details className="partner-filter" ref={ref}>
      <summary
        aria-label={`Filtr: ${label}`}
        aria-disabled={disabled}
        onClick={(event) => {
          if (disabled) event.preventDefault();
        }}
      >
        {label}
        <span>
          {selected === null
            ? "Vše"
            : selected.length === 0
              ? "Nic"
              : `${selected.length} vybráno`}
        </span>
        <span aria-hidden="true">⌄</span>
      </summary>
      <div
        className="partner-filter-options"
        role="group"
        aria-label={`Možnosti: ${label}`}
      >
        <div className="partner-filter-actions">
          <button
            type="button"
            disabled={disabled}
            onClick={() => onChange(null)}
          >
            Vše
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onChange([])}
          >
            Nic
          </button>
        </div>
        {options.map((option) => (
          <label key={option.value}>
            <input
              type="checkbox"
              disabled={disabled}
              checked={matchesSelection(selected, option.value)}
              onChange={() =>
                onChange(
                  toggleSelection(
                    selected,
                    option.value,
                    options.map((o) => o.value),
                  ),
                )
              }
            />
            {option.label}
          </label>
        ))}
      </div>
    </details>
  );
}
