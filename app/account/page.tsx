import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Heart, MapPin, Package, Star } from 'lucide-react';
import { requireAccountUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { formatPrice } from '@/lib/money';
import { ORDER_STATUS_LABEL } from '@/lib/order-lifecycle';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';

export const metadata: Metadata = {
  title: 'Account overview',
  robots: { index: false, follow: false },
};

const ZONE_LABEL = { INSIDE_DHAKA: 'Inside Dhaka', OUTSIDE_DHAKA: 'Outside Dhaka' } as const;

export default async function AccountOverviewPage() {
  const user = await requireAccountUser();
  const [orders, wishlistCount, defaultAddress, reviewCount] = await Promise.all([
    prisma.order.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      take: 5,
      include: { items: { select: { quantity: true } } },
    }),
    prisma.wishlistItem.count({ where: { userId: user.id } }),
    prisma.address.findFirst({
      where: { userId: user.id },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
    }),
    prisma.review.count({ where: { userId: user.id } }),
  ]);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link href="/account/orders" className="rounded-2xl border border-line bg-card p-4 shadow-soft transition-colors hover:border-primary">
          <Package size={20} className="text-primary" aria-hidden="true" />
          <p className="mt-2 text-2xl font-bold text-ink">{orders.length}</p>
          <p className="text-sm text-muted">Recent orders</p>
        </Link>
        <Link href="/account/wishlist" className="rounded-2xl border border-line bg-card p-4 shadow-soft transition-colors hover:border-primary">
          <Heart size={20} className="text-primary" aria-hidden="true" />
          <p className="mt-2 text-2xl font-bold text-ink">{wishlistCount}</p>
          <p className="text-sm text-muted">Wishlist items</p>
        </Link>
        <Link href="/account/reviews" className="rounded-2xl border border-line bg-card p-4 shadow-soft transition-colors hover:border-primary">
          <Star size={20} className="text-primary" aria-hidden="true" />
          <p className="mt-2 text-2xl font-bold text-ink">{reviewCount}</p>
          <p className="text-sm text-muted">Reviews written</p>
        </Link>
        <Link href="/account/settings" className="rounded-2xl border border-line bg-card p-4 shadow-soft transition-colors hover:border-primary">
          <p className="text-sm font-semibold text-primary">Profile &amp; settings</p>
          <p className="mt-1 truncate text-sm font-medium text-ink">{user.name ?? 'Set your name'}</p>
          <p className="truncate text-xs text-muted">{user.phone ?? 'Add a phone number'}</p>
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section className="rounded-2xl border border-line bg-card p-5 shadow-soft">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-ink">Recent orders</h2>
            <Link href="/account/orders" className="text-sm font-semibold text-primary hover:underline">
              View all
            </Link>
          </div>
          {orders.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-line-strong p-6 text-center text-sm text-muted">
              <p>No orders yet.</p>
              <Link href="/search" className={buttonVariants({ variant: 'primary', size: 'md', className: 'mt-3' })}>
                Start shopping
              </Link>
            </div>
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {orders.map((order) => (
                <li key={order.id}>
                  <Link
                    href={`/account/orders/${order.orderNumber}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg px-1 py-3 hover:bg-surface-muted"
                  >
                    <span>
                      <span className="block font-mono text-sm font-semibold text-ink">{order.orderNumber}</span>
                      <span className="text-xs text-muted">
                        {order.createdAt.toLocaleDateString('en-BD', { dateStyle: 'medium' })} ·{' '}
                        {order.items.reduce((sum, item) => sum + item.quantity, 0)} item(s) ·{' '}
                        {formatPrice(order.total)}
                      </span>
                    </span>
                    <span className="flex items-center gap-2">
                      <Badge>{ORDER_STATUS_LABEL[order.status]}</Badge>
                      <ArrowRight size={16} className="text-muted" aria-hidden="true" />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="space-y-6">
          <section className="rounded-2xl border border-line bg-card p-5 shadow-soft">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
                <MapPin size={18} className="text-primary" aria-hidden="true" /> Default address
              </h2>
              <Link href="/account/addresses" className="text-sm font-semibold text-primary hover:underline">
                Manage
              </Link>
            </div>
            {defaultAddress ? (
              <address className="mt-3 text-sm not-italic text-body">
                <p className="font-medium text-ink">{defaultAddress.recipient}</p>
                <p>{defaultAddress.phone}</p>
                <p>
                  {defaultAddress.line1}
                  {defaultAddress.line2 ? `, ${defaultAddress.line2}` : ''}
                </p>
                <p>
                  {defaultAddress.area ? `${defaultAddress.area}, ` : ''}
                  {defaultAddress.city}
                </p>
                <p className="mt-1 text-xs text-muted">{ZONE_LABEL[defaultAddress.zone]}</p>
              </address>
            ) : (
              <p className="mt-3 text-sm text-muted">
                No saved address yet.{' '}
                <Link href="/account/addresses" className="font-semibold text-primary hover:underline">
                  Add one
                </Link>
                .
              </p>
            )}
          </section>
          <section className="rounded-2xl border border-line bg-card p-5 shadow-soft">
            <h2 className="text-base font-semibold text-ink">Quick links</h2>
            <ul className="mt-3 space-y-2 text-sm font-medium">
              <li><Link href="/track" className="text-primary hover:underline">Track an order</Link></li>
              <li><Link href="/account/settings" className="text-primary hover:underline">Account settings &amp; notifications</Link></li>
              <li><Link href="/account/reviews" className="text-primary hover:underline">My reviews</Link></li>
              <li><Link href="/help" className="text-primary hover:underline">Help &amp; support</Link></li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
