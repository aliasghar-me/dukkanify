"use client";

import type { Language, StoreDefinition } from "@dukkanify/core";
import { Group, LocalizedField, PriceField } from "./controls";
import { useTranslation } from "@/components/i18n/LocaleProvider";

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

export function ProductFields({
  store,
  onChange,
  language,
}: {
  store: StoreDefinition;
  onChange: (next: StoreDefinition, coalesceKey?: string) => void;
  /** Which half of the bilingual copy these fields edit. */
  language: Language;
}) {
  const { t } = useTranslation();
  return (
    <Group label={`Products (${store.products.length})`}>
      {store.products.map((product, i) => (
        <div
          key={i}
          className="border-t border-pistachio/15 pt-3 first:border-0 first:pt-0"
        >
          <LocalizedField
            label={t("editor.name")}
            value={product.name}
            language={language}
            onChange={(name) =>
              onChange(patchProduct(store, i, { name }), `product.${i}.name`)
            }
          />
          <LocalizedField
            label={t("editor.description")}
            value={product.description}
            language={language}
            multiline
            onChange={(description) =>
              onChange(
                patchProduct(store, i, { description }),
                `product.${i}.description`,
              )
            }
          />
          <div className="grid grid-cols-2 gap-2">
            {/* Editing a category here changes only this product's shelf. The
                categories section lists them separately and the contract
                requires the two to agree in BOTH languages, so a rename that
                stops here fails validation on save rather than silently
                producing a dead link. */}
            <LocalizedField
              label={t("editor.category")}
              value={product.category}
              language={language}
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
  );
}
