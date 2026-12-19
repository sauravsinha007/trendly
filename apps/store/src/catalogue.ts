import type { Category, CategoryTile, Product } from '@trendly/shared';
import type { Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { api } from '@/api';

let categoriesCache: Promise<CategoryTile[]> | null = null;

/** Categories for menus. Loaded once per visit; an empty list until they arrive or if the API fails. */
export function useCategories(initial: CategoryTile[] = []): CategoryTile[] {
  const [categories, setCategories] = useState(initial);
  useEffect(() => {
    if (initial.length > 0) return;
    categoriesCache ??= api.listCategories().catch(() => {
      categoriesCache = null;
      return [];
    });
    let live = true;
    void categoriesCache.then((list) => live && setCategories(list));
    return () => {
      live = false;
    };
  }, [initial.length]);
  return categories;
}

export const productHref = (product: Pick<Product, 'slug'>) =>
  ({ pathname: '/products/[slug]', params: { slug: product.slug } }) as const;

export const categoryHref = (category: Pick<Category, 'slug'>) =>
  ({ pathname: '/', params: { category: category.slug } }) as const;

/** A link to a page that is planned but not built yet. It shows the not-found page until the route exists. */
export const notBuiltYet = (path: string) => path as unknown as Href;
