"use client";

import {
  t as resolveText,
  type Language,
  type PageDef,
  type SectionDef,
  type StoreDefinition,
} from "@dukkanify/core";
import { Button } from "@/components/ui/button";
import { Group, LocalizedField } from "./controls";
import { SectionFields } from "./SectionFields";
import { useTranslation } from "@/components/i18n/LocaleProvider";

/**
 * Why regeneration is offered per section but only for a saved, unmodified
 * store: the API regenerates against the *persisted* section, so running it
 * over unsaved edits would quietly discard them. Rather than guess, the control
 * says what it needs.
 */
export interface SectionRegeneration {
  /** Index of the section currently being regenerated, or null. */
  busyIndex: number | null;
  /** Why regeneration is unavailable right now; undefined when it is available. */
  unavailableReason?: string;
  onRegenerate: (sectionIndex: number) => void;
}

export function PageFields({
  store,
  page,
  onChange,
  regeneration,
  language,
}: {
  store: StoreDefinition;
  page: PageDef;
  onChange: (next: StoreDefinition, coalesceKey?: string) => void;
  regeneration?: SectionRegeneration;
  /** Which half of the bilingual copy these fields edit. */
  language: Language;
}) {
  const { t } = useTranslation();
  /** Replaces one section on one page, leaving every other page untouched. */
  function updateSection(index: number, patch: Partial<SectionDef>, field: string) {
    onChange(
      {
        ...store,
        pages: store.pages.map((p) =>
          p.slug !== page.slug
            ? p
            : {
                ...p,
                sections: p.sections.map((s, i) =>
                  i === index ? ({ ...s, ...patch } as SectionDef) : s,
                ),
              },
        ),
      },
      `section.${page.slug}.${index}.${field}`,
    );
  }

  return (
    <Group label={`Page — ${resolveText(page.title, language)}`} defaultOpen>
      <LocalizedField
        label={t("editor.pageTitle")}
        value={page.title}
        language={language}
        onChange={(title) =>
          onChange(
            {
              ...store,
              pages: store.pages.map((p) => (p.slug === page.slug ? { ...p, title } : p)),
            },
            `page.${page.slug}.title`,
          )
        }
      />

      {page.sections.map((section, i) => (
        <div key={i} className="border-t border-pistachio/15 pt-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-[11px] uppercase tracking-widest text-sand/40">
              {section.type}
            </p>
            {regeneration && (
              <Button
                size="sm"
                variant="outline"
                title={regeneration.unavailableReason}
                disabled={
                  regeneration.busyIndex !== null ||
                  regeneration.unavailableReason !== undefined
                }
                onClick={() => regeneration.onRegenerate(i)}
                className="h-6 border-pistachio/25 bg-transparent px-2 text-[11px] text-sand/70 hover:bg-sand/10 hover:text-sand"
              >
                {regeneration.busyIndex === i ? "Rewriting…" : "Rewrite with AI"}
              </Button>
            )}
          </div>
          <SectionFields
            language={language}
            section={section}
            onChange={(patch, field) => updateSection(i, patch, field)}
          />
        </div>
      ))}

      {regeneration?.unavailableReason && (
        <p className="text-[11px] text-sand/40">{regeneration.unavailableReason}</p>
      )}
    </Group>
  );
}
