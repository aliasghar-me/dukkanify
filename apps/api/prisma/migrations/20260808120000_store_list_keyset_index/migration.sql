-- Composite index backing the dashboard's keyset pagination.
-- GET /store orders by (updatedAt, id) descending within one owner; this lets
-- Postgres seek directly to the cursor rather than sorting the owner's rows.
CREATE INDEX "stores_ownerId_updatedAt_id_idx" ON "stores"("ownerId", "updatedAt", "id");
