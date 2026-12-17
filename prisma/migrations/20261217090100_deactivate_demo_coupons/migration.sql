-- Seeded demo coupons must never be redeemable on the live store. The owner
-- creates real coupons from the admin area; these rows stay for history.
UPDATE "Coupon"
SET "isActive" = false
WHERE "code" IN ('ZSHOP20', 'PRIME50', 'WELCOME10', 'FREESHIP');
