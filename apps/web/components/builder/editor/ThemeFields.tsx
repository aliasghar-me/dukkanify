"use client";

import type { StoreDefinition, Theme } from "@dukkanify/core";
import { BODY_FONTS, HEADING_FONTS, PALETTE_ROLES, RADII } from "@dukkanify/core";
import { ColorField, Group, SelectField } from "./controls";
import { useTranslation } from "@/components/i18n/LocaleProvider";

/**
 * Design tokens.
 *
 * Every control here is generated from a constant exported by the contract, so
 * adding a font or a radius to the schema puts it in this picker with no edit —
 * and the renderer's font map is keyed by the same union, so a family that is
 * offered here is one that is actually wired up.
 */
export function ThemeFields({
  store,
  onChange,
}: {
  store: StoreDefinition;
  onChange: (next: StoreDefinition, coalesceKey?: string) => void;
}) {
  const { t } = useTranslation();
  function updateTheme(patch: Partial<Theme>, coalesceKey?: string) {
    onChange({ ...store, theme: { ...store.theme, ...patch } }, coalesceKey);
  }

  return (
    <Group label={t("editor.theme")}>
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
        label={t("editor.headingFont")}
        value={store.theme.typography.headingFont}
        options={HEADING_FONTS}
        onChange={(headingFont) =>
          updateTheme({ typography: { ...store.theme.typography, headingFont } })
        }
      />
      <SelectField
        label={t("editor.bodyFont")}
        value={store.theme.typography.bodyFont}
        options={BODY_FONTS}
        onChange={(bodyFont) =>
          updateTheme({ typography: { ...store.theme.typography, bodyFont } })
        }
      />
      <SelectField
        label={t("editor.radius")}
        value={store.theme.radius}
        options={RADII}
        onChange={(radius) => updateTheme({ radius })}
      />
    </Group>
  );
}
