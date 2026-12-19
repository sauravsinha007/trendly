import type { PhotoStore } from './photo-store.js';

interface PhotoRow {
  url: string | null;
  storageKey: string | null;
  widths: number[];
}
/** The largest size as url, and every size smallest first. Samples have one size of unknown width. */
export interface PhotoAddress {
  url: string;
  sizes: { url: string; width: number }[];
}

/** Null when an uploaded photo cannot be shown because R2 is not set up in this environment. */
export function photoAddress(row: PhotoRow, store: Pick<PhotoStore, 'address'>): PhotoAddress | null {
  if (row.storageKey === null) return row.url === null ? null : { url: row.url, sizes: [] };
  const sizes = row.widths
    .toSorted((a, b) => a - b)
    .flatMap((width) => {
      const url = store.address(row.storageKey!, width);
      return url ? [{ url, width }] : [];
    });
  const largest = sizes.at(-1);
  return largest ? { url: largest.url, sizes } : null;
}

export const categoryImageSelect = { imageUrl: true, imageKey: true, imageWidths: true } as const;
interface CategoryImageRow {
  imageUrl: string | null;
  imageKey: string | null;
  imageWidths: number[];
}
export const categoryImage = (row: CategoryImageRow, store: Pick<PhotoStore, 'address'>) =>
  photoAddress({ url: row.imageUrl, storageKey: row.imageKey, widths: row.imageWidths }, store);
