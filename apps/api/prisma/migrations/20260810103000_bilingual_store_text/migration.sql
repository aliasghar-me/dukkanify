-- Bilingual store text.
--
-- User-facing copy moves from TEXT to JSONB so one store can hold both an
-- English and an Arabic version of every field. The shape is `LocalizedText`
-- from @dukkanify/core: either a JSON string or {"en": "...", "ar": "..."}.
--
-- The `USING to_jsonb(...)` clause is the whole point of hand-writing this
-- migration. Postgres will not implicitly cast text to jsonb, so the generated
-- version of this statement fails outright; and the obvious repair — dropping
-- and re-adding the column — would silently empty every existing store. This
-- converts "GentleEarth Skincare" into the JSON string "GentleEarth Skincare",
-- which `localized()` already accepts and `t()` already resolves by falling
-- back to whichever language is present. Existing stores therefore keep
-- rendering exactly as they did, in the one language they were written in.
--
-- Reversible: `USING (name #>> '{}')` casts back for a plain-string value, but
-- a genuine {"en","ar"} pair has no lossless TEXT form. Down is not free.

ALTER TABLE "stores"
  ALTER COLUMN "name" SET DATA TYPE JSONB USING to_jsonb("name"),
  ALTER COLUMN "description" SET DATA TYPE JSONB USING to_jsonb("description");

ALTER TABLE "pages"
  ALTER COLUMN "title" SET DATA TYPE JSONB USING to_jsonb("title");

ALTER TABLE "products"
  ALTER COLUMN "name" SET DATA TYPE JSONB USING to_jsonb("name"),
  ALTER COLUMN "description" SET DATA TYPE JSONB USING to_jsonb("description"),
  ALTER COLUMN "category" SET DATA TYPE JSONB USING to_jsonb("category");

-- A b-tree index on ("storeId", "category") cannot follow the column to jsonb,
-- and nothing queried it: no repository or service filters products by
-- category. Dropped rather than reconstructed as a GIN index, which would
-- serve containment queries this application does not make.
DROP INDEX IF EXISTS "products_storeId_category_idx";
