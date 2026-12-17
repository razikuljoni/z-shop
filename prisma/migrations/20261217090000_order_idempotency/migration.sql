-- A checkout form carries one idempotency key; retries of the same submit
-- return the already-created order instead of consuming stock again.
ALTER TABLE "Order" ADD COLUMN "idempotencyKey" TEXT;

CREATE UNIQUE INDEX "Order_idempotencyKey_key" ON "Order"("idempotencyKey");
