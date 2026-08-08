"use client";

import type { StoreDefinition } from "@dukkanify/core";
import { Field, Group, PriceField } from "./controls";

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
  return (
    <Group label={`Products (${store.products.length})`}>
      {store.products.map((product, i) => (
        <div
          key={i}
          className="border-t border-pistachio/15 pt-3 first:border-0 first:pt-0"
        >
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
  );
}
