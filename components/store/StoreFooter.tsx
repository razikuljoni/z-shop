import Link from 'next/link';

const CATEGORY_LINKS = [
  { label: 'Audio & Headphones', slug: 'audio-and-headphones' },
  { label: 'Computers & Tech', slug: 'computers-and-tech' },
  { label: 'Electronics', slug: 'electronics' },
  { label: 'Gaming & VR', slug: 'gaming-and-vr' },
  { label: 'Home & Kitchen', slug: 'home-and-kitchen' },
];

export function StoreFooter() {
  return (
    <footer className="w-full bg-[#232f3e] text-white border-t border-slate-700 mt-12 select-none">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-8 py-10 grid grid-cols-2 md:grid-cols-4 gap-8 text-xs">
        <div className="space-y-2.5">
          <h4 className="font-bold text-sm text-white">Shop</h4>
          <ul className="space-y-1.5 text-gray-300">
            <li>
              <Link href="/search" className="hover:underline">
                All products
              </Link>
            </li>
            {CATEGORY_LINKS.map((category) => (
              <li key={category.slug}>
                <Link href={`/category/${category.slug}`} className="hover:underline">
                  {category.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-2.5">
          <h4 className="font-bold text-sm text-white">Orders</h4>
          <ul className="space-y-1.5 text-gray-300">
            <li>Cash on delivery at launch</li>
            <li>Delivery inside and outside Dhaka</li>
            <li>Returns accepted after delivery</li>
            <li>Order lookup by order ID and phone</li>
          </ul>
        </div>

        <div className="space-y-2.5">
          <h4 className="font-bold text-sm text-white">About</h4>
          <ul className="space-y-1.5 text-gray-300">
            <li>One seller, one catalog</li>
            <li>Prices in BDT (৳)</li>
            <li>Reviews from verified purchases only</li>
          </ul>
        </div>

        <div className="space-y-2.5">
          <h4 className="font-bold text-sm text-white">Help</h4>
          <ul className="space-y-1.5 text-gray-300">
            <li>Use the search bar to find products</li>
            <li>Ask Z-Genie for product guidance</li>
            <li>Account and checkout arrive in later phases</li>
          </ul>
        </div>
      </div>

      <div className="border-t border-slate-700 py-6 bg-[#131921]">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-gray-300">
          <Link href="/" className="flex items-center gap-1.5 font-black text-xl" aria-label="Z Shop home">
            <span className="text-white">Z</span>
            <span className="text-amber-400">SHOP</span>
          </Link>
          <div className="flex items-center gap-3">
            <span>Bangladesh</span>
            <span aria-hidden="true">·</span>
            <span>BDT ৳</span>
          </div>
        </div>
      </div>

      <div className="bg-[#0f141b] py-4 text-center text-[11px] text-gray-400 border-t border-slate-800">
        © {new Date().getFullYear()} Z Shop. Demo data is labelled as such; no invented reviews or sales figures.
      </div>
    </footer>
  );
}
