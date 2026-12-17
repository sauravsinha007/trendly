import { brand } from '@trendly/brand';
import { space } from '@trendly/theme';
import { createElement } from 'react';
import { Platform, Text } from 'react-native';

/**
 * React Native styles have no media queries, and reading the window width
 * makes the built HTML show the wrong layout until JavaScript loads. On the
 * web, layout that changes between phone and desktop is CSS keyed on data
 * attributes instead, so the first paint is already right.
 */
const css = `
[data-show="wide"]{display:none!important}
@media (min-width:900px){[data-show="wide"]{display:flex!important}[data-show="narrow"]{display:none!important}}
[data-split]{flex-direction:column!important}
@media (max-width:899px){[data-split]>*{flex:none!important}}
@media (min-width:900px){[data-split]{flex-direction:row!important}}
[data-grid="products"]{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:${space.lg}px ${space.md}px}
@media (min-width:900px){[data-grid="products"]{grid-template-columns:repeat(4,minmax(0,1fr))}}
[data-grid="worn"]{display:grid!important;grid-auto-flow:column;grid-auto-columns:46%;gap:${space.md}px;overflow-x:auto}
@media (min-width:900px){[data-grid="worn"]{grid-auto-flow:row;grid-template-columns:repeat(5,minmax(0,1fr));overflow:visible}}
[data-grid="notes"]{display:grid!important;grid-template-columns:1fr;gap:${space.lg}px}
@media (min-width:600px){[data-grid="notes"]{grid-template-columns:repeat(2,minmax(0,1fr))}}
[data-type="display"]{font-size:clamp(40px,6vw,64px)!important;line-height:1.12!important}
[data-type="title"]{font-size:clamp(30px,3.4vw,42px)!important;line-height:1.2!important}
`;

/** Web-only data attributes used by the CSS above. Native ignores them. */
export const web = (attributes: Record<string, string>) =>
  Platform.OS === 'web' ? ({ dataSet: attributes } as object) : {};

/** Put once in the root layout: the responsive CSS and the brand's web fonts. */
export function WebStyles() {
  if (Platform.OS !== 'web') return null;
  const fontsUrl = brand.fonts.webStylesheet;
  return (
    <>
      {/*
        The font stylesheet loads without holding up the first paint: it starts as media="print"
        and switches to all screens once loaded. Text shows in the device font until then.
      */}
      {fontsUrl && createElement('link', { id: 'brand-fonts', rel: 'stylesheet', href: fontsUrl, media: 'print' })}
      {fontsUrl &&
        createElement('script', {
          dangerouslySetInnerHTML: {
            __html:
              "(function(l){if(!l)return;var on=function(){l.media='all'};if(l.sheet)on();else l.addEventListener('load',on)})(document.getElementById('brand-fonts'))",
          },
        })}
      {createElement('style', { dangerouslySetInnerHTML: { __html: css } })}
    </>
  );
}

const paths = {
  search: ['M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z', 'M21 21l-5-5'],
  account: ['M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M4 21c0-4 3.6-6 8-6s8 2 8 6'],
  bag: ['M5.5 8h13l-1 13h-11z', 'M9 8a3 3 0 0 1 6 0'],
  heart: ['M12 20s-7.5-4.4-7.5-10A4.2 4.2 0 0 1 12 7.6 4.2 4.2 0 0 1 19.5 10c0 5.6-7.5 10-7.5 10z'],
  arrow: ['M7 17L17 7', 'M8 7h9v9'],
} as const;

export type IconName = keyof typeof paths;

/** Line icon. Decorative: the button around it carries the label. */
export function Icon({ name, color, size = 22, filled = false }: { name: IconName; color: string; size?: number; filled?: boolean }) {
  if (Platform.OS !== 'web') {
    return <Text style={{ color, fontSize: size * 0.7 }}>{{ search: '⌕', account: '◯', bag: '▢', heart: filled ? '♥' : '♡', arrow: '↗' }[name]}</Text>;
  }
  return createElement(
    'svg',
    {
      width: size,
      height: size,
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: color,
      strokeWidth: 1.7,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      'aria-hidden': true,
      focusable: false,
    },
    paths[name].map((d, index) =>
      createElement('path', { key: index, d, fill: filled && name === 'heart' ? color : 'none' }),
    ),
  );
}
