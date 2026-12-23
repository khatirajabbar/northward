// The pictures that are only on Hjalmar's road (the rest of it is the forest's
// own art, put under snow by src/knight/winter.js): young spruces weighed down
// with snow, two clumps of them, and the tree that came down on the fawn.
//
//   node tools/winter-art.mjs
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Img, rng } from './pixel.mjs';
import { spruce } from './trees.mjs';

const SNOW = [0xb9c9da, 0xd6e0ea, 0xe6edf4, 0xf6f9fc];                    // dark → light
const NIGHT = [0x141f2b, 0x1a2b38, 0x223845, 0x2c4853, 0x3a5b64];         // spruce, by moonlight
const BEHIND = [0x18283a, 0x20364a, 0x2a4557, 0x365567, 0x456878];        // and the ones at the back
const BARK = [0x17130f, 0x2a2320, 0x3d332e, 0x54483f, 0x6d5f53];

// one young spruce, with snow lying on its boughs: thick on the ends of them,
// where there's most to hold it, and a cap on its point
function laden(w, h, rnd, tones) {
  const tree = spruce(w, h, rnd, tones), img = new Img(w + 4, h + 6);
  img.blit(tree, 2, 6);
  img.outline(tones[0]);
  // its top: the crown spruces have, one thin shoot
  let tip = 0;
  while (tip < h && !img.alpha(Math.floor(w / 2) + 2, tip)) tip++;
  const cx = Math.floor(w / 2) + 2;
  img.vline(cx, Math.max(0, tip - 4), 5, tones[2]);
  img.put(cx, Math.max(0, tip - 4), SNOW[3]); img.put(cx, Math.max(0, tip - 3), SNOW[2]);
  // snow on every bough that sticks out past the one over it
  for (let x = 1; x < img.w - 1; x++) {
    for (let y = tip + 1; y < img.h - 2; y++) {
      if (!img.alpha(x, y) || img.alpha(x, y - 1)) continue;
      const wide = img.alpha(x - 1, y + 1) && img.alpha(x + 1, y + 1);
      img.put(x, y, SNOW[3]);
      if (wide) img.put(x, y + 1, SNOW[2]);
      if (wide && rnd.chance(0.5)) img.put(x, y + 2, SNOW[1]);
    }
  }
  // and clots of it caught further in
  for (let i = 0; i < h / 5; i++) {
    const y = rnd.int(tip + 8, img.h - 6), half = ((y - tip) / h) * w * 0.32, x = Math.round(cx + (rnd() * 2 - 1) * half), len = rnd.int(2, 4);
    if (!img.alpha(x, y) || !img.alpha(x + len, y)) continue;
    img.hline(x, y, len, SNOW[2]); img.hline(x + 1, y + 1, len - 1, SNOW[0]);
  }
  return img;
}

// a clump of them, close enough to hide in, their feet deep in a drift
function spruces(seed, trees, w = 76, h = 56) {
  const rnd = rng(seed), img = new Img(w, h);
  trees.forEach(([x, th, tw, front]) => {
    const t = laden(tw, th, rnd, front ? NIGHT : BEHIND);
    img.blit(t, Math.round(x - t.w / 2), h - 3 - t.h);
  });
  // the drift they stand in: heaped up between them, and away to nothing at either side
  for (let x = 0; x < w; x++) {
    const t = Math.min(1, Math.min(x, w - 1 - x) / 9);
    const top = Math.round(h - 1 - t * (5.2 + Math.sin(x * 0.31 + seed) * 1.5 + Math.sin(x * 0.12 + seed * 2) * 1.6));
    for (let y = top; y < h; y++) img.put(x, y, y === top ? SNOW[3] : SNOW[2]);
  }
  return img;
}

// ── the tree the snow brought down ──
//
// a young pine, snapped off its stump: the torn end on the left, still caught
// up on the stump; the bark; and its crown on the right, a few boughs with
// needles and snow on them. The middle of the trunk is on row 22 all along
export const TREE_ROW = 22;
function fallenTree() {
  const w = 196, h = 44, rnd = rng(207), img = new Img(w, h);
  const half = (x) => (x < 150 ? 7.4 - (x / 150) * 3 : 4.4 - ((x - 150) / 40) * 2.6);
  // a bough: a thin stem out from the trunk toward the crown, sprays of needles
  // hanging off either side of it, and snow lying on it in clots
  const bough = (g, x, len, tones) => {
    const y0 = TREE_ROW - half(x) + 1;
    const at = (i) => [Math.round(x + i * 0.9), Math.round(y0 - (i * 0.9 - (i * i) / (len * 3)))];
    for (let i = 3; i <= len; i++) {
      const [bx, by] = at(i), n = Math.round((1 - Math.abs(i / len - 0.45)) * 6 * (i % 2 ? 1 : 0.7));
      for (let k = 1; k <= n; k++) {
        g.put(bx - Math.round(k * 0.5) + 1, by + k, tones[k > n - 2 ? 3 : k % 2 ? 2 : 1]);       // under it, hanging
        if (k < n * 0.6 && i % 2) g.put(bx + Math.round(k * 0.6), by - k, tones[k > 1 ? 3 : 2]);    // and over it
      }
    }
    for (let i = 0; i <= len; i++) { const [bx, by] = at(i); g.put(bx, by, BARK[2]); }
    for (let i = 4; i <= len; i += rnd.int(4, 7)) {
      const n = rnd.int(2, 4);
      for (let k = 0; k < n; k++) { const [bx, by] = at(Math.min(len, i + k)); g.put(bx, by - 1, SNOW[3]); g.put(bx, by, SNOW[1]); }
    }
  };
  [[92, 17], [112, 25], [130, 28], [146, 26], [160, 22], [172, 17]].forEach(([x, len]) => bough(img, x, len, BEHIND));
  const wood = new Img(w, h);
  // the trunk: lit along the top, dark underneath, plates of bark along it
  for (let x = 6; x < 190; x++) {
    const r = half(x), top = Math.round(TREE_ROW - r), low = Math.round(TREE_ROW + r);
    for (let y = top; y <= low; y++) {
      const k = (y - top) / Math.max(1, low - top);
      wood.put(x, y, k < 0.25 ? BARK[4] : k < 0.6 ? BARK[3] : k < 0.85 ? BARK[2] : BARK[1]);
    }
  }
  for (let i = 0; i < 150; i++) {
    const x = rnd.int(9, 184), r = half(x), y = Math.round(TREE_ROW - r + 2 + rnd() * (2 * r - 3)), len = rnd.int(2, 6);
    wood.hline(x, y, len, rnd.chance(0.6) ? BARK[1] : BARK[4], 0.75);
  }
  // where it tore off the stump: pale splinters
  const torn = [0x7a6248, 0xa98c66, 0xcdb48c];
  [[0, -5, 9], [3, -3, 6], [-2, -1, 10], [2, 1, 7], [-1, 3, 9], [3, 5, 6]].forEach(([x, dy, len], i) => {
    wood.hline(x + 1, TREE_ROW + dy, len, torn[1 + (i % 2)]); wood.hline(x + 2, TREE_ROW + dy + 1, len - 1, torn[0]);
  });
  wood.outline(0x120f12);
  img.blit(wood, 0, 0);
  // boughs in front of it, a couple, and snapped stubs nearer the foot
  [[103, 14], [122, 18], [139, 19], [154, 16], [168, 12]].forEach(([x, len]) => bough(img, x, len, NIGHT));
  [[38, -4], [70, -5]].forEach(([x, dy]) => { const y = Math.round(TREE_ROW - half(x)); img.line(x, y, x + 4, y + dy, BARK[2]); img.line(x + 1, y, x + 5, y + dy, BARK[3]); img.put(x + 4, y + dy - 1, SNOW[3]); img.put(x + 5, y + dy - 1, SNOW[3]); });
  // the snow lying along it, thick and thin
  for (let x = 8; x < 186; x++) {
    const y = Math.round(TREE_ROW - half(x)), deep = Math.round(1.4 + Math.sin(x * 0.21) * 1 + Math.sin(x * 0.083 + 1) * 1.2);
    if (deep <= 0) continue;
    for (let k = 0; k <= deep; k++) img.put(x, y - deep + 1 + k, k === 0 ? SNOW[3] : k === deep ? SNOW[1] : SNOW[2]);
  }
  return img;
}

export function buildWinter() {
  return {
    // [middle, height, width, in front?]
    'snow-spruces-a': spruces(161, [[17, 41, 24, false], [38, 47, 28, false], [59, 37, 24, false], [12, 27, 20, true], [28, 37, 25, true], [48, 33, 23, true], [64, 24, 17, true]]),
    'snow-spruces-b': spruces(173, [[22, 37, 24, false], [44, 46, 27, false], [60, 40, 22, false], [14, 31, 21, true], [35, 32, 23, true], [54, 29, 22, true], [66, 21, 15, true]]),
    'snow-tree': fallenTree()
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public/assets/woods');
  Object.entries(buildWinter()).forEach(([name, img]) => img.save(path.join(out, `${name}.png`)));
  console.log(`wrote the winter pictures to ${out}`);
}
