"use client";

import {
  t as resolveText,
  withLanguage,
  type Language,
  type SectionDef,
} from "@dukkanify/core";
import { Field, LocalizedField } from "./controls";
import { useTranslation } from "@/components/i18n/LocaleProvider";

/**
 * Fields for one section, chosen by its `type`.
 *
 * The `never` fallback is the point: if a variant is added to SectionSchema and
 * not handled here, TypeScript rejects the assignment and the build fails rather
 * than silently rendering an uneditable section.
 */
export function SectionFields({
  section,
  onChange,
  language,
}: {
  section: SectionDef;
  /** `field` names the edited property, so each one is its own undo step. */
  onChange: (patch: Partial<SectionDef>, field: string) => void;
  /** Which half of the bilingual copy these fields edit. */
  language: Language;
}) {
  const { t } = useTranslation();
  switch (section.type) {
    case "hero":
      return (
        <>
          <LocalizedField
            label={t("editor.headline")}
            value={section.headline}
            language={language}
            onChange={(headline) => onChange({ headline }, "headline")}
          />
          <LocalizedField
            label={t("editor.subheadline")}
            value={section.subheadline}
            language={language}
            multiline
            onChange={(subheadline) => onChange({ subheadline }, "subheadline")}
          />
          <LocalizedField
            label={t("editor.buttonLabel")}
            value={section.ctaLabel}
            language={language}
            onChange={(ctaLabel) => onChange({ ctaLabel }, "ctaLabel")}
          />
        </>
      );

    case "categories":
      return (
        <>
          <LocalizedField
            label={t("editor.title")}
            value={section.title}
            language={language}
            onChange={(title) => onChange({ title }, "title")}
          />
          {/* Edited as one comma-separated line, in the current language only.
              Each entry is matched back to its old pair BY POSITION, so the
              other language survives a rename in this one. Reordering the list
              therefore reorders both languages together, which is the intended
              reading — these are the same shelves, named twice. */}
          <Field
            label={t("editor.categoriesHint")}
            value={section.categories.map((c) => resolveText(c, language)).join(", ")}
            onChange={(value) =>
              onChange(
                {
                  categories: value
                    .split(",")
                    .map((c) => c.trim())
                    .filter(Boolean)
                    .map((label, i) => {
                      const existing = section.categories[i];
                      return existing ? withLanguage(existing, language, label) : label;
                    }),
                },
                "categories",
              )
            }
          />
        </>
      );

    case "products":
      return (
        <LocalizedField
          label={t("editor.title")}
          value={section.title}
          language={language}
          onChange={(title) => onChange({ title }, "title")}
        />
      );

    case "richText":
      return (
        <>
          <LocalizedField
            label={t("editor.title")}
            value={section.title}
            language={language}
            onChange={(title) => onChange({ title }, "title")}
          />
          <LocalizedField
            label={t("editor.body")}
            value={section.body}
            language={language}
            multiline
            rows={5}
            onChange={(body) => onChange({ body }, "body")}
          />
        </>
      );

    case "contact":
      return (
        <>
          <LocalizedField
            label={t("editor.title")}
            value={section.title}
            language={language}
            onChange={(title) => onChange({ title }, "title")}
          />
          <Field
            label={t("editor.email")}
            value={section.email}
            onChange={(email) => onChange({ email }, "email")}
          />
          <Field
            label={t("editor.phone")}
            value={section.phone}
            onChange={(phone) => onChange({ phone }, "phone")}
          />
          <LocalizedField
            label={t("editor.address")}
            value={section.address}
            language={language}
            multiline
            onChange={(address) => onChange({ address }, "address")}
          />
        </>
      );

    case "testimonials":
      return (
        <>
          <LocalizedField
            label={t("editor.title")}
            value={section.title}
            language={language}
            onChange={(title) => onChange({ title }, "title")}
          />
          {section.items.map((item, i) => (
            <div key={i} className="mt-2">
              <LocalizedField
                label={`Quote ${i + 1}`}
                value={item.quote}
                language={language}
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
              <LocalizedField
                label={`Author ${i + 1}`}
                value={item.author}
                language={language}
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
