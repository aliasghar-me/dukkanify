"use client";

import type { PageDef, SectionDef, StoreDefinition, Theme } from "@dukkanify/core";
import {
  BODY_FONTS,
  HEADING_FONTS,
  PALETTE_ROLES,
  RADII,
  toMajor,
  toMinor,
} from "@dukkanify/core";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { countOccurrences, renameThroughout } from "./renameStore";

/**
 * The inline editor.
 *
 * Every control produces a NEW StoreDefinition and hands it to `onChange`, which
 * updates the live preview immediately and records one undo step. Because the
 * store is plain validated data, editing is an immutable update — no DOM
 * surgery, no AI round-trip, and undo/redo comes for free.
 *
 * The section fields are driven by the discriminated union rather than
 * hand-written per page, so adding a section type to the contract surfaces a
 * compile error here until it is editable too — the editor can't silently fall
 * behind the schema.
 */
export function InlineEditor({
  store,
  onChange,
  pageSlug,
}: {
  store: StoreDefinition;
  /**
   * `coalesceKey` identifies the field being edited, so a run of keystrokes in
   * one input collapses into a single undo step. See useHistory.
   */
  onChange: (next: StoreDefinition, coalesceKey?: string) => void;
  /** Which page's sections to edit. Defaults to the home page. */
  pageSlug?: string;
}) {
  const home = store.pages.find((p) => p.type === "home") ?? store.pages[0];
  const page = pageSlug ? (store.pages.find((p) => p.slug === pageSlug) ?? home) : home;

  /**
   * The name as it was when the field was last focused.
   *
   * Renaming the store updates the header and footer immediately, but the model
   * also baked the old name into product names and page copy at generation
   * time. Those are separate fields, so they cannot follow automatically —
   * this remembers what to search for so the rename can be offered explicitly.
   */
  const [nameBefore, setNameBefore] = useState(store.name);
  const staleMentions =
    nameBefore !== store.name ? countOccurrences(store, nameBefore) : 0;

  /** Replaces one section on one page, leaving every other page untouched. */
  function updateSection(
    target: PageDef,
    index: number,
    patch: Partial<SectionDef>,
    coalesceKey?: string,
  ) {
    onChange(
      {
        ...store,
        pages: store.pages.map((p) =>
          p.slug !== target.slug
            ? p
            : {
                ...p,
                sections: p.sections.map((s, i) =>
                  i === index ? ({ ...s, ...patch } as SectionDef) : s,
                ),
              },
        ),
      },
      coalesceKey,
    );
  }

  function updateTheme(patch: Partial<Theme>, coalesceKey?: string) {
    onChange({ ...store, theme: { ...store.theme, ...patch } }, coalesceKey);
  }

  return (
    <div className="space-y-3">
      <Group label="Store" defaultOpen>
        <Field
          label="Store name"
          value={store.name}
          onFocus={() => setNameBefore(store.name)}
          onChange={(name) => onChange({ ...store, name }, "store.name")}
        />

        {staleMentions > 0 && (
          <div className="rounded-md border border-gold/30 bg-gold/10 p-2">
            <p className="text-xs text-sand/80">
              {staleMentions} {staleMentions === 1 ? "place" : "places"} still
              {" mention "}
              <span className="font-medium">{nameBefore}</span> — product names and page
              copy keep the name they were generated with.
            </p>
            <Button
              size="sm"
              variant="gold"
              className="mt-2 h-7 text-xs"
              onClick={() => {
                const { store: renamed } = renameThroughout(
                  store,
                  nameBefore,
                  store.name,
                );
                // No coalesce key: one deliberate action, one undo step.
                onChange(renamed);
                setNameBefore(store.name);
              }}
            >
              Rename them to {store.name}
            </Button>
          </div>
        )}
        <Field
          label="Description"
          value={store.description}
          multiline
          onChange={(description) =>
            onChange({ ...store, description }, "store.description")
          }
        />
      </Group>

      <Group label="Theme">
        <div className="grid grid-cols-2 gap-2">
          {PALETTE_ROLES.map((role) => (
            <ColorField
              key={role}
              label={role}
              value={store.theme.palette[role]}
              onChange={(value) =>
                updateTheme(
                  { palette: { ...store.theme.palette, [role]: value } },
                  `theme.palette.${role}`,
                )
              }
            />
          ))}
        </div>
        <SelectField
          label="Heading font"
          value={store.theme.typography.headingFont}
          options={HEADING_FONTS}
          onChange={(headingFont) =>
            updateTheme({ typography: { ...store.theme.typography, headingFont } })
          }
        />
        <SelectField
          label="Body font"
          value={store.theme.typography.bodyFont}
          options={BODY_FONTS}
          onChange={(bodyFont) =>
            updateTheme({ typography: { ...store.theme.typography, bodyFont } })
          }
        />
        <SelectField
          label="Corner radius"
          value={store.theme.radius}
          options={RADII}
          onChange={(radius) => updateTheme({ radius })}
        />
      </Group>

      {page && (
        <Group label={`Page — ${page.title}`} defaultOpen>
          <Field
            label="Page title"
            value={page.title}
            onChange={(title) =>
              onChange(
                {
                  ...store,
                  pages: store.pages.map((p) =>
                    p.slug === page.slug ? { ...p, title } : p,
                  ),
                },
                `page.${page.slug}.title`,
              )
            }
          />
          {page.sections.map((section, i) => (
            <div key={i} className="border-t border-sand/10 pt-3">
              <p className="mb-2 text-[11px] uppercase tracking-widest text-sand/40">
                {section.type}
              </p>
              <SectionFields
                section={section}
                onChange={(patch, field) =>
                  updateSection(page, i, patch, `section.${page.slug}.${i}.${field}`)
                }
              />
            </div>
          ))}
        </Group>
      )}

      <Group label={`Products (${store.products.length})`}>
        {store.products.map((product, i) => (
          <div key={i} className="border-t border-sand/10 pt-3 first:border-0 first:pt-0">
            <Field
              label="Name"
              value={product.name}
              onChange={(name) =>
                onChange(patchProduct(store, i, { name }), `product.${i}.name`)
              }
            />
            <Field
              label="Description"
              value={product.description}
              multiline
              onChange={(description) =>
                onChange(
                  patchProduct(store, i, { description }),
                  `product.${i}.description`,
                )
              }
            />
            <div className="grid grid-cols-2 gap-2">
              <Field
                label="Category"
                value={product.category}
                onChange={(category) =>
                  onChange(patchProduct(store, i, { category }), `product.${i}.category`)
                }
              />
              <PriceField
                label={`Price (${store.currency})`}
                minor={product.priceMinor}
                onChange={(priceMinor) =>
                  onChange(patchProduct(store, i, { priceMinor }), `product.${i}.price`)
                }
              />
            </div>
          </div>
        ))}
      </Group>
    </div>
  );
}

/** Immutably replaces one product. */
function patchProduct(
  store: StoreDefinition,
  index: number,
  patch: Partial<StoreDefinition["products"][number]>,
): StoreDefinition {
  return {
    ...store,
    products: store.products.map((p, i) => (i === index ? { ...p, ...patch } : p)),
  };
}

/**
 * Fields for one section, chosen by its `type`.
 *
 * The `never` fallback is the point: if a variant is added to SectionSchema and
 * not handled here, TypeScript rejects the assignment and the build fails rather
 * than silently rendering an uneditable section.
 */
function SectionFields({
  section,
  onChange,
}: {
  section: SectionDef;
  /** `field` names the edited property, so each one is its own undo step. */
  onChange: (patch: Partial<SectionDef>, field: string) => void;
}) {
  switch (section.type) {
    case "hero":
      return (
        <>
          <Field
            label="Headline"
            value={section.headline}
            onChange={(headline) => onChange({ headline }, "headline")}
          />
          <Field
            label="Subheadline"
            value={section.subheadline}
            multiline
            onChange={(subheadline) => onChange({ subheadline }, "subheadline")}
          />
          <Field
            label="Button label"
            value={section.ctaLabel}
            onChange={(ctaLabel) => onChange({ ctaLabel }, "ctaLabel")}
          />
        </>
      );

    case "categories":
      return (
        <>
          <Field
            label="Title"
            value={section.title}
            onChange={(title) => onChange({ title }, "title")}
          />
          <Field
            label="Categories (comma separated)"
            value={section.categories.join(", ")}
            onChange={(value) =>
              onChange(
                {
                  categories: value
                    .split(",")
                    .map((c) => c.trim())
                    .filter(Boolean),
                },
                "categories",
              )
            }
          />
        </>
      );

    case "products":
      return (
        <Field
          label="Title"
          value={section.title}
          onChange={(title) => onChange({ title }, "title")}
        />
      );

    case "richText":
      return (
        <>
          <Field
            label="Title"
            value={section.title}
            onChange={(title) => onChange({ title }, "title")}
          />
          <Field
            label="Body"
            value={section.body}
            multiline
            rows={5}
            onChange={(body) => onChange({ body }, "body")}
          />
        </>
      );

    case "contact":
      return (
        <>
          <Field
            label="Title"
            value={section.title}
            onChange={(title) => onChange({ title }, "title")}
          />
          <Field
            label="Email"
            value={section.email}
            onChange={(email) => onChange({ email }, "email")}
          />
          <Field
            label="Phone"
            value={section.phone}
            onChange={(phone) => onChange({ phone }, "phone")}
          />
          <Field
            label="Address"
            value={section.address}
            multiline
            onChange={(address) => onChange({ address }, "address")}
          />
        </>
      );

    case "testimonials":
      return (
        <>
          <Field
            label="Title"
            value={section.title}
            onChange={(title) => onChange({ title }, "title")}
          />
          {section.items.map((item, i) => (
            <div key={i} className="mt-2">
              <Field
                label={`Quote ${i + 1}`}
                value={item.quote}
                multiline
                onChange={(quote) =>
                  onChange(
                    {
                      items: section.items.map((t, j) => (j === i ? { ...t, quote } : t)),
                    },
                    `items.${i}.quote`,
                  )
                }
              />
              <Field
                label={`Author ${i + 1}`}
                value={item.author}
                onChange={(author) =>
                  onChange(
                    {
                      items: section.items.map((t, j) =>
                        j === i ? { ...t, author } : t,
                      ),
                    },
                    `items.${i}.author`,
                  )
                }
              />
            </div>
          ))}
        </>
      );

    default: {
      const exhaustive: never = section;
      return exhaustive;
    }
  }
}

/* ── Controls ────────────────────────────────────────────────────────────── */

function Group({
  label,
  children,
  defaultOpen = false,
}: {
  label: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  return (
    <details open={defaultOpen} className="rounded-md bg-sand/5 p-3">
      <summary className="cursor-pointer text-xs uppercase tracking-widest text-sand/60">
        {label}
      </summary>
      <div className="mt-3 space-y-2">{children}</div>
    </details>
  );
}

function Field({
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
  const className = "mt-1 w-full border-sand/20 bg-sand/10 text-sand";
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

function ColorField({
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

function SelectField<T extends string>({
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
        className="mt-1 h-9 w-full rounded-md border border-sand/20 bg-sand/10 px-2 text-sm text-sand"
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
function PriceField({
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
        className="mt-1 h-9 border-sand/20 bg-sand/10 text-sand"
      />
    </label>
  );
}
