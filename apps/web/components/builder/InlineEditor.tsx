"use client";

import type { StoreDefinition, SectionDef } from "@dukkanify/core";
import { Input } from "@/components/ui/input";

/**
 * Inline editor for the highest-value fields (hero copy, brand colour, store
 * name). Every change produces a NEW StoreDefinition passed to onChange, which
 * updates the live preview immediately and records an undo step. Because the
 * store is plain validated data, editing is just an immutable update — no DOM
 * surgery, no AI round-trip.
 */
export function InlineEditor({
  store,
  onChange,
}: {
  store: StoreDefinition;
  onChange: (next: StoreDefinition) => void;
}) {
  const home = store.pages.find((p) => p.type === "home");
  const hero = home?.sections.find(
    (s): s is Extract<SectionDef, { type: "hero" }> => s.type === "hero",
  );

  function updateHero(patch: Partial<Extract<SectionDef, { type: "hero" }>>) {
    onChange({
      ...store,
      pages: store.pages.map((p) =>
        p.type !== "home"
          ? p
          : {
              ...p,
              sections: p.sections.map((s) =>
                s.type === "hero" ? { ...s, ...patch } : s,
              ),
            },
      ),
    });
  }

  return (
    <div className="space-y-3 rounded-md bg-sand/5 p-3">
      <p className="text-xs uppercase tracking-widest text-sand/60">Edit</p>

      <Field
        label="Store name"
        value={store.name}
        onChange={(name) => onChange({ ...store, name })}
      />

      {hero && (
        <>
          <Field
            label="Hero headline"
            value={hero.headline}
            onChange={(headline) => updateHero({ headline })}
          />
          <Field
            label="Hero subheadline"
            value={hero.subheadline}
            onChange={(subheadline) => updateHero({ subheadline })}
          />
          <Field
            label="CTA label"
            value={hero.ctaLabel}
            onChange={(ctaLabel) => updateHero({ ctaLabel })}
          />
        </>
      )}

      <div className="flex items-center gap-2">
        <label className="text-xs text-sand/70">Primary colour</label>
        <input
          type="color"
          value={store.theme.palette.primary}
          onChange={(e) =>
            onChange({
              ...store,
              theme: {
                ...store.theme,
                palette: { ...store.theme.palette, primary: e.target.value },
              },
            })
          }
          className="h-7 w-10 rounded border-none bg-transparent"
        />
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="block">
      <span className="text-xs text-sand/70">{label}</span>
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 h-9 border-sand/20 bg-sand/10 text-sand"
      />
    </label>
  );
}
