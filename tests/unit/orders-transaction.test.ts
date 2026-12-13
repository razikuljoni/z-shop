import { describe, expect, it } from 'vitest';
import { placeOrder } from '@/lib/orders';
import type { PrismaClient } from '@/prisma/generated/client';

type FakeState = {
  cart: { id: string; items: { variantId: string; quantity: number }[] } | null;
  variantStock: Record<string, number>;
  orderCount: number;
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
          findUnique: async () => null,
          update: async () => ({ count: 1 }),
        },
        variant: {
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
          create: async () => {
            state.orderCount += 1;
            return {
              id: `order-${state.orderCount}`,
              orderNumber: `ZS-${state.orderCount}`,
              total: 2060,
              tranId: null,
              paymentMethod: 'COD',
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
});
