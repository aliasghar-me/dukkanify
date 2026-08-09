"use client";

import type { StoreDefinition } from "@dukkanify/core";
import { Field, Group, PriceField } from "./controls";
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
}: {
  store: StoreDefinition;
  onChange: (next: StoreDefinition, coalesceKey?: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <Group label={`Products (${store.products.length})`}>
      {store.products.map((product, i) => (
        <div
          key={i}
          className="border-t border-pistachio/15 pt-3 first:border-0 first:pt-0"
        >
          <Field
            label={t("editor.name")}
            value={product.name}
            onChange={(name) =>
              onChange(patchProduct(store, i, { name }), `product.${i}.name`)
            }
          />
          <Field
            label={t("editor.description")}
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
              label={t("editor.category")}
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
  );
}
