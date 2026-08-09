"use client";

import { useState } from "react";
import type { StoreDefinition } from "@dukkanify/core";
import { Button } from "@/components/ui/button";
import { Field, Group } from "./controls";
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
}: {
  store: StoreDefinition;
  onChange: (next: StoreDefinition, coalesceKey?: string) => void;
}) {
  const { t } = useTranslation();
  /** The name as it was when the field was last focused. */
  const [nameBefore, setNameBefore] = useState(store.name);
  const staleMentions =
    nameBefore !== store.name ? countOccurrences(store, nameBefore) : 0;

  return (
    <Group label={t("editor.store")} defaultOpen>
      <Field
        label={t("editor.storeName")}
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
              const { store: renamed } = renameThroughout(store, nameBefore, store.name);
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
        label={t("editor.description")}
        value={store.description}
        multiline
        onChange={(description) =>
          onChange({ ...store, description }, "store.description")
        }
      />
    </Group>
  );
}
