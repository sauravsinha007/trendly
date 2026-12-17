/**
 * Makes the logo files the apps use from one square source image:
 *
 *   pnpm --filter @trendly/brand logo
 *
 * Source: assets/logo-original.png, a one-colour logo (symbol above the name)
 * on a plain background, like the Trendly logo. Writes to assets/:
 *   logo.png             symbol above name, transparent background (footers)
 *   logo-horizontal.png  symbol beside name, transparent background (headers)
 *   icon.png             symbol only on the background colour, 1024 px square (app icon, browser tab)
 * and records their sizes in src/logo-files.ts, which the apps read.
 *
 * The background colour is read from the top-left pixel and the logo colour
 * from the image, so nothing here is specific to one brand. A logo that does
 * not fit this shape can have its three files made by hand instead.
 */
const fs = require('node:fs');
const path = require('node:path');
const { PNG } = require('pngjs');

const assets = path.join(__dirname, '..', 'assets');
const src = PNG.sync.read(fs.readFileSync(path.join(assets, 'logo-original.png')));
const { width: W, height: H, data } = src;
const rgb = (i) => [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]];
const BG = rgb(0);
const dist = (c) => Math.hypot(c[0] - BG[0], c[1] - BG[1], c[2] - BG[2]);

// The logo colour: the median of the pixels furthest from the background.
let far = 0;
for (let i = 0; i < W * H; i++) far = Math.max(far, dist(rgb(i)));
const strong = [];
for (let i = 0; i < W * H; i++) if (dist(rgb(i)) > far * 0.8) strong.push(rgb(i));
if (strong.length === 0) throw new Error('The source image has no logo on it');
const FG = [0, 1, 2].map((k) => strong.map((c) => c[k]).sort((a, b) => a - b)[strong.length >> 1]);
const full = dist(FG);

// How much of each pixel the logo covers, 0 to 1, keeping smooth edges.
const alpha = new Float32Array(W * H);
for (let i = 0; i < W * H; i++) alpha[i] = Math.min(1, dist(rgb(i)) / full);

function bbox(y0, y1) {
  let x0 = W, x1 = -1, top = H, bottom = -1;
  for (let y = y0; y <= y1; y++) for (let x = 0; x < W; x++) if (alpha[y * W + x] > 0.05) {
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
  }
  if (x1 < 0) throw new Error('Could not find the logo in the source image');
  return { x: x0, y: top, w: x1 - x0 + 1, h: bottom - top + 1 };
}

// Rows with logo on them, grouped into bands: the symbol, then the name.
const bands = [];
let start = null;
for (let y = 0; y <= H; y++) {
  let used = false;
  if (y < H) for (let x = 0; x < W && !used; x++) used = alpha[y * W + x] > 0.05;
  if (used && start === null) start = y;
  if (!used && start !== null) { bands.push([start, y - 1]); start = null; }
}
if (bands.length < 2) throw new Error('Expected a symbol above the name, with a gap between them');
const all = bbox(0, H - 1);
const mark = bbox(bands[0][0], bands[bands.length - 2][1]);
const name = bbox(bands[bands.length - 1][0], bands[bands.length - 1][1]);

/** A region of the coverage map at a new size: bilinear, averaged when shrinking. */
function sample(r, w, h) {
  const res = new Float32Array(w * h);
  const sx = r.w / w, sy = r.h / h, n = Math.max(1, Math.ceil(Math.max(sx, sy)));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const fx = r.x + (x + (i + 0.5) / n) * sx - 0.5, fy = r.y + (y + (j + 0.5) / n) * sy - 0.5;
      const x0 = Math.max(0, Math.floor(fx)), y0 = Math.max(0, Math.floor(fy));
      const x1 = Math.min(W - 1, x0 + 1), y1 = Math.min(H - 1, y0 + 1), tx = fx - x0, ty = fy - y0;
      const a = alpha[y0 * W + x0] * (1 - tx) + alpha[y0 * W + x1] * tx;
      const b = alpha[y1 * W + x0] * (1 - tx) + alpha[y1 * W + x1] * tx;
      sum += a * (1 - ty) + b * ty;
    }
    res[y * w + x] = sum / (n * n);
  }
  return { a: res, w, h };
}

/** A canvas filled with the background colour, or transparent when solid is false. */
function canvas(w, h, solid) {
  const png = new PNG({ width: w, height: h });
  for (let i = 0; i < w * h; i++) {
    const c = solid ? BG : FG;
    png.data.set([c[0], c[1], c[2], solid ? 255 : 0], i * 4);
  }
  return { png, solid };
}

function draw({ png, solid }, { a, w, h }, ox, oy) {
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const t = a[y * w + x], i = ((oy + y) * png.width + ox + x) * 4;
    if (solid) for (let k = 0; k < 3; k++) png.data[i + k] = Math.round(BG[k] * (1 - t) + FG[k] * t);
    else png.data[i + 3] = Math.max(png.data[i + 3], Math.round(t * 255));
  }
}

const sizes = {};
function save(file, { png }) {
  fs.writeFileSync(path.join(assets, file), PNG.sync.write(png));
  sizes[file] = { width: png.width, height: png.height };
  console.log(`${file}  ${png.width} x ${png.height}`);
}

const hex = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
console.log(`Background ${hex(BG)}, logo colour ${hex(FG)}`);

const pad = 8;
{
  const c = canvas(all.w + pad * 2, all.h + pad * 2, false);
  draw(c, sample(all, all.w, all.h), pad, pad);
  save('logo.png', c);
}
{
  // The symbol is shrunk so the name reads at header size.
  const scale = Math.min(1, (name.h * 2.3) / mark.h);
  const mw = Math.round(mark.w * scale), mh = Math.round(mark.h * scale), gap = Math.round(name.h / 2);
  const h = Math.max(mh, name.h) + pad * 2;
  const c = canvas(mw + gap + name.w + pad * 2, h, false);
  draw(c, sample(mark, mw, mh), pad, Math.round((h - mh) / 2));
  draw(c, sample(name, name.w, name.h), pad + mw + gap, Math.round((h - name.h) / 2));
  save('logo-horizontal.png', c);
}
{
  const S = 1024, mh = Math.round(S * 0.62), mw = Math.round((mark.w * mh) / mark.h);
  const c = canvas(S, S, true);
  draw(c, sample(mark, mw, mh), Math.round((S - mw) / 2), Math.round((S - mh) / 2));
  save('icon.png', c);
}

const entry = (file) => `{ file: '${file}', width: ${sizes[file].width}, height: ${sizes[file].height} }`;
fs.writeFileSync(
  path.join(__dirname, '..', 'src', 'logo-files.ts'),
  `// Written by scripts/make-logo-files.cjs (pnpm --filter @trendly/brand logo). Do not edit by hand.
/** The logo files in packages/brand/assets and their sizes in pixels. */
export const logoFiles = {
  /** Symbol above the name, transparent background. */
  stacked: ${entry('logo.png')},
  /** Symbol beside the name, transparent background. */
  horizontal: ${entry('logo-horizontal.png')},
  /** Symbol on the background colour, square. */
  icon: ${entry('icon.png')},
} as const;
`,
);
console.log('src/logo-files.ts updated');
