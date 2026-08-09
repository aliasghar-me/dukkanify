"use client";

import type { SectionDef } from "@dukkanify/core";
import { Field } from "./controls";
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
}: {
  section: SectionDef;
  /** `field` names the edited property, so each one is its own undo step. */
  onChange: (patch: Partial<SectionDef>, field: string) => void;
}) {
  const { t } = useTranslation();
  switch (section.type) {
    case "hero":
      return (
        <>
          <Field
            label={t("editor.headline")}
            value={section.headline}
            onChange={(headline) => onChange({ headline }, "headline")}
          />
          <Field
            label={t("editor.subheadline")}
            value={section.subheadline}
            multiline
            onChange={(subheadline) => onChange({ subheadline }, "subheadline")}
          />
          <Field
            label={t("editor.buttonLabel")}
            value={section.ctaLabel}
            onChange={(ctaLabel) => onChange({ ctaLabel }, "ctaLabel")}
          />
        </>
      );

    case "categories":
      return (
        <>
          <Field
            label={t("editor.title")}
            value={section.title}
            onChange={(title) => onChange({ title }, "title")}
          />
          <Field
            label={t("editor.categoriesHint")}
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
          label={t("editor.title")}
          value={section.title}
          onChange={(title) => onChange({ title }, "title")}
        />
      );

    case "richText":
      return (
        <>
          <Field
            label={t("editor.title")}
            value={section.title}
            onChange={(title) => onChange({ title }, "title")}
          />
          <Field
            label={t("editor.body")}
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
            label={t("editor.title")}
            value={section.title}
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
          <Field
            label={t("editor.address")}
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
            label={t("editor.title")}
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
