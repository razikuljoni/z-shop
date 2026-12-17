import type { Metadata } from 'next';
import { requirePermission } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { allowedImageHosts } from '@/lib/media';
import { ImagePreview } from '@/components/admin/ImagePreview';
import { ConfirmSubmitButton } from '@/components/store/ConfirmSubmitButton';
import { createMediaAssetAction, deleteMediaAssetAction } from './actions';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Admin media',
  robots: { index: false, follow: false },
};

const ERROR_MESSAGES: Record<string, string> = {
  'invalid-url': 'Enter an HTTPS image URL hosted on an allowed image host.',
  'duplicate-url': 'That image URL is already in the media library.',
  'not-found': 'Image not found.',
};

export default async function AdminMediaPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  await requirePermission('media:manage', { page: true });
  const { error, notice } = await searchParams;
  const assets = await prisma.mediaAsset.findMany({ orderBy: { createdAt: 'desc' }, take: 200 });
  const hosts = allowedImageHosts();

  return (
    <div className="space-y-6">
      <h2 className="text-lg font-bold text-ink">Media library</h2>
      <p className="text-sm text-body">
        Add images hosted on an allowed host. URLs are validated server-side before they can be used in the storefront.
      </p>
      {error && <p role="alert" className="rounded-lg bg-danger-soft px-4 py-3 text-sm font-medium text-danger">{ERROR_MESSAGES[error] ?? 'Could not update the media library.'}</p>}
      {notice && <p role="status" className="rounded-lg bg-success-soft px-4 py-3 text-sm font-medium text-success">Media library updated.</p>}

      <form action={createMediaAssetAction} className="rounded-xl border border-line bg-card p-5 shadow-soft">
        <h3 className="text-base font-bold text-ink">Add image URL</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm">
            <span className="font-medium text-ink">Image URL</span>
            <input name="url" type="url" required maxLength={2000} placeholder="https://…" className="rounded-lg border border-line bg-card px-3 py-2 text-sm text-ink" />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="font-medium text-ink">Alt text</span>
            <input name="alt" required maxLength={200} className="rounded-lg border border-line bg-card px-3 py-2 text-sm text-ink" />
          </label>
        </div>
        <p className="mt-2 text-xs text-muted">Allowed hosts: {hosts.join(', ')}</p>
        <button type="submit" className="mt-3 inline-flex h-9 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover">
          Add to library
        </button>
      </form>

      {assets.length === 0 ? (
        <p className="rounded-xl border border-line bg-card p-6 text-sm text-body">No media assets yet.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {assets.map((asset) => (
            <article key={asset.id} className="rounded-xl border border-line bg-card p-4 shadow-soft">
              <ImagePreview src={asset.url} alt={asset.alt || 'Media asset'} className="h-36 w-full rounded-lg border border-line object-cover" />
              <p className="mt-3 text-sm font-semibold text-ink">{asset.alt || 'No alt text'}</p>
              <p className="mt-1 break-all font-mono text-xs text-muted">{asset.url}</p>
              <p className="mt-1 text-xs text-muted">Added by {asset.createdBy ?? 'admin'}</p>
              <form action={deleteMediaAssetAction} className="mt-3">
                <input type="hidden" name="assetId" value={asset.id} />
                <ConfirmSubmitButton
                  confirmMessage="Remove this image from the media library?"
                  className="inline-flex h-8 items-center rounded-lg border border-danger/40 px-3 text-xs font-semibold text-danger hover:border-danger"
                >
                  Delete
                </ConfirmSubmitButton>
              </form>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
