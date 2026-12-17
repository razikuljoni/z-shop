import { formatBdt } from '@/lib/money';

export interface ProductFormValues {
  title: string;
  brand: string;
  description: string;
  categoryId: string;
  basePrice: number;
  compareAtPrice: number | null;
  status: 'ACTIVE' | 'DRAFT';
  images: string[];
  features: string[];
}

const taka = (paisa: number | null) => (paisa === null ? '' : (paisa / 100).toFixed(2));
const inputClass = 'rounded-lg border border-line bg-card px-3 py-2 text-sm text-ink';

/** Shared create/edit product form. Prices are entered in taka and converted to paisa server-side. */
export function ProductForm({
  categories,
  values,
  action,
  submitLabel,
  productId,
  children,
}: {
  categories: { id: string; name: string }[];
  values: ProductFormValues;
  action: (formData: FormData) => void | Promise<void>;
  submitLabel: string;
  productId?: string;
  children?: React.ReactNode;
}) {
  return (
    <form action={action} className="grid gap-3 text-sm">
      {productId && <input type="hidden" name="productId" value={productId} />}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1">
          <span className="font-medium">Title</span>
          <input name="title" required minLength={3} maxLength={200} defaultValue={values.title} className={inputClass} />
        </label>
        <label className="grid gap-1">
          <span className="font-medium">Brand (optional)</span>
          <input name="brand" maxLength={120} defaultValue={values.brand} className={inputClass} />
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="grid gap-1">
          <span className="font-medium">Category</span>
          <select name="categoryId" required defaultValue={values.categoryId} className={inputClass}>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </label>
        <label className="grid gap-1">
          <span className="font-medium">Base price (৳)</span>
          <input name="basePrice" required inputMode="decimal" placeholder="1299.00" defaultValue={taka(values.basePrice)} className={inputClass} />
        </label>
        <label className="grid gap-1">
          <span className="font-medium">Compare-at price (৳, optional)</span>
          <input name="compareAtPrice" inputMode="decimal" placeholder={values.compareAtPrice ? formatBdt(values.compareAtPrice) : 'Leave blank'} defaultValue={taka(values.compareAtPrice)} className={inputClass} />
        </label>
      </div>
      <label className="grid gap-1">
        <span className="font-medium">Description</span>
        <textarea name="description" required rows={4} defaultValue={values.description} className={inputClass} />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1">
          <span className="font-medium">Images (one URL per line or comma-separated)</span>
          <textarea name="images" rows={2} defaultValue={values.images.join('\n')} className={inputClass} />
        </label>
        <label className="grid gap-1">
          <span className="font-medium">Features (one per line)</span>
          <textarea name="features" rows={2} defaultValue={values.features.join('\n')} className={inputClass} />
        </label>
      </div>
      <label className="grid gap-1 max-w-xs">
        <span className="font-medium">Status</span>
        <select name="status" defaultValue={values.status} className={inputClass}>
          <option value="DRAFT">Draft — hidden from storefront</option>
          <option value="ACTIVE">Active — visible in storefront</option>
        </select>
      </label>
      {children}
      <button type="submit" className="inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover justify-self-start">
        {submitLabel}
      </button>
    </form>
  );
}

export function VariantFields({ name, sku, priceDelta, stock }: { name?: string; sku?: string; priceDelta?: number; stock?: number }) {
  return (
    <div className="grid gap-3 sm:grid-cols-4">
      <label className="grid gap-1">
        <span className="font-medium">Variant name</span>
        <input name="name" required maxLength={120} defaultValue={name ?? ''} placeholder="e.g. Midnight Black" className={inputClass} />
      </label>
      <label className="grid gap-1">
        <span className="font-medium">SKU</span>
        <input name="sku" required maxLength={64} defaultValue={sku ?? ''} className={inputClass} />
      </label>
      <label className="grid gap-1">
        <span className="font-medium">Price delta (৳)</span>
        <input name="priceDelta" inputMode="decimal" placeholder="0.00" defaultValue={taka(priceDelta ?? 0)} className={inputClass} />
      </label>
      <label className="grid gap-1">
        <span className="font-medium">Stock</span>
        <input name="stock" required inputMode="numeric" defaultValue={stock ?? 0} className={inputClass} />
      </label>
    </div>
  );
}
