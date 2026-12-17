/* eslint-disable @next/next/no-img-element */
export function ImagePreview({ src, alt, className }: { src: string; alt: string; className?: string }) {
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      className={className ?? 'h-24 w-24 rounded-lg border border-line object-cover'}
    />
  );
}
