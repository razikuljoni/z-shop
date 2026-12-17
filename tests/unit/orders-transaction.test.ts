import { describe, expect, it } from 'vitest';
import { placeOrder } from '@/lib/orders';
import type { PrismaClient } from '@/prisma/generated/client';

type FakeOrder = {
  id: string;
  orderNumber: string;
  total: number;
  tranId: string | null;
  paymentMethod: 'COD' | 'SSLCOMMERZ';
  userId: string | null;
  idempotencyKey: string | null;
};

type FakeCoupon = {
  id: string;
  code: string;
  isActive: boolean;
  maxUses: number | null;
  usedCount: number;
  discountType: 'PERCENT' | 'FIXED';
  value: number;
  minSubtotal: number;
  expiresAt: Date | null;
};

type FakeState = {
  cart: { id: string; items: { variantId: string; quantity: number }[] } | null;
  variantStock: Record<string, number>;
  orderCount: number;
  orders?: FakeOrder[];
  coupon?: FakeCoupon | null;
};

const clone = (state: FakeState): FakeState => JSON.parse(JSON.stringify(state)) as FakeState;

/**
 * Fake transaction client with real commit/rollback semantics: writes are
 * discarded when the callback throws, and a `FOR UPDATE` call serializes
 * concurrent transactions on the same cart row.
 */
function createFakeDb(initial: FakeState, failOnVariant?: string) {
  let state = clone(initial);
  let lock: symbol | null = null;
  const released: Array<() => void> = [];

  const db = {
    state: () => state,
    async $transaction<T>(fn: (tx: unknown) => Promise<T>): Promise<T> {
      const token = Symbol('transaction');
      let snapshot = clone(state);
      let holdsLock = false;

      const tx = {
        $queryRaw: async (_sql: TemplateStringsArray, ..._params: unknown[]) => {
          while (lock !== null && lock !== token) {
            await new Promise<void>((resolve) => released.push(resolve));
          }
          lock = token;
          holdsLock = true;
          // A real transaction starts when it acquires the row lock, not when
          // the callback was queued.
          snapshot = clone(state);
        },
        storeSettings: { findUnique: async () => null },
        cart: {
          findUnique: async () => {
            if (!state.cart) return null;
            return {
              id: state.cart.id,
              items: state.cart.items.map((item) => ({
                productId: item.variantId,
                variantId: item.variantId,
                quantity: item.quantity,
                product: { status: 'ACTIVE', basePrice: 1000, title: 'Test product' },
                variant: {
                  name: 'Default',
                  sku: 'SKU',
                  priceDelta: 0,
                  stock: state.variantStock[item.variantId] ?? 0,
                },
              })),
            };
          },
        },
        address: {
          findFirst: async () => ({
            recipient: 'Test Buyer',
            phone: '01700000000',
            line1: 'House 1, Road 2',
            line2: null,
            city: 'Dhaka',
            area: null,
            zone: 'INSIDE_DHAKA',
          }),
        },
        coupon: {
          findUnique: async ({ where }: { where: { code: string } }) =>
            state.coupon && state.coupon.code === where.code ? { ...state.coupon } : null,
          updateMany: async ({
            where,
            data,
          }: {
            where: { id: string; isActive?: boolean; usedCount?: { lt: number } };
            data: { usedCount: { increment: number } };
          }) => {
            const coupon = state.coupon;
            if (!coupon || coupon.id !== where.id) return { count: 0 };
            if (where.isActive && !coupon.isActive) return { count: 0 };
            if (where.usedCount?.lt !== undefined && coupon.usedCount >= where.usedCount.lt) return { count: 0 };
            coupon.usedCount += data.usedCount.increment;
            return { count: 1 };
          },
        },
        variant: {
          findUnique: async ({ where }: { where: { id: string } }) => {
            if (!(where.id in state.variantStock)) return null;
            return {
              id: where.id,
              name: 'Default',
              sku: 'SKU',
              priceDelta: 0,
              stock: state.variantStock[where.id],
              product: { id: 'product-1', status: 'ACTIVE', basePrice: 1000, title: 'Test product' },
            };
          },
          updateMany: async ({
            where,
            data,
          }: {
            where: { id: string; stock: { gte: number } };
            data: { stock: { decrement: number } };
          }) => {
            const current = state.variantStock[where.id] ?? 0;
            if (failOnVariant === where.id || current < where.stock.gte) return { count: 0 };
            state.variantStock[where.id] = current - data.stock.decrement;
            return { count: 1 };
          },
        },
        order: {
          findFirst: async ({ where }: { where: { idempotencyKey: string; userId: string | null } }) =>
            (state.orders ?? []).find(
              (order) => order.idempotencyKey === where.idempotencyKey && order.userId === where.userId,
            ) ?? null,
          create: async ({
            data,
          }: {
            data: { idempotencyKey?: string | null; userId: string | null };
          }) => {
            state.orderCount += 1;
            const order: FakeOrder = {
              id: `order-${state.orderCount}`,
              orderNumber: `ZS-${state.orderCount}`,
              total: 2060,
              tranId: null,
              paymentMethod: 'COD',
              userId: data.userId,
              idempotencyKey: data.idempotencyKey ?? null,
            };
            state.orders = [...(state.orders ?? []), order];
            return {
              id: order.id,
              orderNumber: order.orderNumber,
              total: order.total,
              tranId: order.tranId,
              paymentMethod: order.paymentMethod,
            };
          },
        },
        cartItem: {
          deleteMany: async () => {
            if (state.cart) state.cart.items = [];
            return { count: 1 };
          },
        },
      };

      try {
        return await fn(tx);
      } catch (error) {
        state = snapshot;
        throw error;
      } finally {
        if (holdsLock) {
          lock = null;
          released.shift()?.();
        }
      }
    },
  };

  return db as unknown as Pick<PrismaClient, '$transaction'> & { state: () => FakeState };
}

describe('placeOrder transaction', () => {
  it('rolls back an earlier stock decrement when a later cart line fails', async () => {
    const db = createFakeDb(
      {
        cart: {
          id: 'cart-1',
          items: [
            { variantId: 'v1', quantity: 1 },
            { variantId: 'v2', quantity: 1 },
          ],
        },
        variantStock: { v1: 10, v2: 10 },
        orderCount: 0,
      },
      'v2',
    );

    const result = await placeOrder('user-1', { addressId: 'addr-1' }, db);

    expect(result).toEqual({ ok: false, reason: 'cart-has-issues' });
    expect(db.state().variantStock.v1).toBe(10);
    expect(db.state().orderCount).toBe(0);
  });

  it('creates one order when the same cart is submitted twice concurrently', async () => {
    const db = createFakeDb({
      cart: { id: 'cart-1', items: [{ variantId: 'v1', quantity: 2 }] },
      variantStock: { v1: 5 },
      orderCount: 0,
    });

    const results = await Promise.all([
      placeOrder('user-1', { addressId: 'addr-1' }, db),
      placeOrder('user-1', { addressId: 'addr-1' }, db),
    ]);

    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(db.state().orderCount).toBe(1);
    expect(db.state().variantStock.v1).toBe(3);
  });

  it('returns the same order when the same idempotency key is submitted again', async () => {
    const db = createFakeDb({
      cart: { id: 'cart-1', items: [{ variantId: 'v1', quantity: 1 }] },
      variantStock: { v1: 5 },
      orderCount: 0,
    });

    const first = await placeOrder('user-1', { addressId: 'addr-1', idempotencyKey: 'key-12345678' }, db);
    const second = await placeOrder('user-1', { addressId: 'addr-1', idempotencyKey: 'key-12345678' }, db);

    expect(first).toMatchObject({ ok: true, orderNumber: 'ZS-1' });
    expect(second).toEqual(first);
    expect(db.state().orderCount).toBe(1);
    expect(db.state().variantStock.v1).toBe(4);
  });

  it('rejects a coupon whose usage limit was already reached and rolls back stock', async () => {
    const db = createFakeDb({
      cart: { id: 'cart-1', items: [{ variantId: 'v1', quantity: 1 }] },
      variantStock: { v1: 5 },
      orderCount: 0,
      coupon: {
        id: 'coupon-1',
        code: 'ONCE',
        isActive: true,
        maxUses: 2,
        usedCount: 2,
        discountType: 'FIXED',
        value: 100,
        minSubtotal: 0,
        expiresAt: null,
      },
    });

    const result = await placeOrder('user-1', { addressId: 'addr-1', couponCode: 'ONCE' }, db);

    expect(result).toEqual({ ok: false, reason: 'invalid-coupon' });
    expect(db.state().orderCount).toBe(0);
    expect(db.state().variantStock.v1).toBe(5);
  });

  it('claims a coupon atomically when the cap has room and increments usage once', async () => {
    const db = createFakeDb({
      cart: { id: 'cart-1', items: [{ variantId: 'v1', quantity: 1 }] },
      variantStock: { v1: 5 },
      orderCount: 0,
      coupon: {
        id: 'coupon-1',
        code: 'ONCE',
        isActive: true,
        maxUses: 2,
        usedCount: 1,
        discountType: 'FIXED',
        value: 100,
        minSubtotal: 0,
        expiresAt: null,
      },
    });

    const result = await placeOrder('user-1', { addressId: 'addr-1', couponCode: 'ONCE' }, db);

    expect(result.ok).toBe(true);
    expect(db.state().orderCount).toBe(1);
    expect(db.state().coupon?.usedCount).toBe(2);
  });

  it('checks out Buy Now without touching the saved cart', async () => {
    const db = createFakeDb({
      cart: { id: 'cart-1', items: [{ variantId: 'v1', quantity: 2 }] },
      variantStock: { v1: 5, v2: 3 },
      orderCount: 0,
    });

    const result = await placeOrder(
      'user-1',
      { addressId: 'addr-1', buyNow: { variantId: 'v2', quantity: 1 } },
      db,
    );

    expect(result.ok).toBe(true);
    expect(db.state().orderCount).toBe(1);
    expect(db.state().variantStock.v2).toBe(2);
    expect(db.state().variantStock.v1).toBe(5);
    expect(db.state().cart?.items).toEqual([{ variantId: 'v1', quantity: 2 }]);
  });

  it('places a guest COD order with inline shipping and clears the guest cart', async () => {
    const db = createFakeDb({
      cart: { id: 'cart-1', items: [{ variantId: 'v1', quantity: 1 }] },
      variantStock: { v1: 5 },
      orderCount: 0,
    });

    const result = await placeOrder(
      null,
      {
        guestToken: 'guest-token-1234567890',
        shipping: {
          recipient: 'Guest Buyer',
          phone: '01712345678',
          line1: 'House 5, Road 6',
          line2: null,
          city: 'Dhaka',
          area: 'Dhanmondi',
          zone: 'INSIDE_DHAKA',
        },
        paymentMethod: 'COD',
        idempotencyKey: 'guest-key-12345678',
      },
      db,
    );

    expect(result.ok).toBe(true);
    expect(db.state().orderCount).toBe(1);
    expect(db.state().variantStock.v1).toBe(4);
    expect(db.state().cart?.items).toEqual([]);
  });

  it('rejects Buy Now when the requested quantity exceeds stock', async () => {
    const db = createFakeDb({
      cart: { id: 'cart-1', items: [{ variantId: 'v1', quantity: 1 }] },
      variantStock: { v1: 5 },
      orderCount: 0,
    });

    const result = await placeOrder(
      'user-1',
      { addressId: 'addr-1', buyNow: { variantId: 'v1', quantity: 6 } },
      db,
    );

    expect(result).toEqual({ ok: false, reason: 'cart-has-issues' });
    expect(db.state().orderCount).toBe(0);
    expect(db.state().variantStock.v1).toBe(5);
  });
});
