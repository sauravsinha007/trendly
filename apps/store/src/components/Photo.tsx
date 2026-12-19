import type { Product } from '@trendly/shared';
import { createElement } from 'react';
import { Image, Platform, StyleSheet } from 'react-native';

/** The smaller copies of an uploaded photo, for srcSet. Undefined for samples, which have one size. */
export const srcSetOf = (image: Pick<Product['images'][number], 'sizes'>) =>
  image.sizes.length > 1 ? image.sizes.map((size) => `${size.url} ${size.width}w`).join(', ') : undefined;

interface PhotoProps {
  url: string;
  alt: string;
  /** Load at once (photos at the top of the page) instead of when scrolled near. */
  eager?: boolean;
  /** Web only: other widths of the same photo, such as "/a-900.jpg 900w, /a.jpg 1400w", and the shown width. */
  srcSet?: string;
  sizes?: string;
}

/**
 * Fills its parent. On the web it is a plain <img> written into the HTML, so it
 * starts loading before JavaScript and lower photos load only when needed.
 */
export function Photo({ url, alt, eager = false, srcSet, sizes }: PhotoProps) {
  if (Platform.OS === 'web') {
    return createElement('img', {
      src: url,
      srcSet,
      sizes,
      alt,
      loading: eager ? 'eager' : 'lazy',
      fetchPriority: eager ? 'high' : 'auto',
      decoding: 'async',
      style: { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block' },
    });
  }
  return <Image source={{ uri: url }} alt={alt} style={StyleSheet.absoluteFill} resizeMode="cover" />;
}
