"use client";

import { useState } from "react";
import { t as resolveText, type Language, type StoreDefinition } from "@dukkanify/core";
import { Button } from "@/components/ui/button";
import { Group, LocalizedField } from "./controls";
import { countOccurrences, renameThroughout } from "../renameStore";
import { useTranslation } from "@/components/i18n/LocaleProvider";

/**
 * Store-level identity: name and description, plus the rename-propagation
 * prompt.
 *
 * Renaming updates the header and footer immediately, but the model also baked
 * the old name into product names and page copy at generation time. Those are
 * separate fields, so they cannot follow automatically — the editor remembers
 * what to search for and offers the rewrite explicitly rather than guessing.
 */
export function StoreFields({
  store,
  onChange,
  language,
}: {
  store: StoreDefinition;
  onChange: (next: StoreDefinition, coalesceKey?: string) => void;
  /** Which half of the bilingual copy the text fields edit. */
  language: Language;
}) {
  const { t } = useTranslation();
  // Rename propagation works on resolved strings, one language at a time: the
  // English name occurs in English product copy and the Arabic name in Arabic
  // copy, so searching for a language pair would match nothing. Tracked per
  // language for the same reason — switching the toggle must not make the
  // previous language's half-finished rename look stale.
  const currentName = resolveText(store.name, language);
  const [nameBefore, setNameBefore] = useState(currentName);
  const staleMentions =
    nameBefore !== currentName ? countOccurrences(store, nameBefore, language) : 0;

  return (
    <Group label={t("editor.store")} defaultOpen>
      <LocalizedField
        label={t("editor.storeName")}
        value={store.name}
        language={language}
        onFocus={() => setNameBefore(currentName)}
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
                currentName,
                language,
              );
              // No coalesce key: one deliberate action, one undo step.
              onChange(renamed);
              setNameBefore(currentName);
            }}
          >
            Rename them to {currentName}
          </Button>
        </div>
      )}

      <LocalizedField
        label={t("editor.description")}
        value={store.description}
        language={language}
        multiline
        onChange={(description) =>
          onChange({ ...store, description }, "store.description")
        }
      />
    </Group>
  );
}
