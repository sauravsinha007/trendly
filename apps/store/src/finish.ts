import type { Finish, Product } from '@trendly/shared';

export const finishNames: Record<Finish, string> = {
  GOLD: 'Gold tone',
  ROSE_GOLD: 'Rose gold tone',
  SILVER: 'Silver tone',
};

/** "Gold tone, green stones": the finish, then the stone if there is one. */
export function finishLine(product: Pick<Product, 'finish' | 'stone'>): string {
  const stone = product.stone?.trim().toLowerCase();
  if (!stone) return finishNames[product.finish];
  // A stone colour alone ("Green") reads better as "green stones"; "blue eye" already names the thing.
  const named = /\b(stones?|eye|enamel|pearls?|crystals?|beads?)\b/.test(stone) ? stone : `${stone} stones`;
  return `${finishNames[product.finish]}, ${named}`;
}
