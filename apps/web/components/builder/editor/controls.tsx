"use client";

import { toMajor, toMinor } from "@dukkanify/core";
import { Input } from "@/components/ui/input";

/**
 * The editor's input primitives.
 *
 * Deliberately dumb: each one renders a labelled control and reports a value.
 * None of them know what a store is, which is what lets the field groups above
 * them be short enough to read in one screen.
 */

export function Group({
  label,
  children,
  defaultOpen = false,
}: {
  label: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  return (
    <details open={defaultOpen} className="rounded-md bg-ink/40 p-3">
      <summary className="cursor-pointer text-xs uppercase tracking-widest text-pistachio/80">
        {label}
      </summary>
      <div className="mt-3 space-y-2">{children}</div>
    </details>
  );
}

export function Field({
  label,
  value,
  onChange,
  onFocus,
  multiline = false,
  rows = 2,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  onFocus?: () => void;
  multiline?: boolean;
  rows?: number;
}) {
  // Each input owns its coalesce key via the caller's onChange closure.
  const className = "mt-1 w-full border-pistachio/25 bg-sand/10 text-sand";
  return (
    <label className="block">
      <span className="text-xs text-sand/70">{label}</span>
      {multiline ? (
        <textarea
          value={value}
          rows={rows}
          onFocus={onFocus}
          onChange={(e) => onChange(e.target.value)}
          className={`${className} rounded-md border px-3 py-2 text-sm`}
        />
      ) : (
        <Input
          value={value}
          onFocus={onFocus}
          onChange={(e) => onChange(e.target.value)}
          className={`${className} h-9`}
        />
      )}
    </label>
  );
}

export function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="flex items-center gap-2">
      <input
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-7 w-9 shrink-0 rounded border-none bg-transparent"
      />
      <span className="text-xs capitalize text-sand/70">{label}</span>
    </label>
  );
}

export function SelectField<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly T[];
  onChange: (v: T) => void;
}) {
  return (
    <label className="block">
      <span className="text-xs text-sand/70">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="mt-1 h-9 w-full rounded-md border border-pistachio/25 bg-sand/10 px-2 text-sm text-sand"
      >
        {options.map((option) => (
          <option key={option} value={option} className="text-oud">
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}

/**
 * Money is edited in major units (79.00) but stored in minor units (7900), so
 * the conversion happens here at the boundary and the contract never sees a
 * float. A half-typed value like "79." parses to NaN, which would fail schema
 * validation on save — so the previous value is kept until the input is valid.
 */
export function PriceField({
  label,
  minor,
  onChange,
}: {
  label: string;
  minor: number;
  onChange: (minor: number) => void;
}) {
  return (
    <label className="block">
      <span className="text-xs text-sand/70">{label}</span>
      <Input
        type="number"
        min={0.01}
        step={0.01}
        value={toMajor(minor)}
        onChange={(e) => {
          const major = Number.parseFloat(e.target.value);
          if (Number.isFinite(major) && major > 0) onChange(toMinor(major));
        }}
        className="mt-1 h-9 border-pistachio/25 bg-sand/10 text-sand"
      />
    </label>
  );
}
