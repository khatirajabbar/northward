// Draws the art for the forest and writes it to public/assets/woods/.
//
//   node tools/forest-art.mjs
//
// Same toolkit, palette and trees as the cabin (tools/cabin-art.mjs), so the
// clearing you leave and the forest you walk into are one place. Art pixels are
// shown at 2x in the game. The forest is a long scrolling road, so instead of
// one painting there are layers that tile (sky, three tree lines, the ground)
// and separate props the scene places along the way.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Img, mix, rng, sheet } from './pixel.mjs';
import { C } from './palette.mjs';
import { spruce, birch, scotsPine, oak, bush, leafClump, bareTree } from './trees.mjs';
import { horse, foal, cat, rabbit, bird, doe, doeFar, fawn, fox, badger, bullfinch, stag, moose, squirrel, tit, butterfly, frog, duck, duckling, turtle, fish, owlet, tawny, bee, BEE_FUR } from './animals.mjs';

const W = 640, H = 360;
const GROUND = 330;            // art y of the ground line (660 on screen)

// draw on a small canvas and come back with a 1px outline around it
function piece(w, h, draw, outline = C.ink) {
  const inner = new Img(w, h);
  draw(inner);
  const out = new Img(w + 2, h + 2);
  out.blit(inner, 1, 1);
  if (outline !== null) out.outline(outline);
  return out;
}

// ── the layers that tile ──

function sky() {
  const img = new Img(W, H);
  const stops = [[0, 0x6fa3bd], [70, 0x8fbccb], [150, 0xb2d3d2], [220, 0xd4e3cc], [280, 0xeee6bd], [340, 0xf7e7b6]];
  const at = (y) => {
    for (let i = 0; i + 1 < stops.length; i++) {
      const [y0, c0] = stops[i], [y1, c1] = stops[i + 1];
      if (y <= y1) return mix(c0, c1, (y - y0) / (y1 - y0));
    }
    return stops[stops.length - 1][1];
  };
  const band = 9;
  for (let y = 0; y < H; y++) {
    const here = at(Math.floor(y / band) * band + band / 2), next = at((Math.floor(y / band) + 1) * band + band / 2);
    for (let x = 0; x < W; x++) {
      let c = here;
      if (y % band === band - 1 && (x + y) % 2 === 0) c = next;
      if (y % band === band - 2 && x % 4 === 0 && y % 2 === 0) c = next;
      img.put(x, y, c);
    }
  }
  return img;
}

// the clouds in it: long and thin, each a piece of its own so it can drift
// (src/world/clouds.js). the lower ones are warmer, being nearer the horizon
function cloud(len, tone, top = 0) {
  const w = Math.ceil(len * 2 + 4), img = new Img(w, 14);
  const cx = w / 2, cy = 8;
  img.ellipse(cx, cy, len, 3, tone[0]);
  img.ellipse(cx - len * 0.25, cy - 2, len * 0.5, 2.6, tone[0]);
  img.ellipse(cx + len * 0.2, cy - 1.5, len * 0.4, 2.2, tone[0]);
  if (top) img.ellipse(cx - len * 0.1, cy - 4, len * 0.22, 2.4, tone[0]);
  img.ellipse(cx + len * 0.1, cy + 2, len * 0.8, 1.4, tone[1]);
  return img;
}

// stamp an image so it wraps around the left/right edge — keeps a layer tileable
function stampWrapped(layer, img, x, y) {
  layer.blit(img, x, y);
  if (x < 0) layer.blit(img, x + W, y);
  if (x + img.w > W) layer.blit(img, x - W, y);
}

// mist pooled at the foot of a tree line, thinning upward
function mist(layer, top, bottom, tone, strength) {
  for (let y = top; y < H; y++) {
    const k = Math.min(1, (y - top) / (bottom - top));
    for (let x = 0; x < W; x++) {
      const a = strength * k * ((x + y) % 2 ? 1 : 0.82);
      layer.px(x, y, tone, a);
    }
  }
}

function treeLine({ seed, tones, count, hMin, hMax, base, squat, hills, mistTone, mistTop, mistStrength }) {
  const rnd = rng(seed);
  const layer = new Img(W, H);
  if (hills) {
    for (let x = 0; x < W; x++) {
      const y = base - 34 + Math.round(9 * Math.sin((x / W) * Math.PI * 4) + 6 * Math.sin((x / W) * Math.PI * 10 + 1) + 3 * Math.sin((x / W) * Math.PI * 22));
      layer.vline(x, y, H - y, hills);
    }
  }
  // back-to-front so nearer trees overlap farther ones
  const trees = [];
  for (let i = 0; i < count; i++) {
    const h = rnd.int(hMin, hMax);
    trees.push({ x: Math.round((i / count) * W + rnd.int(-12, 12)), h, w: Math.round(h * squat * (0.9 + rnd() * 0.25)) });
  }
  trees.sort((a, b) => a.h - b.h);
  trees.forEach((t) => {
    const img = spruce(t.w, t.h, rnd, tones);
    stampWrapped(layer, img, t.x - Math.floor(t.w / 2), base - t.h + rnd.int(0, 3));
  });
  layer.rect(0, base, W, H - base, tones[0]);
  mist(layer, mistTop, base + 6, mistTone, mistStrength);
  return layer;
}

function layers() {
  return {
    far: treeLine({
      seed: 11, tones: [0x9dc0bf, 0xa6c7c4, 0xb0cfca, 0xbad6cf], count: 34, hMin: 16, hMax: 34, base: 318, squat: 0.5,
      hills: 0xb7d2cf, mistTone: 0xe8f0e2, mistTop: 286, mistStrength: 0.75
    }),
    mid: treeLine({
      seed: 23, tones: [0x5f9092, 0x6b9c9c, 0x7aaaa6, 0x8bb8b0], count: 20, hMin: 60, hMax: 120, base: 324, squat: 0.42,
      mistTone: 0xdfeadd, mistTop: 268, mistStrength: 0.7
    }),
    near: treeLine({
      seed: 37, tones: [0x2f5c5f, 0x3a6c6d, 0x487e7b, 0x5a918a], count: 11, hMin: 150, hMax: 270, base: 330, squat: 0.36,
      mistTone: 0xd3e3d6, mistTop: 262, mistStrength: 0.62
    })
  };
}

// the earth you walk on: a grass cap over dirt, stones and roots — tiles sideways
function ground() {
  const rnd = rng(5);
  const w = 128, h = 40;
  const img = new Img(w, h);
  img.rect(0, 0, w, h, C.dirt[1]);
  for (let i = 0; i < 150; i++) img.put(rnd.int(0, w - 1), rnd.int(8, h - 1), rnd.pick([C.dirt[0], C.dirt[2], C.dirt[2], C.dirt[3]]));
  for (let i = 0; i < 9; i++) {                         // buried stones
    const x = rnd.int(3, w - 12), y = rnd.int(13, h - 6), sw = rnd.int(4, 8);
    img.ellipse(x + sw / 2, y + 1.5, sw / 2, 1.8, C.stone[1]);
    img.ellipse(x + sw / 2, y + 1, sw / 2 - 0.5, 1.3, C.stone[2]);
    img.hline(x + 1, y, Math.max(1, sw - 3), C.stone[3]);
  }
  for (let i = 0; i < 4; i++) {                         // a thin root now and then
    let x = rnd.int(6, w - 20), y = rnd.int(10, 16);
    for (let k = 0; k < rnd.int(6, 12); k++) { img.put(x, y, C.dirt[0]); x += 1; if (rnd.chance(0.4)) y += 1; }
  }
  img.rect(0, 0, w, 6, C.grass[1]);
  img.hline(0, 0, w, C.grass[3]); img.hline(0, 1, w, C.grass[2]); img.hline(0, 5, w, C.grass[0]);
  for (let x = 0; x < w; x++) {
    if (rnd.chance(0.5)) img.put(x, 6, C.grass[1]);
    if (rnd.chance(0.22)) img.put(x, 7, C.grass[0]);
    if (rnd.chance(0.25)) img.put(x, 4, C.grass[0]);
    if (rnd.chance(0.14)) img.put(x, 0, C.grass[4]);
    if (rnd.chance(0.1)) img.put(x, 2, C.grass[3]);
    if (rnd.chance(0.45)) img.put(x, 8, C.dirt[0]);    // shadow under the turf
  }
  return img;
}

// blades standing up along the ground line
function fringe() {
  const rnd = rng(9);
  const w = 128, h = 6;
  const img = new Img(w, h);
  for (let x = 0; x < w; x++) {
    if (!rnd.chance(0.55)) continue;
    const bh = rnd.int(1, 5), tone = rnd.pick([C.grass[1], C.grass[2], C.grass[2], C.grass[3]]);
    for (let k = 0; k < bh; k++) img.put(x + (k > 2 && rnd.chance(0.5) ? 1 : 0), h - 1 - k, k === bh - 1 ? C.grass[3] : tone);
  }
  return img;
}

// ── small things growing along the road ──

function tuft(w, h, seed) {
  const rnd = rng(seed);
  const img = new Img(w, h);
  for (let x = 0; x < w; x++) {
    const centre = 1 - Math.abs(x - (w - 1) / 2) / (w / 2);
    const bh = Math.max(1, Math.round(h * (0.35 + centre * 0.65) * (0.7 + rnd() * 0.3)));
    const sway = rnd.int(-1, 1);
    for (let k = 0; k < bh; k++) {
      const tone = k > bh - 2 ? C.grass[3] : x % 3 === 0 ? C.grass[0] : rnd.chance(0.5) ? C.grass[1] : C.grass[2];
      img.put(x + (k > bh * 0.6 ? sway : 0), h - 1 - k, tone);
    }
  }
  return img;
}

function flower(petal, heart = 0xffd23f) {
  const img = new Img(5, 9);
  img.vline(2, 3, 6, C.grass[2]); img.put(1, 6, C.grass[3]); img.put(3, 5, C.grass[1]);
  img.put(2, 0, petal); img.put(1, 1, petal); img.put(3, 1, petal); img.put(2, 2, petal);
  img.put(0, 1, mix(petal, 0x000000, 0.12)); img.put(4, 1, petal);
  img.put(2, 1, heart);
  return img;
}

function fern() {
  const rnd = rng(31);
  const img = new Img(18, 11);
  [[-8, 4], [-6, 1], [-3, 0], [0, 0], [3, 0], [6, 2], [8, 5]].forEach(([dx, top], i) => {
    for (let t = 0; t <= 8; t++) {
      const k = t / 8, x = Math.round(9 + dx * k), y = Math.round(10 - (10 - top) * Math.sin((k * Math.PI) / 2));
      img.put(x, y, i % 2 ? C.grass[2] : C.grass[1]);
      if (t > 1) { img.put(x, y - 1, t % 2 ? C.grass[3] : C.grass[2]); if (t % 2 === 0) img.put(x + (dx < 0 ? -1 : 1), y, C.grass[2]); }
    }
  });
  for (let i = 0; i < 6; i++) img.put(rnd.int(6, 11), rnd.int(7, 10), C.grass[0]);
  return img;
}

function pebble() {
  return piece(11, 6, (g) => {
    g.ellipse(5.5, 3.5, 5.5, 2.8, C.stone[2]); g.ellipse(5, 2.6, 4, 1.6, C.stone[3]);
    g.hline(3, 1, 4, C.stone[4]); g.hline(2, 5, 8, C.stone[1]);
  }, C.stone[0]);
}

function stump() {
  return piece(15, 10, (g) => {
    g.rect(1, 3, 13, 7, C.timber[3]); g.vline(1, 3, 7, C.timber[2]); g.vline(13, 3, 7, C.timber[4]);
    for (let x = 3; x < 13; x += 3) g.vline(x, 4, 6, C.timber[2]);
    g.ellipse(7.5, 2.5, 7, 2.5, C.cut[2]); g.ellipse(7.5, 2.5, 4.4, 1.4, C.cut[3]); g.put(7, 2, C.cut[0]);
    g.put(0, 9, C.timber[3]); g.put(14, 9, C.timber[3]);
    g.put(3, 2, C.grass[2]); g.put(4, 1, C.grass[3]);
  });
}

// ── the first stretch: carrots and the pond ──

function carrot() {
  // only the leafy top and the shoulder of the root show — the rest is in the ground
  const rnd = rng(19);
  return piece(11, 14, (g) => {
    leafClump(g, 5.5, 5.5, 4.6, 4, [C.grass[0], C.grass[1], C.grass[3], C.grass[4]], rnd);
    [[5, 0], [2, 1], [8, 1], [0, 4], [10, 4]].forEach(([x, y]) => { g.put(x, y, C.grass[3]); g.put(x, y + 1, C.grass[2]); });
    g.vline(5, 3, 6, C.grass[1]); g.line(3, 4, 5, 8, C.grass[1]); g.line(8, 4, 6, 8, C.grass[1]);
    g.rect(3, 10, 5, 2, 0xe8772e); g.hline(4, 12, 3, 0xe8772e); g.put(5, 13, 0xc25f22);
    g.vline(3, 10, 2, 0xf29a55); g.vline(7, 10, 2, 0xc25f22); g.put(6, 12, 0xc25f22);
  }, 0x1f2a1c);
}

function mound(seed) {
  const rnd = rng(seed);
  const img = new Img(14, 5);
  img.ellipse(7, 4, 7, 3.2, C.dirt[0]); img.ellipse(7, 3.6, 5.6, 2.4, C.dirt[2]); img.ellipse(7.5, 2.6, 3.4, 1.2, C.dirt[3]);
  for (let i = 0; i < 4; i++) img.put(rnd.int(3, 10), rnd.int(2, 4), C.dirt[1]);
  return img;
}

// a small woodland pool beside the path
function pond() {
  const rnd = rng(15);
  const w = 124, h = 26;
  const img = new Img(w, h);
  img.ellipse(w / 2, 14, 60, 11.5, C.dirt[0]);                       // wet bank
  img.ellipse(w / 2, 14, 57, 10, 0x1d4658);
  img.ellipse(w / 2, 13, 54, 8.4, 0x2a6072);
  img.ellipse(w / 2 - 2, 12, 48, 6.4, 0x3c8090);
  img.ellipse(w / 2 - 6, 10.6, 36, 3.4, 0x58a2ad);
  for (let i = 0; i < 9; i++) {                                      // light on the water
    const x = rnd.int(22, w - 30), y = rnd.int(8, 16);
    img.hline(x, y, rnd.int(3, 8), i % 3 ? 0x8fcbd0 : 0xc9ecec);
  }
  [[8, 15], [20, 20], [w - 12, 15], [w - 26, 21], [44, 23], [78, 23]].forEach(([x, y], i) => {    // stones on the bank
    img.ellipse(x, y, 3.4, 2, C.stone[i % 2 ? 2 : 1]); img.hline(x - 2, y - 1, 3, C.stone[3]);
  });
  const reed = (x, top, head) => {
    img.vline(x, top, 14 - top, C.grass[1]); img.vline(x + 1, top + 2, 12 - top, C.grass[2]);
    if (head) { img.rect(x, top - 3, 2, 4, 0x6b4a30); img.put(x, top - 4, 0x8a6a44); }
  };
  reed(11, 1, true); reed(15, 4, false); reed(18, 0, true); reed(w - 18, 2, true); reed(w - 14, 5, false); reed(w - 22, 5, false);
  img.ellipse(84, 13, 4, 1.6, C.grass[2]); img.put(84, 13, C.grass[0]); img.put(87, 12, 0xf4f4ee);       // a lily pad
  return img;
}

// ── the fox cub and its log ──

function foxLog() {
  return piece(74, 26, (g) => {
    const t = C.timber, rnd = rng(41);
    g.rect(8, 6, 62, 18, t[3]);
    g.hline(8, 6, 62, t[4]); g.hline(8, 7, 62, mix(t[4], t[3], 0.5)); g.rect(8, 19, 62, 5, t[2]); g.hline(8, 23, 62, t[1]);
    for (let i = 0; i < 34; i++) { const x = rnd.int(16, 66), y = rnd.int(8, 21); g.hline(x, y, rnd.int(2, 7), rnd.chance(0.5) ? t[2] : t[4], 0.7); }
    [28, 47, 61].forEach((x) => { g.vline(x, 8, 14, t[1]); g.vline(x + 1, 9, 12, t[4], 0.5); });
    g.poly([[66, 8], [73, 2], [72, 6], [69, 11]], t[3]); g.put(73, 2, C.cut[2]);          // broken bough
    g.rect(69, 8, 2, 16, t[2]);
    // the open end
    g.ellipse(9, 15, 8.6, 10.6, t[4]); g.ellipse(9, 15, 7.4, 9.4, C.cut[1]);
    g.ellipse(9, 15, 5.6, 7.6, 0x17110d);
    g.put(4, 9, C.cut[3]); g.put(3, 12, C.cut[3]); g.put(14, 22, C.cut[0]);
    // moss and a few shelf mushrooms
    g.ellipse(34, 6, 10, 2, C.grass[1]); g.ellipse(32, 5, 6, 1.2, C.grass[3]); g.ellipse(55, 6, 6, 1.6, C.grass[1]); g.hline(52, 5, 4, C.grass[3]);
    [[40, 17], [44, 20]].forEach(([x, y]) => { g.hline(x, y, 4, 0xd9c7a3); g.hline(x, y + 1, 4, 0xa8926c); });
    for (let x = 12; x < 70; x += 5) if (rnd.chance(0.6)) g.put(x, 24, C.grass[1]);
  });
}

function foxCub(sitting) {
  const rust = [0x9c4d20, 0xc8692e, 0xe08a45], cream = 0xf3e7d2, sock = 0x3a2418;
  if (sitting) {
    return piece(20, 18, (g) => {
      g.ellipse(11, 12.5, 6, 5.6, rust[1]); g.ellipse(12.5, 11, 3.6, 3.4, rust[2]);          // haunches
      g.ellipse(8.6, 13.5, 2.6, 3.6, cream);                                                  // chest
      g.rect(7, 15, 2, 3, rust[0]); g.rect(10, 15, 2, 3, rust[0]); g.hline(7, 17, 2, sock); g.hline(10, 17, 2, sock);
      g.poly([[14, 16], [19, 12], [20, 15], [16, 18]], rust[1]); g.rect(18, 12, 2, 2, cream);   // tail round the feet
      g.ellipse(6.5, 6, 5, 4.4, rust[1]); g.ellipse(7.5, 5, 3, 2.4, rust[2]);                 // head
      g.poly([[2, 4], [4, 0], [6, 3]], rust[1]); g.poly([[8, 3], [11, 0], [11, 4]], rust[1]);
      g.put(4, 1, sock); g.put(10, 1, sock);
      g.ellipse(4.4, 8, 3, 1.8, cream); g.put(1, 8, 0x17110d);
      g.put(4, 6, 0x17110d); g.put(8, 6, 0x17110d);
    });
  }
  return piece(26, 17, (g) => {
    g.rect(8, 11, 2, 6, rust[0]); g.rect(17, 11, 2, 6, rust[0]);                              // far legs
    g.ellipse(13.5, 9, 7.4, 3.8, rust[1]); g.ellipse(14.5, 7.6, 5.4, 2, rust[2]);             // body
    g.ellipse(11, 11, 4, 1.6, cream);                                                         // belly
    g.rect(6, 11, 2, 5, rust[1]); g.rect(15, 11, 2, 5, rust[1]);
    [6, 8, 15, 17].forEach((x) => g.rect(x, 15, 2, 2, sock));
    g.poly([[19, 7], [25, 3], [26, 7], [21, 11]], rust[1]); g.rect(24, 3, 2, 3, cream); g.put(23, 5, rust[2]);   // tail
    g.ellipse(5.5, 6, 4.8, 4, rust[1]); g.ellipse(6.4, 5, 2.8, 2, rust[2]);                   // head
    g.poly([[1, 4], [3, 0], [5, 3]], rust[1]); g.poly([[7, 3], [9, 0], [10, 4]], rust[1]);
    g.put(3, 1, sock); g.put(9, 1, sock);
    g.ellipse(3.4, 8, 3, 1.7, cream); g.put(0, 8, 0x17110d);
    g.put(3, 6, 0x17110d); g.put(7, 6, 0x17110d);
  });
}

function foxEyes() {
  const img = new Img(5, 1);
  img.put(0, 0, 0xf2d9a0); img.put(4, 0, 0xf2d9a0);
  return img;
}

function bread() {
  return piece(11, 7, (g) => {
    g.ellipse(5.5, 4, 5.5, 3, 0xc79a5b); g.ellipse(5.5, 3, 4.6, 1.8, 0xdcb679); g.hline(1, 6, 9, 0xa87d42);
    g.put(3, 2, 0xa87d42); g.put(5, 2, 0xa87d42); g.put(7, 2, 0xa87d42); g.hline(4, 1, 3, 0xedd2a0);
  });
}

// what's in the bag, drawn as small icons
function icons() {
  return {
    'icon-bread': bread(),
    'icon-carrot': piece(11, 13, (g) => {
      g.poly([[3, 4], [9, 4], [6, 13]], 0xe8772e); g.line(8, 5, 6, 12, 0xc25f22); g.line(4, 5, 5, 9, 0xf29a55);
      g.line(5, 0, 5, 3, C.grass[2]); g.line(3, 1, 5, 4, C.grass[1]); g.line(8, 0, 6, 4, C.grass[3]);
      g.hline(5, 7, 2, 0xc25f22, 0.6);
    }),
    'icon-water': piece(9, 13, (g) => {
      g.rect(3, 0, 3, 2, 0x8a6a44); g.rect(3, 2, 3, 2, 0xb7c6cc);
      g.ellipse(4.5, 8.5, 4.5, 4.5, 0x4f93a4); g.ellipse(3.6, 7.4, 2, 2.4, 0x7fbcc8); g.put(3, 6, 0xdff3f2);
      g.hline(1, 12, 7, 0x2a6072);
    }),
    'icon-rope': piece(13, 11, (g) => {
      for (let y = 0; y < 11; y++) {
        for (let x = 0; x < 13; x++) {
          const d = Math.hypot((x - 6) / 6.4, (y - 5) / 5.4), hole = Math.hypot((x - 6) / 3, (y - 5) / 2.2);
          if (d > 1 || hole < 1) continue;
          g.put(x, y, (x + y) % 3 === 0 ? 0x8a6a3c : (x * 2 + y) % 5 === 0 ? 0xcfa868 : 0xb08850);
        }
      }
      g.line(10, 8, 12, 10, 0xb08850);
    })
  };
}

// ── the horse's stretch: the tall grass, the river, the torches ──

// grass taller than you are: dark blades at the back, lit ones in front, and
// a few gone to seed
function tallGrass(seed, h = 38) {
  const rnd = rng(seed);
  const w = 28, k = h / 38;
  const img = new Img(w, h);
  const blade = (x0, len, lean, tones, seedHead) => {
    let tx = x0, ty = h - 1;
    for (let k = 0; k < len; k++) {
      const t = k / len;
      tx = Math.round(x0 + lean * t * t); ty = h - 1 - k;                 // it bends more toward the tip
      img.put(tx, ty, t > 0.82 ? tones[2] : t > 0.3 ? tones[1] : tones[0]);
      if (t < 0.5) img.put(tx + 1, ty, t < 0.25 ? tones[0] : tones[1]);   // thicker at the root
    }
    if (seedHead) {
      const dir = lean < 0 ? -1 : 1;
      for (let k = 0; k < 5; k++) {
        img.put(tx + (k > 2 ? dir : 0), ty - k, k % 2 ? C.mustard[1] : C.mustard[2]);
        if (k > 0 && k < 4) img.put(tx + (k > 2 ? dir : 0) + (k % 2 ? 1 : -1), ty - k, C.mustard[0]);
      }
    }
  };
  const row = (count, lenRange, tones, seeds) => {
    for (let i = 0; i < count; i++) {
      const x = 3 + ((i + rnd() * 0.8) / count) * (w - 7);
      blade(Math.round(x), Math.round(rnd.int(...lenRange) * k), rnd.int(-5, 5), tones, rnd.chance(seeds));
    }
  };
  row(9, [24, 31], [0x254a33, C.grass[0], C.grass[1]], 0.16);
  row(8, [18, 27], [C.grass[0], C.grass[1], C.grass[2]], 0.08);
  row(7, [11, 20], [C.grass[1], C.grass[2], C.grass[4]], 0);
  for (let x = 2; x < w - 2; x++) if (rnd.chance(0.7)) img.put(x, h - 1 - rnd.int(0, 3), C.grass[rnd.int(2, 3)]);
  return img;
}

// bramble: a dark tangle with long canes arching out of it, every one of them
// armed with pale thorns — nothing you'd want to push through quickly
function bramble(seed, { w = 44, h = 30, canes = 5, low = false } = {}) {
  const rnd = rng(seed);
  const cane = [0x24131a, 0x3f2028, 0x6e3a3e, 0x9a5f5c], leaf = [0x1c3327, 0x2b4f38, 0x3f6d4e], thorn = [0x8a6a44, 0xe6d6b4, 0xfff6e0];
  return piece(w, h, (g) => {
    // the heart of the thicket: too dense to see into
    const massH = low ? h * 0.5 : h * 0.42;
    g.ellipse(w / 2, h - massH * 0.55, w / 2 - 4, massH * 0.62, cane[0]);
    g.ellipse(w * 0.3, h - massH * 0.4, w * 0.24, massH * 0.5, cane[0]); g.ellipse(w * 0.72, h - massH * 0.42, w * 0.24, massH * 0.52, cane[0]);
    for (let i = 0; i < (low ? 8 : 16); i++) {
      const x = rnd.int(5, w - 6), y = h - 2 - rnd.int(0, Math.round(massH * 0.8)), dir = rnd.chance(0.5) ? 1 : -1;
      if (g.alpha(x, y)) g.line(x, y, x + dir * rnd.int(2, 5), y - rnd.int(2, 5), cane[1]);
    }
    // the canes: up from the root, over in an arc, drooping at the end
    const berries = [], leaves = [];
    for (let i = 0; i < canes; i++) {
      const x0 = 6 + ((i + 0.2 + rnd() * 0.6) / canes) * (w - 12);
      const dir = x0 < w * 0.35 ? 1 : x0 > w * 0.65 ? -1 : i % 2 ? -1 : 1;
      const x2 = Math.max(2, Math.min(w - 3, x0 + dir * rnd.int(low ? 12 : 15, low ? 22 : 28)));
      const peak = low ? rnd.int(6, h - 2) : rnd.int(h - 13, h - 1);
      const endY = h - 1 - rnd.int(low ? 0 : 5, low ? 3 : 15);
      const cx = (x0 + x2) / 2, cy = h - 1 - peak * 1.6;
      const pts = [];
      for (let k = 0; k <= 48; k++) {
        const t = k / 48, u = 1 - t;
        const x = u * u * x0 + 2 * u * t * cx + t * t * x2, y = u * u * (h - 1) + 2 * u * t * cy + t * t * endY;
        if (y >= 3) pts.push([x, y]);
      }
      pts.forEach(([x, y], k) => {
        const thin = k > pts.length * 0.7;
        g.rect(Math.round(x), Math.round(y), thin ? 1 : 2, 2, cane[2]);
        g.put(Math.round(x), Math.round(y), cane[3]);
        if (!thin) g.put(Math.round(x) + 1, Math.round(y) + 1, cane[1]);
      });
      pts.forEach(([x, y], k) => {
        if (k % 6 !== 3 || k + 1 >= pts.length) return;
        // a thorn: brown where it leaves the cane, a bright point at the tip
        const [ax, ay] = pts[k + 1], len = Math.hypot(ax - x, ay - y) || 1;
        const side = Math.floor(k / 6) % 2 ? 1 : -1;
        const nx = (-(ay - y) / len) * side, ny = ((ax - x) / len) * side;
        const bx = x + 0.5, by = y + 0.5;
        g.put(bx + nx * 1.6, by + ny * 1.6, thorn[0]);
        g.put(bx + nx * 2.6, by + ny * 2.6, thorn[1]);
        g.put(bx + nx * 3.6, by + ny * 3.6, thorn[2]);
      });
      pts.forEach(([x, y], k) => {
        if (k % 19 === 13) leaves.push([x, y, dir]);
        if (k > 30 && k % 9 === 4 && rnd.chance(0.5)) berries.push([x, y + 2]);
      });
    }
    leaves.forEach(([x, y, side]) => {
      const lx = Math.round(x + side * 2), ly = Math.round(y);
      g.rect(lx, ly, 3, 2, leaf[1]); g.put(lx + 1, ly - 1, leaf[1]); g.put(lx + 1, ly, leaf[2]); g.put(lx, ly + 1, leaf[0]);
    });
    berries.forEach(([x, y]) => { g.rect(Math.round(x), Math.round(y), 2, 2, 0x7a2333); g.put(Math.round(x), Math.round(y), 0xc4485c); });
  });
}

// a river stone: flat enough to land on, mossy, its foot dark where the water wets it
function steppingStone(seed) {
  const rnd = rng(seed);
  const st = C.stone;
  return piece(26, 15, (g) => {
    const l = rnd.int(0, 2), r = rnd.int(0, 2);
    g.poly([[1 + l, 2], [4 + l, 0], [21 - r, 0], [25 - r, 3], [26, 8], [24, 15], [2, 15], [0, 8]], st[2]);
    g.poly([[2 + l, 2], [5 + l, 0], [21 - r, 0], [24 - r, 2], [21 - r, 4], [5 + l, 4]], st[3]);      // the flat top, lit
    g.hline(6 + l, 1, 9 - r, st[4]); g.hline(16, 0, 4 - r, st[4]);
    g.poly([[18, 5], [25, 4], [26, 8], [24, 15], [19, 15]], st[1]);                                  // the side in shade
    g.line(9 + l, 4, 11, 9, st[1]); g.line(11, 9, 9, 12, st[1]);                                     // a crack
    for (let i = 0; i < 7; i++) g.put(rnd.int(2, 17), rnd.int(5, 10), rnd.chance(0.5) ? st[3] : st[1]);
    g.rect(0, 11, 26, 4, 0x26434e, 0.75); g.hline(1, 10, 24, 0x3a6170, 0.6);                         // wet below the waterline
    // moss creeping over one shoulder
    const mx = rnd.chance(0.5) ? 2 + l : 14;
    g.ellipse(mx + 3, 1, 4, 1.4, C.grass[1]); g.hline(mx + 1, 0, 4, C.grass[3]); g.put(mx + 6, 2, C.grass[2]); g.put(mx, 2, C.grass[1]);
  }, st[0]);
}

// river water, tiled across the gap: a lit edge, a bright surface, then down into the dark
function water() {
  const rnd = rng(88);
  const w = 64, h = 44;
  const img = new Img(w, h);
  const bands = [[0, 0x58a2ad], [5, 0x3c8090], [12, 0x2a6072], [22, 0x1d4658], [33, 0x163949]];
  for (let y = 0; y < h; y++) {
    let i = 0;
    while (i + 1 < bands.length && y >= bands[i + 1][0]) i++;
    const next = bands[i + 1];
    for (let x = 0; x < w; x++) {
      let c = bands[i][1];
      if (next && y === next[0] - 1 && (x + y) % 2 === 0) c = next[1];          // a dithered step between bands
      if (next && y === next[0] - 2 && x % 4 === (y % 2) * 2) c = next[1];
      img.put(x, y, c);
    }
  }
  for (let x = 0; x < w; x++) img.put(x, 0, (x * 7) % 11 < 8 ? 0xc9ecec : 0x8fcbd0);   // light along the top edge
  for (let i = 0; i < 26; i++) {                                                // ripples, fewer the deeper you look
    const y = Math.round(1 + rnd() * rnd() * 26), x = rnd.int(0, w - 1), len = rnd.int(3, 9);
    const c = y < 5 ? 0xc9ecec : y < 12 ? 0x8fcbd0 : y < 20 ? 0x4f93a4 : 0x2a6072;
    for (let k = 0; k < len; k++) img.put((x + k) % w, y, c);
  }
  return img;
}

// a checkpoint torch: a post with an iron cradle. the flame is its own sprite
function torch() {
  return piece(11, 34, (g) => {
    const t = C.timber, ir = C.iron;
    g.rect(4, 8, 3, 26, t[3]); g.vline(4, 8, 26, t[4]); g.vline(6, 8, 26, t[1]);                // post
    for (let y = 12; y < 33; y += 5) g.put(5, y, t[1]);
    g.rect(3, 19, 5, 2, ir[2]); g.hline(3, 19, 5, ir[4]);                                       // an iron band
    g.poly([[0, 3], [11, 3], [8, 9], [3, 9]], ir[2]); g.hline(0, 3, 11, ir[4]); g.hline(1, 4, 9, ir[3]);   // cradle
    g.vline(1, 0, 4, ir[3]); g.vline(9, 0, 4, ir[3]); g.vline(5, 1, 3, ir[2]);
    g.rect(2, 2, 7, 2, 0x1c1410); g.put(3, 1, 0x1c1410); g.put(6, 1, 0x1c1410); g.put(7, 2, 0x33221a);     // charred wood
    g.rect(2, 32, 7, 2, C.stone[2]); g.hline(2, 32, 3, C.stone[3]); g.put(8, 33, C.stone[1]);   // stones at its foot
  });
}

function flame() {
  const f = C.fire;
  const one = (lean, tall) => piece(9, 14, (g) => {
    const tip = 4 + lean, top = 13 - tall;
    g.poly([[1, 13], [8, 13], [8, 9], [tip + 1, top], [tip, top], [1, 9]], f[1]);               // outer flame
    g.ellipse(4.5, 10.5, 3.6, 3.2, f[1]);
    g.poly([[2.4, 13], [6.6, 13], [6.2, 10], [tip + 0.6, top + 4], [3, 10]], f[2]);             // mid
    g.ellipse(4.5, 11.4, 1.5, 1.8, f[3]);                                                       // hot heart
    g.put(tip, top, f[0]); g.put(1, 9, f[0]); g.put(7, 8 + (lean > 0 ? 1 : 0), f[0]);
  }, f[0]);
  return sheet([one(0, 12), one(1, 11), one(0, 13), one(-1, 11)], 11, 16);
}

// ── past the rest tree: the mud ──

// a boggy hollow beside the path — dark, wet, and deeper than it looks
function mud() {
  const rnd = rng(27);
  const w = 132, h = 28;
  const img = new Img(w, h);
  const m = [0x2a1f17, 0x3d2e21, 0x54402e, 0x6c563f, 0x8a7254];
  img.ellipse(w / 2, 15, 64, 12.5, C.dirt[0]);                         // the trodden bank
  img.ellipse(w / 2, 15, 61, 11, m[0]);
  img.ellipse(w / 2, 14, 58, 9.4, m[1]);
  img.ellipse(w / 2 - 2, 13, 51, 7.2, m[2]);
  img.ellipse(w / 2 - 5, 11.6, 38, 4, m[3]);
  for (let i = 0; i < 12; i++) {                                       // the wet shine on it
    const x = rnd.int(24, w - 34), y = rnd.int(9, 18);
    img.hline(x, y, rnd.int(3, 9), i % 3 ? m[3] : m[4]);
  }
  for (let i = 0; i < 9; i++) {                                        // churned lumps
    const x = rnd.int(18, w - 20), y = rnd.int(12, 21);
    img.ellipse(x, y, rnd.int(2, 4), 1.3, m[1]); img.hline(x - 1, y - 1, 3, m[2]);
  }
  [[30, 11], [58, 15], [92, 12], [74, 19]].forEach(([x, y]) => { img.put(x, y, m[4]); img.put(x + 1, y, m[0]); img.put(x, y + 1, m[0]); });   // bubbles
  [[9, 16], [22, 22], [w - 12, 16], [w - 28, 22], [50, 25], [86, 25]].forEach(([x, y], i) => {
    img.ellipse(x, y, 3.2, 1.9, C.stone[i % 2 ? 2 : 1]); img.hline(x - 2, y - 1, 3, C.stone[3]);
  });
  const reed = (x, top, head) => {
    img.vline(x, top, 15 - top, C.grass[1]); img.vline(x + 1, top + 2, 13 - top, C.grass[2]);
    if (head) { img.rect(x, top - 3, 2, 4, 0x6b4a30); img.put(x, top - 4, 0x8a6a44); }
  };
  reed(10, 2, true); reed(14, 5, false); reed(w - 16, 1, true); reed(w - 12, 5, false); reed(w - 21, 4, true); reed(5, 6, false);
  return img;
}

// a little wooden bowl of water, set down in the grass
function dish() {
  return piece(11, 5, (g) => {
    const w = C.wood;
    g.poly([[0, 1], [11, 1], [9, 5], [2, 5]], w[2]); g.hline(0, 0, 11, w[4]); g.hline(1, 1, 9, 0x4f93a4);
    g.hline(2, 1, 4, 0xa8dbe0); g.put(8, 1, 0xdff3f2); g.line(9, 2, 8, 4, w[1]); g.hline(3, 4, 5, w[1]);
  });
}

// ── the squirrel's stretch: what it dropped, where it lives, the dead tree ──

function acorn() {
  const cap = [0x5a3c20, 0x7a5530, 0x9a7244], nut = [0xa3722f, 0xc9954a, 0xe8bd72];
  return piece(7, 9, (g) => {
    g.ellipse(3.5, 5.6, 3, 3.4, nut[1]); g.vline(2, 4, 3, nut[2]); g.vline(5, 4, 4, nut[0]); g.put(3, 8, nut[0]);
    g.ellipse(3.5, 2.6, 3.5, 1.8, cap[1]); g.hline(1, 2, 5, cap[2]); g.put(2, 3, cap[0]); g.put(4, 3, cap[0]); g.put(6, 3, cap[0]);
    g.put(3, 0, cap[0]);
  });
}

// the squirrel's tree: an old oak, thick in the trunk, with a hollow in it.
// the scene needs to know where the hollow is — HOLLOW is its middle, in art
// pixels from the foot of the trunk (so 2x that on screen)
const OLD_OAK = { w: 132, h: 140 };
export const HOLLOW = { dx: 0, up: 37 };

function oldOak() {
  const img = oak(OLD_OAK.w, OLD_OAK.h, rng(61), C.grass, { girth: 8 });
  const cx = OLD_OAK.w / 2 + HOLLOW.dx, cy = OLD_OAK.h - HOLLOW.up;
  img.ellipse(cx, cy, 5, 6.4, 0x8a6a55);                       // the lip of the hole, worn pale
  img.ellipse(cx - 0.6, cy - 0.6, 4.6, 6, 0x3f2e22);
  img.ellipse(cx, cy + 0.4, 3.8, 5, 0x150d08);                 // …and the dark inside
  return img;
}

// a dead tree, snapped off high up: a tall grey trunk with a notch in its
// splintered top where something small can lodge
function snag() {
  const bark = [0x43342b, 0x64503f, 0x86705b, 0xa58f77];
  return piece(22, 94, (g) => {
    for (let y = 7; y < 94; y++) {
      const t = (94 - y) / 87;                                 // 0 at the foot → 1 at the top
      const half = 3.6 - t * 0.9 + (t < 0.1 ? (0.1 - t) * 34 : 0);
      for (let dx = -Math.round(half); dx <= Math.round(half); dx++) {
        const k = (dx + half) / (2 * half);
        let c = k < 0.3 ? bark[0] : k < 0.62 ? bark[1] : k < 0.9 ? bark[2] : bark[3];
        if ((y * 7 + dx * 5) % 11 === 0) c = bark[0];
        g.put(11 + dx, y, c);
      }
    }
    g.poly([[8, 8], [8, 1], [10, 7]], bark[1]); g.poly([[12, 8], [14, 3], [14, 8]], bark[2]);    // the splintered top
    g.line(13, 40, 19, 34, bark[1]); g.line(13, 41, 19, 35, bark[0]); g.put(20, 33, bark[2]);    // a snapped branch
    g.line(9, 62, 4, 58, bark[1]); g.put(3, 57, bark[2]);
    g.ellipse(11, 26, 1.6, 2.2, 0x150d08); g.put(10, 24, bark[3]);                                 // a woodpecker's hole
    [[8, 90], [14, 91], [6, 92], [16, 92], [11, 92]].forEach(([x, y]) => { g.put(x, y, C.grass[2]); g.put(x, y - 1, C.grass[3]); });   // moss at the foot
  });
}

// a fallen trunk across the path: nothing to you, a wall to a duckling
function fallenLog() {
  return piece(52, 15, (g) => {
    const t = C.timber, rnd = rng(52);
    g.rect(6, 3, 44, 11, t[3]);
    g.hline(6, 3, 44, t[4]); g.hline(6, 4, 44, mix(t[4], t[3], 0.5)); g.rect(6, 11, 44, 3, t[2]); g.hline(6, 13, 44, t[1]);
    for (let i = 0; i < 22; i++) { const x = rnd.int(12, 46), y = rnd.int(5, 11); g.hline(x, y, rnd.int(2, 6), rnd.chance(0.5) ? t[2] : t[4], 0.7); }
    [22, 37].forEach((x) => { g.vline(x, 5, 8, t[1]); g.vline(x + 1, 6, 6, t[4], 0.5); });
    g.poly([[40, 4], [46, 0], [46, 3], [43, 6]], t[3]); g.put(46, 0, C.cut[2]);          // a snapped-off bough
    g.ellipse(6, 8.5, 5.4, 6, t[4]); g.ellipse(6, 8.5, 4.2, 4.8, C.cut[2]);              // the sawn end, with its rings
    g.ellipse(6, 8.5, 2.4, 2.8, C.cut[1]); g.put(6, 8, C.cut[0]);
    g.ellipse(27, 3, 8, 1.6, C.grass[1]); g.ellipse(25, 2, 5, 1, C.grass[3]); g.hline(43, 3, 4, C.grass[1]);   // moss
    for (let x = 8; x < 50; x += 4) if (rnd.chance(0.6)) g.put(x, 14, C.grass[1]);
  });
}

// a rock of the stone stair: grey stone standing up out of the ground, each
// a step higher than the one before. a flat top to stand on, rough sides,
// lit from the upper left like the boulder, cracked, with moss along the top.
// `w`/`h` are art pixels (the sizes come from world/stoneStair.js: its step's
// width plus a lip that leans over the step below, and its height above the
// road plus two to sink it into the ground)
function ledge(w, h, seed) {
  const st = C.stone, rnd = rng(seed);
  // the outline, row by row: a worn round top, sides that wander a little
  const lefts = [], rights = [];
  let l = 1, r = w - 2;
  for (let y = 0; y < h; y++) {
    const top = [4, 2, 1][y] ?? 0;
    if (y > 2 && rnd.chance(0.3)) l = Math.max(0, Math.min(3, l + rnd.int(-1, 1)));
    if (y > 2 && rnd.chance(0.3)) r = Math.max(w - 4, Math.min(w - 1, r + rnd.int(-1, 1)));
    lefts.push(Math.max(top, l)); rights.push(Math.min(w - 1 - top, r));
  }
  return piece(w, h, (g) => {
    for (let y = 0; y < h; y++) {
      for (let x = lefts[y]; x <= rights[y]; x++) {
        const fromLeft = x - lefts[y], fromRight = rights[y] - x;
        let c = st[2];
        if (fromLeft < 3 || y < 3) c = st[3];                          // the lit side and top
        if (fromRight < 3 || y > h - 3) c = st[1];                     // the shaded side and foot
        g.put(x, y, c);
      }
    }
    const inside = (x, y) => y >= 0 && y < h && x >= lefts[y] && x <= rights[y];
    const dab = (x, y, c, alpha) => { if (inside(x, y)) g.hline(x, y, 1, c, alpha); };
    // broken faces: a lighter one up to the left, a darker one down to the right
    for (let y = 3; y < h * 0.45; y++) for (let x = 3; x < w * 0.45 - y * 0.3; x++) dab(x, y, st[3], 0.55);
    for (let y = Math.round(h * 0.5); y < h - 2; y++) for (let x = Math.round(w * 0.62 - (y - h * 0.5) * 0.4); x < w - 3; x++) dab(x, y, st[1], 0.5);
    for (let i = 0; i < Math.round(w * h / 18); i++) {                 // the grain of the stone
      const x = rnd.int(1, w - 2), y = rnd.int(3, h - 2);
      if (inside(x, y)) g.put(x, y, rnd.chance(0.5) ? st[1] : st[3]);
    }
    for (let i = 0; i < Math.max(2, Math.round(h / 12)); i++) {         // cracks, each with a thin lit lip
      let x = rnd.int(6, w - 8), y = rnd.int(3, Math.max(4, h - 12));
      for (let k = rnd.int(4, 9); k > 0 && y < h - 2; k--) {
        if (inside(x + 1, y)) g.put(x + 1, y, st[4]);
        if (inside(x, y)) g.put(x, y, st[0]);
        x += rnd.int(-1, 1); y += 1;
      }
    }
    for (let x = lefts[0]; x <= rights[0]; x++) {                       // moss along the top, hanging over here and there
      if (!rnd.chance(0.7)) continue;
      g.put(x, 0, C.grass[3]); g.put(x, 1, C.grass[1]);
      if (rnd.chance(0.4)) g.put(x, 2, C.grass[0]);
      if (rnd.chance(0.1)) g.vline(x, 2, rnd.int(2, 5), C.grass[1]);
    }
  });
}

// a big trunk the wind brought down across the road, too high to step over:
// you jump it. broken off at the root end, narrowing to a snapped top, with a
// bough still sticking up and moss along its back (two lie in the gallop's dips)
function windfall() {
  return piece(80, 24, (g) => {
    const t = C.timber, rnd = rng(81);
    for (let x = 5; x < 79; x++) {
      const top = 7 + (x > 68 ? Math.round((x - 68) * 0.4) : 0);   // the last of it, thinner
      g.rect(x, top, 1, 23 - top, t[3]);
      g.put(x, top, t[4]); g.put(x, top + 1, mix(t[4], t[3], 0.5));
      g.rect(x, 19, 1, 3, t[2]); g.put(x, 22, t[1]);
    }
    for (let i = 0; i < 46; i++) {                                   // bark
      const x = rnd.int(9, 72), y = rnd.int(9, 19);
      g.hline(x, y, rnd.int(3, 9), rnd.chance(0.5) ? t[2] : t[4], 0.7);
    }
    [24, 41, 60].forEach((x) => { g.vline(x, 9, 11, t[1]); g.vline(x + 1, 10, 9, t[4], 0.5); });   // splits in the bark
    g.poly([[48, 8], [54, 0], [57, 1], [52, 9]], t[3]); g.line(54, 1, 51, 7, t[4]); g.put(55, 0, C.cut[2]);   // a snapped-off bough
    g.poly([[16, 8], [12, 2], [14, 1], [19, 7]], t[2]); g.put(13, 1, C.cut[1]);
    // the broken end: torn wood, pale where it splintered
    g.poly([[6, 7], [2, 8], [4, 10], [0, 12], [3, 14], [1, 17], [4, 19], [2, 21], [6, 22]], C.cut[1]);
    [[1, 12, 5], [3, 15, 4], [2, 18, 5], [3, 9, 3]].forEach(([x, y, len]) => g.hline(x, y, len, C.cut[3]));
    [[4, 11], [5, 16], [4, 20]].forEach(([x, y]) => g.put(x, y, C.cut[0]));
    g.vline(6, 7, 16, t[1]);
    // the snapped top
    g.poly([[78, 12], [80, 14], [78, 16], [80, 19], [78, 22]], t[2]);
    // moss along its back, and grass at its foot
    [[30, 7, 9], [46, 7, 5], [66, 8, 6]].forEach(([x, y, rx]) => { g.ellipse(x, y, rx, 1.6, C.grass[1]); g.ellipse(x - 1, y - 0.6, rx * 0.6, 0.9, C.grass[3]); });
    for (let x = 7; x < 78; x += 3) if (rnd.chance(0.6)) g.put(x, 23, C.grass[rnd.int(1, 2)]);
  });
}

// the long one of the windfall: the same kind of trunk as the one above, more
// than twice as long. it lies across the others, high enough to walk along
// (world/windfall.js)
function longTrunk() {
  return piece(180, 24, (g) => {
    const t = C.timber, rnd = rng(82);
    for (let x = 5; x < 179; x++) {
      const top = 7 + (x > 164 ? Math.round((x - 164) * 0.35) : 0);   // the last of it, thinner
      g.rect(x, top, 1, 23 - top, t[3]);
      g.put(x, top, t[4]); g.put(x, top + 1, mix(t[4], t[3], 0.5));
      g.rect(x, 19, 1, 3, t[2]); g.put(x, 22, t[1]);
    }
    for (let i = 0; i < 104; i++) {                                  // bark
      const x = rnd.int(9, 170), y = rnd.int(9, 19);
      g.hline(x, y, rnd.int(3, 9), rnd.chance(0.5) ? t[2] : t[4], 0.7);
    }
    [26, 51, 77, 104, 129, 155].forEach((x) => { g.vline(x, 9, 11, t[1]); g.vline(x + 1, 10, 9, t[4], 0.5); });   // splits in the bark
    [[44, 2], [96, 0], [142, 1]].forEach(([x, tip], i) => {              // boughs snapped off short
      g.poly([[x, 8], [x + 5, tip], [x + 8, tip + 1], [x + 4, 9]], i % 2 ? t[2] : t[3]); g.put(x + 6, tip, C.cut[i % 2 ? 1 : 2]);
    });
    // the broken end: torn wood, pale where it splintered
    g.poly([[6, 7], [2, 8], [4, 10], [0, 12], [3, 14], [1, 17], [4, 19], [2, 21], [6, 22]], C.cut[1]);
    [[1, 12, 5], [3, 15, 4], [2, 18, 5], [3, 9, 3]].forEach(([x, y, len]) => g.hline(x, y, len, C.cut[3]));
    [[4, 11], [5, 16], [4, 20]].forEach(([x, y]) => g.put(x, y, C.cut[0]));
    g.vline(6, 7, 16, t[1]);
    // the snapped top
    g.poly([[178, 12], [180, 14], [178, 16], [180, 19], [178, 22]], t[2]);
    // moss along its back, and grass at its foot
    [[22, 7, 8], [68, 7, 10], [116, 7, 6], [160, 8, 7]].forEach(([x, y, rx]) => { g.ellipse(x, y, rx, 1.6, C.grass[1]); g.ellipse(x - 1, y - 0.6, rx * 0.6, 0.9, C.grass[3]); });
    for (let x = 7; x < 178; x += 3) if (rnd.chance(0.6)) g.put(x, 23, C.grass[rnd.int(1, 2)]);
  });
}

// a tall daisy on a long stem — the kind you could pick and carry. a few of
// them grow together past the tired bee; `heart` and `petal` vary them
function tallDaisy(petal = 0xf7f4ee, heart = 0xffd23f) {
  return piece(9, 17, (g) => {
    g.vline(4, 7, 10, C.grass[1]); g.vline(5, 8, 9, C.grass[2]);                         // stem
    g.ellipse(2.4, 12, 2, 1, C.grass[2]); g.ellipse(6.8, 10.4, 2, 1, C.grass[3]);        // two leaves
    [[4, 0], [7, 1], [8, 4], [7, 7], [4, 8], [1, 7], [0, 4], [1, 1]].forEach(([x, y]) => g.ellipse(x + 0.5, y + 0.5, 1.3, 1.3, petal));
    g.ellipse(4.5, 4.5, 1.9, 1.9, heart); g.put(4, 4, mix(heart, 0xb5701f, 0.5)); g.put(5, 3, 0xfff6d6);
  });
}

// ── the close-up: petting the bumblebee ──
//
// A picture rather than a prop: the moment the bee lets you touch it, seen
// close. A fingertip on the fur of its back, the bee on a daisy, the meadow
// soft behind. Three frames — the finger strokes, the wings twitch. (Both
// travelers have the same skin and short sleeves, so one picture does.)

// fill a tilted ellipse — petals and wings lie at every angle
function blob(g, cx, cy, rx, ry, rot, c) {
  const cos = Math.cos(rot), sin = Math.sin(rot), r = Math.ceil(Math.max(rx, ry)) + 1;
  for (let y = Math.floor(cy - r); y <= cy + r; y++) {
    for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
      const u = (dx * cos + dy * sin) / rx, v = (-dx * sin + dy * cos) / ry;
      if (u * u + v * v <= 1) g.put(x, y, c);
    }
  }
}

const SKIN = [0xc4805c, 0xe4a47c, 0xf9d5ba, 0xfde8dc];

function beeCloseup(frame) {
  const W2 = 120, H2 = 80, rnd = rng(301);
  const img = new Img(W2, H2);
  // the meadow behind, out of focus: a soft fall of greens, dithered, and a few blurred lights
  const sky = [0xc4e2b8, 0xaed6a4, 0x96c78f, 0x7fb57a, 0x699f6c, 0x568a5e];
  const bayer = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
  for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) {
    const t = (y / H2) * (sky.length - 1), i = Math.floor(t), frac = t - i;
    img.put(x, y, sky[frac * 16 > bayer[y % 4][x % 4] ? Math.min(i + 1, sky.length - 1) : i]);
  }
  [[16, 16, 8, 0xe2f0d6], [104, 56, 10, 0xa8d29a], [24, 66, 6, 0xf2e6a6], [96, 20, 6, 0xeef6e2], [80, 72, 7, 0x9cca90], [8, 44, 4, 0xfbf8ee]]
    .forEach(([x, y, r, c]) => { img.ellipse(x, y, r, r, c, 0.4); img.ellipse(x - r * 0.2, y - r * 0.2, r * 0.55, r * 0.55, c, 0.35); });

  // the daisy: tilted toward us, so its petals make a flattened ring
  const flower = new Img(W2, H2);
  const fx = 58, fy = 60;
  flower.rect(fx - 2, fy, 4, H2 - fy, C.grass[1]); flower.vline(fx - 1, fy, H2 - fy, C.grass[2]);
  blob(flower, fx + 10, fy + 13, 7, 2.4, -0.5, C.grass[2]); blob(flower, fx - 10, fy + 16, 6, 2.2, 0.5, C.grass[1]);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2, px = fx + Math.cos(a) * 15, py = fy + Math.sin(a) * 6.5;
    blob(flower, px, py, 7.5, 2.6, Math.atan2(Math.sin(a) * 0.43, Math.cos(a)), Math.sin(a) > 0.2 ? 0xf7f4ee : 0xdfe1e6);
  }
  flower.ellipse(fx, fy - 1, 8.5, 4.6, 0xe8a02c); flower.ellipse(fx - 1, fy - 2, 7, 3.4, 0xffd23f);
  for (let i = 0; i < 16; i++) flower.put(fx - 6 + rnd.int(0, 12), fy - 3 + rnd.int(0, 4), rnd.chance(0.5) ? 0xf5b830 : 0xfff3b0);
  flower.outline(mix(C.ink, C.grass[0], 0.4));
  img.blit(flower, 0, 0);

  // the bee, side on, facing left, holding on to the daisy's heart
  const bee = new Img(W2, H2);
  const f = BEE_FUR, bx = 60, by = 48;
  [[48, 52, 45, 58], [53, 54, 52, 59], [60, 55, 61, 59], [66, 54, 69, 58]].forEach(([x0, y0, x1, y1]) => { bee.line(x0, y0, x1, y1, f[0]); bee.line(x0 + 1, y0, x1 + 1, y1, f[0]); });
  // the abdomen: yellow, a black band, yellow, a black band, a white tail
  blob(bee, bx + 6, by, 12, 8.5, 0.1, f[1]);
  for (let y = by - 10; y <= by + 10; y++) for (let x = bx - 6; x <= bx + 20; x++) {
    if (!bee.alpha(x, y)) continue;
    const band = Math.floor((x - (bx - 3) - (y - by) * 0.25) / 5);
    if (band === 1 || band === 3) bee.put(x, y, f[0]);
    if (band >= 4) bee.put(x, y, 0xf2efe6);
  }
  blob(bee, bx + 3, by - 5, 6, 1.8, 0.1, f[2]);
  // the thorax: furry, a yellow collar over black
  blob(bee, bx - 8, by - 2, 7.6, 7.2, 0, f[0]);
  blob(bee, bx - 8, by - 6, 6.4, 3.8, 0, f[1]); blob(bee, bx - 9, by - 7, 4, 1.6, 0, f[2]);
  // head, eye, feelers
  blob(bee, bx - 17, by + 1, 5, 5.4, 0, f[0]);
  bee.ellipse(bx - 19, by, 1.6, 2.2, 0x5a4634); bee.put(bx - 20, by - 1, 0xd6c3a5);
  const twitch = frame === 1 ? 1 : 0;
  bee.line(bx - 18, by - 4, bx - 23, by - 11 + twitch, f[0]); bee.line(bx - 23, by - 11 + twitch, bx - 27, by - 10 + twitch, f[0]);
  bee.line(bx - 16, by - 4, bx - 19, by - 12, f[0]); bee.line(bx - 19, by - 12, bx - 22, by - 13, f[0]);
  for (let i = 0; i < 80; i++) {                                                  // fur: a soft, broken edge
    const a = rnd() * Math.PI * 2, r = 0.98 + rnd() * 0.1;
    const x = Math.round(bx + 6 + Math.cos(a) * 12 * r), y = Math.round(by + Math.sin(a) * 8.5 * r);
    if (!bee.alpha(x, y)) bee.put(x, y, rnd.chance(0.5) ? f[1] : f[2]);
  }
  bee.outline(C.ink);
  // the wings: see-through, edged so they show, lifted a little when it shifts
  const lift = frame === 2 ? -0.2 : 0;
  [[bx + 1, by - 13, 12, 4.4, -0.42], [bx + 6, by - 10, 10, 3.6, -0.22]].forEach(([x, y, rx, ry, rot], i) => {
    blob(bee, x, y, rx + 0.8, ry + 0.8, rot + lift, [120, 150, 168, 190]);
    blob(bee, x, y, rx, ry, rot + lift, i ? [236, 246, 250, 170] : [214, 233, 242, 185]);
  });
  img.blit(bee, 0, 0);

  // your hand, in from the top right: a bare forearm (both travelers wear short
  // sleeves), the fingers curled, one fingertip on the fur of its back
  const hand = new Img(W2, H2);
  const tip = [[51, 37], [54, 36], [57, 37]][frame];
  // the forearm, down from the corner: one smooth length of it, lit along the top
  const arm = (ax, ay, bx2, by2, w0, w1, c) => {
    const len = Math.hypot(bx2 - ax, by2 - ay), nx = (by2 - ay) / len, ny = -(bx2 - ax) / len;   // the side facing up
    hand.poly([[ax + nx * w0[0], ay + ny * w0[0]], [bx2 + nx * w1[0], by2 + ny * w1[0]],
      [bx2 + nx * w1[1], by2 + ny * w1[1]], [ax + nx * w0[1], ay + ny * w0[1]]], c);
  };
  arm(126, -10, 79, 21, [6.5, -6.5], [5, -5], SKIN[1]);
  arm(126, -10, 79, 21, [6, 0.5], [4.6, 0.5], SKIN[2]);
  arm(126, -10, 79, 21, [6.2, 4.6], [4.8, 3.6], SKIN[3]);
  blob(hand, 72, 25, 8, 6, -0.55, SKIN[1]); blob(hand, 71, 23.5, 6.4, 4.4, -0.55, SKIN[2]);   // the back of the hand
  [[67, 31], [71, 33], [75, 32]].forEach(([x, y]) => { blob(hand, x, y, 3, 2.4, -0.4, SKIN[1]); hand.put(x - 1, y - 1, SKIN[2]); });   // fingers, curled under
  for (let k = 0; k <= 8; k++) {                                                 // the one that points — not far
    const t = k / 8, x = 66 + (tip[0] - 66) * t, y = 27 + (tip[1] - 27) * t;
    blob(hand, x, y, 2.8, 2.8, 0, SKIN[1]); blob(hand, x + 0.4, y - 0.9, 1.9, 1.5, 0, SKIN[2]);
  }
  blob(hand, tip[0] + 1, tip[1] - 1, 1.6, 1, -0.4, SKIN[3]);                     // the nail
  hand.line(66, 21, 76, 17, SKIN[3]);                                             // light along the top of the hand
  hand.outline(mix(C.ink, SKIN[0], 0.3));
  img.blit(hand, 0, 0);
  return img;
}

function petTheBee() {
  return sheet([0, 1, 2].map((frame) => beeCloseup(frame)), 120, 80);
}

// ── the broken bridge, near the end of the road ──

// one board of the bridge's deck: 56 across (112 on screen — the scene lays
// three of them over the brook), found lying in the grass, carried, and laid
function plank() {
  const w = C.wood, rnd = rng(71);
  return piece(56, 6, (g) => {
    g.rect(0, 0, 56, 6, w[2]); g.hline(0, 0, 56, w[4]); g.hline(0, 1, 56, w[3]); g.hline(0, 5, 56, w[0]); g.hline(0, 4, 56, w[1]);
    for (let i = 0; i < 12; i++) g.hline(rnd.int(3, 46), rnd.int(2, 3), rnd.int(3, 8), rnd.chance(0.5) ? w[1] : w[3]);   // grain
    [2, 53].forEach((x) => { g.put(x, 1, C.iron[2]); g.put(x, 3, C.iron[2]); });                                     // old nail holes
    g.put(0, 0, w[3]); g.put(55, 5, w[1]); g.put(20, 5, w[2]); g.put(21, 5, w[2]);                                   // worn corners, a chip out of it
  });
}

// ── the boardwalk over the bog (world/boardwalk.js) ──

// the bog: still, dark peaty water with a dull shine along the top and
// duckweed floating on it — tiles sideways, under the boardwalk
const BOG = [0x1f2018, 0x2b2b1f, 0x383826, 0x4a4a31, 0x63623f, 0x8a8c62];
function bog() {
  const rnd = rng(33);
  const w = 64, h = 22;
  const img = new Img(w, h);
  for (let y = 0; y < h; y++) img.hline(0, y, w, y < 2 ? BOG[4] : y < 5 ? BOG[3] : y < 11 ? BOG[2] : y < 16 ? BOG[1] : BOG[0]);
  for (let x = 0; x < w; x++) {
    if (rnd.chance(0.5)) img.put(x, 0, BOG[5]);                        // the shine on the top
    if (rnd.chance(0.16)) img.put(x, 1, C.grass[rnd.int(2, 4)]);       // duckweed
    if (rnd.chance(0.08)) img.hline(x, 2, rnd.int(1, 3), C.grass[2]);
  }
  for (let i = 0; i < 10; i++) img.hline(rnd.int(0, w - 6), rnd.int(4, 12), rnd.int(2, 6), BOG[3]);   // slow ripples
  for (let i = 0; i < 14; i++) img.put(rnd.int(0, w - 1), rnd.int(12, h - 1), BOG[2]);
  return img;
}

// a pair of posts the boardwalk stands on, going down into the bog: darker
// below the top of the water, as the brook's are
function bogPost() {
  const t = C.timber;
  const under = (c, y) => (y < 8 ? c : mix(c, BOG[1], Math.min(0.8, 0.35 + (y - 8) * 0.05)));
  return piece(18, 18, (g) => {
    g.rect(0, 0, 18, 2, t[3]); g.hline(0, 0, 18, t[4]); g.hline(0, 1, 18, t[2]);   // the beam under the boards
    [3, 12].forEach((x) => {
      for (let y = 2; y < 18; y++) { g.put(x, y, under(t[1], y)); g.put(x + 1, y, under(t[2], y)); g.put(x + 2, y, under(t[3], y)); }
    });
    [3, 12].forEach((x) => { g.put(x - 1, 8, BOG[5]); g.put(x + 3, 8, BOG[5]); });   // where the water meets them
  });
}

// a board of the boardwalk gone soft: darker, green with moss, split along
// its length. it holds you for a moment, and then it doesn't
function rottenPlank() {
  const w = C.wood, rnd = rng(72);
  const soft = [mix(w[0], C.grass[0], 0.3), mix(w[1], C.grass[0], 0.35), mix(w[2], C.grass[1], 0.3), mix(w[3], C.grass[2], 0.3)];
  return piece(56, 6, (g) => {
    g.rect(0, 0, 56, 6, soft[2]); g.hline(0, 0, 56, soft[3]); g.hline(0, 5, 56, soft[0]); g.hline(0, 4, 56, soft[1]);
    for (let i = 0; i < 14; i++) g.hline(rnd.int(2, 48), rnd.int(1, 3), rnd.int(3, 7), rnd.chance(0.5) ? soft[1] : soft[3]);
    let y = 2; for (let x = 8; x < 46; x++) { if (rnd.chance(0.2)) y = Math.max(1, Math.min(4, y + rnd.int(-1, 1))); g.put(x, y, soft[0]); }   // the split
    [[12, 0, 5], [30, 0, 4], [44, 0, 6]].forEach(([x, yy, len]) => g.hline(x, yy, len, C.grass[1]));                    // moss
    g.put(0, 5, w[0]); g.put(55, 0, soft[1]); g.put(27, 5, soft[0]); g.put(28, 5, soft[0]); g.put(28, 4, soft[0]);   // crumbled corners and a bite out of it
  });
}

// a pair of posts standing in the stream with a beam across them: where two
// boards meet. the beam sits right under the boards, just above the water; the
// posts go down from it into the brook, so below the waterline they're drawn
// through the water's colour, darker the deeper they go. (the scene lays it
// over the water's surface, so the wood runs unbroken from the boards down)
function trestle() {
  const t = C.timber, deep = 0x2a6072, ripple = [0x8fcbd0, 0xc9ecec];
  const under = (c, y) => mix(c, deep, Math.min(0.75, 0.42 + y * 0.015));
  return piece(18, 26, (g) => {
    g.rect(0, 0, 18, 2, t[3]); g.hline(0, 0, 18, t[4]); g.hline(0, 1, 18, t[2]);   // the beam the boards rest on
    g.put(4, 0, C.iron[3]); g.put(13, 0, C.iron[3]);
    [3, 12].forEach((x) => {
      for (let y = 2; y < 26; y++) {
        g.put(x, y, under(t[1], y)); g.put(x + 1, y, under(t[2], y)); g.put(x + 2, y, under(t[3], y));
      }
    });
    for (let y = 6; y < 17; y++) g.put(Math.round(5 + (y - 6) * 0.65), y, under(t[1], y));   // a cross-brace, under the water
    [3, 12].forEach((x) => { g.put(x - 1, 2, ripple[1]); g.put(x + 3, 2, ripple[1]); g.put(x - 2, 2, ripple[0]); g.put(x + 4, 2, ripple[0]); });
  }, mix(C.ink, deep, 0.35));
}

// ── the mushroom hill ──
//
// The hill's outline belongs to the scene (ForestScene: mtnLeft, peakX, the
// cliff top) — a smooth rise over 680px to a plateau 300px up, which runs on
// to a sheer drop. These numbers mirror it in screen pixels; the painting
// follows that outline exactly, so the mushrooms and flowers the scene plants
// along it sit on the grass.
const HILL = { rise: 680, width: 930, height: 300, below: 6, snap: 14, sky: 8 };

function hill() {
  const rnd = rng(61);
  const w = HILL.width / 2, h = (HILL.height + HILL.below + HILL.sky) / 2;
  const base = h - HILL.below / 2;                       // art y of the ground line
  const img = new Img(w, h);
  const surface = [];
  for (let x = 0; x < w; x++) {
    const t = Math.min(1, (x * 2) / HILL.rise);
    let up = HILL.height * t * t * (3 - 2 * t);
    if (up >= HILL.height - HILL.snap) up = HILL.height;  // the last little step up onto the flat top
    surface.push(Math.round(base - up / 2));
  }
  const g = C.grass, deep = 0x254a33;
  // speckle: how much of a second colour to mix in at a pixel — part ordered
  // pattern, part scatter, so the shading looks like grass and not a mesh
  const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const scatter = Array.from({ length: w * h }, () => rnd());
  const dither = (x, y, amount) => bayer[(y % 4) * 4 + (x % 4)] / 16 * 0.35 + scatter[y * w + x] * 0.65 < amount;
  for (let x = 0; x < w; x++) {
    const top = surface[x];
    for (let y = top; y < h; y++) {
      const d = y - top;
      // turf: a lit rim, a bright band under it, then the body of the hill
      // falling slowly into shade the deeper it goes
      let c = d === 0 ? g[4] : d === 1 ? g[3] : d < 4 ? g[2] : g[1];
      if (d === 4 && dither(x, y, 0.5)) c = g[2];
      if (d > 4) {
        const shade = Math.min(1, (y - (base - HILL.height / 2)) / (HILL.height / 2));    // 0 at the top … 1 at the foot
        const under = Math.min(1, d / 46);
        if (dither(x, y, Math.max(0, shade * under - 0.28) * 1.15)) c = g[0];
      }
      // the sheer side, turned away from the light
      const edge = w - 1 - x;
      if (edge < 12 && d > 2) {
        if (dither(x, y, 1 - edge / 12)) c = g[0];
        if (edge < 5 && dither(x, y, 0.75 - edge / 8)) c = deep;
        if (edge === 0) c = deep;
      }
      img.put(x, y, c);
    }
  }
  // softer and brighter patches, so it isn't one flat green
  for (let i = 0; i < 16; i++) {
    const x = rnd.int(40, w - 30), y = surface[x] + rnd.int(10, 70);
    if (y > base - 6) continue;
    const rx = rnd.int(8, 18), ry = rnd.int(2, 4);
    for (let yy = y - ry; yy <= y + ry; yy++) for (let xx = x - rx; xx <= x + rx; xx++) {
      const k = ((xx - x) / rx) ** 2 + ((yy - y) / ry) ** 2;
      if (k <= 1 && xx < w - 12 && yy > surface[Math.max(0, xx)] + 5 && dither(xx, yy, 0.6 * (1 - k))) img.put(xx, yy, g[2]);
    }
  }
  // tufts on the hillside
  for (let i = 0; i < 150; i++) {
    const x = rnd.int(6, w - 16), y = surface[x] + rnd.int(7, 140);
    if (y > base - 4) continue;
    const lit = rnd.chance(0.6);
    img.put(x, y, lit ? g[3] : g[0]); img.put(x + 1, y - 1, lit ? g[3] : g[0]); img.put(x + 2, y, lit ? g[2] : g[0]);
    if (rnd.chance(0.5)) img.put(x + 1, y + 1, g[0]);
  }
  // a few stones showing through
  for (let i = 0; i < 7; i++) {
    const x = rnd.int(60, w - 20), y = surface[x] + rnd.int(16, 120);
    if (y > base - 8) continue;
    img.ellipse(x, y, 2.6, 1.6, C.stone[2]); img.hline(x - 2, y - 1, 3, C.stone[3]); img.hline(x - 2, y + 1, 4, C.stone[1]);
  }
  // blades standing up along the top edge
  for (let x = 1; x < w - 1; x++) {
    if (!rnd.chance(0.5)) continue;
    const top = surface[x], bh = rnd.int(1, 3);
    for (let k = 1; k <= bh; k++) img.put(x, top - k, k === bh ? g[4] : g[3]);
  }
  return img;
}

// a bounce mushroom: a fat red cap with pale spots on a sturdy stem
function mushroom() {
  const cap = [0x7a2e33, 0xa23f42, 0xc25552, 0xe08a7a], stem = [0xa8987a, 0xd8ccb0, 0xf0e6d2];
  return piece(24, 21, (g) => {
    g.poly([[9, 10], [15, 10], [16.6, 21], [7.4, 21]], stem[1]);                    // stem, flaring to the foot
    g.poly([[13, 10], [15, 10], [16.6, 21], [14, 21]], stem[0]);
    g.vline(9, 12, 8, stem[2]); g.hline(8, 20, 9, stem[0]);
    g.ellipse(12, 11.5, 9.5, 2, cap[0]);                                            // gills, in shadow under the cap
    for (let y = 0; y < 11; y++) {                                                  // the cap: a dome
      const half = 12 * Math.sqrt(1 - ((10.5 - y) / 11) ** 2);
      for (let x = Math.round(12 - half); x < Math.round(12 + half); x++) {
        const k = (x - 12) / 12;
        g.put(x, y, y > 8 ? cap[1] : k > 0.45 ? cap[1] : cap[2]);
      }
    }
    g.ellipse(8, 3.6, 4.4, 1.6, cap[3]); g.hline(5, 6, 3, cap[3]);                  // light on the crown
    [[6.5, 7, 1.8, 1.5], [14.5, 4.5, 2.2, 1.8], [19.5, 8, 1.5, 1.3], [11, 9, 1.3, 1], [2.5, 9.4, 1, 0.9]]
      .forEach(([x, y, rx, ry]) => g.ellipse(x, y, rx, ry, stem[2]));               // spots
  });
}

// the boulder at the back of the cliff top: a big weathered stone with a
// smaller one leaning against it, moss on its crown, grass at its foot
function boulder() {
  const st = C.stone, rnd = rng(77);
  const moss = [C.grass[0], C.grass[1], C.grass[3], C.grass[4]];
  return piece(60, 50, (g) => {
    // the big stone: rounded by weather, lit from the upper left
    g.poly([[10, 50], [7, 40], [9, 28], [15, 17], [24, 9], [36, 6], [46, 9], [53, 18], [57, 30], [58, 42], [56, 50]], st[2]);
    g.poly([[10, 28], [15, 17], [24, 9], [36, 6], [46, 9], [50, 14], [40, 17], [28, 19], [19, 25], [13, 33]], st[3]);
    g.poly([[20, 14], [26, 10], [36, 8], [42, 10], [34, 12], [25, 15]], st[4]);
    g.poly([[50, 14], [53, 18], [57, 30], [58, 42], [56, 50], [38, 50], [43, 38], [47, 26]], st[1]);
    g.poly([[54, 34], [58, 42], [56, 50], [46, 50], [50, 42]], mix(st[1], st[0], 0.5));
    for (let x = 9; x < 58; x++) if (g.alpha(x, 49)) { g.put(x, 49, st[1]); if (x % 2) g.put(x, 48, st[1]); }   // dark where it meets the ground
    // cracks, each with a thin lit lip
    [[[31, 7], [34, 19]], [[34, 19], [30, 31]], [[34, 19], [44, 23]], [[30, 31], [33, 42]], [[18, 30], [22, 36]], [[47, 31], [50, 39]]]
      .forEach(([[x0, y0], [x1, y1]]) => { g.line(x0 + 1, y0, x1 + 1, y1, st[4], 0.5); g.line(x0, y0, x1, y1, st[0]); });
    for (let i = 0; i < 34; i++) {
      const x = rnd.int(9, 56), y = rnd.int(10, 47);
      if (g.alpha(x, y)) g.put(x, y, rnd.chance(0.5) ? st[3] : st[1]);
    }
    // the small stone leaning on it
    g.poly([[1, 50], [1, 44], [5, 38], [13, 37], [18, 41], [20, 50]], st[2]);
    g.poly([[2, 44], [6, 39], [13, 38], [16, 41], [9, 43]], st[3]); g.hline(7, 39, 5, st[4]);
    g.poly([[16, 41], [18, 41], [20, 50], [12, 50], [14, 45]], st[1]);
    g.line(5, 37, 13, 36, st[0]); g.line(13, 36, 19, 40, st[0]); g.line(19, 40, 21, 50, st[0]);    // its edge against the big one
    // moss on the crown and in the hollows
    leafClump(g, 34, 6, 10, 3, moss, rnd); leafClump(g, 20, 13, 5, 2.2, moss, rnd); leafClump(g, 48, 11, 4, 2, moss, rnd);
    leafClump(g, 9, 38, 4, 1.6, moss, rnd);
    [[26, 12], [41, 10], [15, 19], [45, 14], [52, 17]].forEach(([x, y]) => { g.put(x, y, moss[1]); g.put(x, y + 1, moss[0]); });
  }, st[0]);
}

// ── somewhere to hide from the moose (puzzles/moose.js) ──
//
// a thicket of young spruce, packed close the way they come up where an old
// tree fell: taller than you, dense enough to stand in. it's drawn in front of
// you, so only a little of you shows between the boughs.
function thicket() {
  const rnd = rng(161), w = 68, h = 48;
  const back = [0x112226, 0x18303a, 0x22444a, 0x2f5a5c, 0x41736f];        // the ones at the back, in their shade
  return piece(w, h, (g) => {
    // [middle, height, width, in front?]
    [[14, 40, 30, false], [36, 48, 36, false], [55, 38, 28, false],
      [9, 28, 24, true], [26, 38, 32, true], [46, 32, 28, true], [60, 22, 18, true]].forEach(([x, th, tw, front]) => {
      const tree = spruce(tw, th, rnd, front ? C.pine : back);
      g.blit(tree, Math.round(x - tw / 2), h - th);
    });
    // grass and needles where it stands
    for (let x = 0; x < w; x++) {
      if (g.alpha(x, h - 1)) g.put(x, h - 1, x % 3 ? C.grass[1] : C.grass[0]);
      if (rnd.chance(0.35) && g.alpha(x, h - 2)) g.put(x, h - 2, C.grass[2]);
    }
  }, C.pine[0]);
}

// ── the trout's puddle (puzzles/fish.js) ──
//
// all that's left of the high water here: a shallow puddle on the road,
// going down. a dark ring of wet mud where it was this morning, and a pale
// cracked one where it was yesterday
function puddle() {
  const rnd = rng(171), w = 52, h = 12;
  const img = new Img(w, h);
  const dry = [0x6e5d48, 0x86735a, 0x9c8a6e], wet = [0x2f251c, 0x3f3226, 0x514031];
  const water = [0x2c4a4c, 0x3d6264, 0x587f7c, 0x9cbcb2];
  img.ellipse(w / 2, 6, 25.5, 5.6, dry[1]);                           // dried and cracked
  img.ellipse(w / 2 + 1, 6.2, 21, 4.6, wet[2]);                       // still wet
  img.ellipse(w / 2 + 1, 6.4, 18, 3.7, wet[1]);
  img.ellipse(w / 2 + 2, 6.4, 14, 2.9, water[0]);                     // and the water, not much of it
  img.ellipse(w / 2 + 2, 6.1, 12.5, 2.2, water[1]);
  img.hline(w / 2 - 6, 5, 9, water[2]); img.hline(w / 2 + 6, 6, 4, water[2]);
  img.hline(w / 2 - 3, 4, 4, water[3]);                               // a bit of sky in it
  // cracks in the dried rim
  for (let i = 0; i < 9; i++) {
    const a = rnd() * Math.PI * 2, x = Math.round(w / 2 + Math.cos(a) * 22), y = Math.round(6 + Math.sin(a) * 4.6);
    img.put(x, y, dry[0]); img.put(x + (Math.cos(a) > 0 ? 1 : -1), y, dry[0]);
  }
  [[4, 6], [w - 5, 6], [9, 9], [w - 10, 9]].forEach(([x, y]) => img.put(x, y, dry[2]));
  return img;
}

// ── the owls' tree, and the handcart (puzzles/owl.js) ──
//
// an old dead aspen, broken off high up, with a hollow in it where a pair of
// tawny owls nest, and a stub of a branch above it where the mother sits.
// the hollow's middle is OWL_TREE.hole up from its foot (2x on screen)
export const OWL_TREE = { w: 40, h: 112, hole: 68, holeDx: -1, perch: 84, perchDx: 10 };

function owlTree() {
  const T = OWL_TREE, bark = [0x3d322a, 0x5e4d3f, 0x80705f, 0xa3957f, 0xbdb19a];
  const rnd = rng(181), cx = T.w / 2;
  return piece(T.w, T.h, (g) => {
    for (let y = 10; y < T.h; y++) {
      const t = (T.h - y) / (T.h - 10);                         // 0 at the foot → 1 at the top
      const half = 6.4 - t * 2 + (t < 0.08 ? (0.08 - t) * 60 : 0) + Math.sin(y * 0.3) * 0.3;
      for (let dx = -Math.round(half); dx <= Math.round(half); dx++) {
        const k = (dx + half) / (2 * half);
        let c = k < 0.22 ? bark[0] : k < 0.5 ? bark[1] : k < 0.8 ? bark[2] : bark[3];
        if ((y * 5 + dx * 7) % 13 === 0 || (dx === -2 && y % 9 < 5)) c = bark[0];      // the grain, and a long crack
        if (k > 0.6 && k < 0.8 && (y % 17 === 3)) c = bark[4];                          // where the bark has come away
        g.put(cx + dx, y, c);
      }
    }
    // broken off: jagged at the top
    g.poly([[cx - 4, 12], [cx - 4, 3], [cx - 2, 8], [cx, 0], [cx + 1, 7], [cx + 4, 4], [cx + 4, 12]], bark[2]);
    g.poly([[cx - 4, 12], [cx - 4, 3], [cx - 2, 8], [cx - 1, 12]], bark[1]);
    // the stub the mother sits on, and a broken one lower down
    const py = T.h - T.perch;
    g.rect(cx + 4, py, T.perchDx + 1, 3, bark[2]); g.hline(cx + 4, py, T.perchDx + 1, bark[3]); g.hline(cx + 4, py + 2, T.perchDx + 1, bark[1]);
    g.line(cx - 5, T.h - 40, cx - 12, T.h - 46, bark[1]); g.line(cx - 5, T.h - 39, cx - 12, T.h - 45, bark[0]);
    // the hollow: a worn lip, and dark inside
    const hx = cx + T.holeDx, hy = T.h - T.hole;
    g.ellipse(hx, hy, 4.4, 5.6, bark[3]);
    g.ellipse(hx - 0.4, hy - 0.2, 3.8, 5, bark[0]);
    g.ellipse(hx, hy + 0.6, 3, 4, 0x120b07);
    // roots and moss at the foot
    for (let i = 0; i < 14; i++) { const x = rnd.int(cx - 12, cx + 12), y = rnd.int(T.h - 6, T.h - 1); if (g.alpha(x, y)) g.put(x, y, rnd.chance(0.5) ? C.grass[2] : C.grass[1]); }
  });
}

// an old wooden handcart, left here: a plank box, a pair of handles, a leg to
// stand it level. its wheel is a picture of its own, so it can turn
export const CART = { w: 52, h: 26, top: 5, axleX: 30, axleUp: 9 };

function handcart() {
  const W = C.wood, T = C.timber;
  return piece(CART.w, CART.h, (g) => {
    // the box: three planks, a rim along the top, iron at the corners
    g.rect(14, 5, 32, 12, W[2]);
    [8, 12].forEach((y) => g.hline(14, y, 32, W[1]));
    g.hline(14, 5, 32, W[4]); g.hline(14, 6, 32, W[3]);
    g.hline(14, 16, 32, W[0]);
    g.vline(14, 5, 12, W[1]); g.vline(45, 5, 12, W[0]);
    [[15, 6], [43, 6], [15, 14], [43, 14]].forEach(([x, y]) => { g.rect(x, y, 2, 2, C.iron[2]); g.put(x, y, C.iron[3]); });
    for (let i = 0; i < 14; i++) g.put(16 + ((i * 7) % 28), 7 + ((i * 5) % 9), W[1]);              // the grain
    // the shafts running back to the handles, and the leg it rests on
    g.line(0, 9, 14, 12, T[3]); g.line(0, 10, 14, 13, T[2]); g.rect(0, 9, 3, 2, T[4]);
    g.rect(18, 17, 2, 8, T[2]); g.vline(18, 17, 8, T[3]); g.hline(17, 25, 4, T[1]);
  });
}

function cartWheel() {
  const W = C.wood, r = 8.6;
  return piece(19, 19, (g) => {
    // the iron tyre and the wooden rim, as rings
    for (let x = 0; x < 19; x++) {
      for (let y = 0; y < 19; y++) {
        const d = Math.hypot(x - 9, y - 9);
        if (d <= r && d > r - 1.3) g.put(x, y, C.iron[1]);
        else if (d <= r - 1.3 && d > r - 2.8) g.put(x, y, d > r - 2 ? W[3] : W[2]);
      }
    }
    for (let a = 0; a < 6; a++) {                             // six spokes
      const t = (a / 6) * Math.PI * 2;
      g.line(9, 9, Math.round(9 + Math.cos(t) * (r - 2)), Math.round(9 + Math.sin(t) * (r - 2)), W[1]);
    }
    g.ellipse(9, 9, 1.8, 1.8, C.iron[2]); g.put(9, 9, C.iron[4]);   // the hub
  });
}

// a flat stone, just right for under a wheel
function wedgeStone() {
  const st = C.stone;
  return piece(9, 6, (g) => {
    g.poly([[0, 5], [1, 2], [4, 0], [8, 1], [8, 5]], st[2]);
    g.hline(2, 1, 5, st[4]); g.hline(1, 2, 3, st[3]); g.hline(1, 5, 8, st[1]); g.put(6, 3, st[1]); g.put(3, 3, C.grass[2]);
  });
}

// the little flowers up the slope
function daisy(petal, heart, big) {
  if (!big) {
    return piece(5, 8, (g) => {
      g.vline(2, 4, 4, C.grass[3]); g.put(3, 6, C.grass[2]);
      g.hline(1, 0, 3, petal); g.hline(0, 1, 5, petal); g.hline(0, 2, 5, petal); g.hline(0, 3, 5, petal); g.hline(1, 4, 3, petal);
      g.put(2, 2, heart); g.put(0, 3, mix(petal, 0x000000, 0.14)); g.put(4, 3, mix(petal, 0x000000, 0.14));
    }, 0x2f5a3c);
  }
  return piece(7, 10, (g) => {
    g.vline(3, 6, 4, C.grass[3]); g.put(4, 8, C.grass[2]); g.put(2, 7, C.grass[4]);
    g.rect(2, 0, 3, 7, petal); g.rect(0, 2, 7, 3, petal); g.rect(1, 1, 5, 5, petal);
    g.put(1, 1, mix(petal, 0x000000, 0.14)); g.put(5, 5, mix(petal, 0x000000, 0.14)); g.put(1, 5, mix(petal, 0x000000, 0.14));
    g.rect(2, 2, 3, 3, heart); g.put(2, 2, mix(heart, 0xffffff, 0.4));
  }, 0x2f5a3c);
}

// ── the last field: night turning to a gold dusk ──

// a sky in bands with soft steps between them, top to bottom
function bandedSky(colors) {
  const img = new Img(W, H);
  const band = H / colors.length;
  for (let y = 0; y < H; y++) {
    const i = Math.min(colors.length - 1, Math.floor(y / band)), into = y - i * band;
    const next = colors[Math.min(colors.length - 1, i + 1)];
    for (let x = 0; x < W; x++) {
      let c = colors[i];
      if (into >= band - 2 && (x + y) % 2 === 0) c = next;                    // a dithered step into the next band
      if (into >= band - 5 && into < band - 2 && (x + y * 2) % 4 === 0) c = next;
      if (into >= band - 9 && into < band - 5 && (x * 3 + y) % 8 === 0) c = next;
      img.put(x, y, c);
    }
  }
  return img;
}

function moon() {
  const img = new Img(26, 26);
  img.ellipse(13, 13, 12.5, 12.5, 0xc7d6e0); img.ellipse(12.2, 12.2, 11.4, 11.4, 0xdde8ef); img.ellipse(10.6, 10.4, 7.4, 7.2, 0xedf3f6);
  [[8, 9, 2.6, 2.2], [16.5, 15.5, 2.2, 1.8], [14.5, 6.5, 1.5, 1.3], [9.5, 17.5, 1.4, 1.2], [19, 10, 1, 1]]
    .forEach(([x, y, rx, ry]) => { img.ellipse(x, y, rx, ry, 0xc7d6e0); img.ellipse(x + 0.6, y + 0.5, rx * 0.6, ry * 0.6, 0xb3c5d2); });
  return img;
}

// a low sun with its halo breaking up into the sky
function sun() {
  const img = new Img(60, 60);
  for (let y = 0; y < 60; y++) for (let x = 0; x < 60; x++) {
    const d = Math.hypot(x - 29.5, y - 29.5);
    if (d < 12) img.put(x, y, 0xfff3c0);
    else if (d < 17) img.put(x, y, 0xffe29a);
    else if (d < 21 && (x + y) % 2 === 0) img.put(x, y, [255, 214, 138, 200]);
    else if (d < 29 && (x + y * 2) % 4 === 0) img.put(x, y, [255, 201, 120, 150]);
  }
  return img;
}

function duskCloud(len) {
  const img = new Img(len, 13);
  const cx = len / 2;
  img.ellipse(cx, 8, len / 2 - 1, 3.4, 0xe8eef4);
  img.ellipse(cx - len * 0.18, 5.5, len * 0.24, 3, 0xe8eef4); img.ellipse(cx + len * 0.14, 6, len * 0.2, 2.6, 0xe8eef4);
  img.ellipse(cx + len * 0.06, 10.4, len * 0.42, 1.6, 0xc4d0dc);
  return img;
}

// the bough the nest sits on — reaching left from the trunk, thick end at the right
function nestBough() {
  const bark = [0x3f2e22, 0x574032, 0x705343, 0x8a6a55];
  return piece(44, 13, (g) => {
    g.poly([[44, 2], [44, 8], [22, 10], [0, 11], [0, 10], [22, 6]], bark[1]);                 // it droops a little toward its tip
    g.line(2, 10, 43, 3, bark[2]); g.line(20, 10, 43, 8, bark[0]);
    g.line(12, 8, 8, 3, bark[1]); g.line(28, 5, 26, 0, bark[1]); g.put(7, 3, bark[2]);        // twigs
    [[30, 6], [37, 5], [17, 9]].forEach(([x, y]) => g.put(x, y, bark[0]));
  }, 0x241a14);
}

// a small twig bowl, empty now
function nest() {
  const tw = [0x4a3320, 0x6b4d30, 0x8f6b42, 0xb08c5c];
  const rnd = rng(52);
  return piece(16, 8, (g) => {
    g.ellipse(8, 5, 8, 3.6, tw[1]); g.ellipse(8, 3.4, 6.4, 1.8, tw[0]);                       // bowl and its hollow
    for (let i = 0; i < 16; i++) { const x = rnd.int(0, 14), y = rnd.int(3, 7); if (g.alpha(x, y)) g.hline(x, y, rnd.int(2, 3), rnd.chance(0.5) ? tw[2] : tw[3]); }
    g.hline(1, 2, 3, tw[2]); g.hline(12, 2, 3, tw[2]); g.put(0, 3, tw[3]); g.put(15, 3, tw[2]);
    g.line(13, 4, 16, 1, tw[2]); g.line(2, 5, 0, 7, tw[1]);                                   // stray twigs
  }, 0x241a14);
}

// the bird that fell — small and brown, lying still on its side
function birdFallen() {
  const b = [0x4a3a28, 0x6b5135, 0x8a6d49, 0xc9b08a];
  return piece(15, 7, (g) => {
    g.rect(11, 3, 4, 2, b[0]);                                                                // tail
    g.ellipse(7.5, 4, 4.6, 2.8, b[1]); g.ellipse(6.5, 5.2, 3, 1.4, b[3]);                    // body, pale breast
    g.ellipse(9, 3, 3, 1.6, b[0]); g.hline(8, 2, 3, b[2]);                                    // folded wing
    g.ellipse(3, 4, 2.6, 2.4, b[1]); g.ellipse(3.2, 3.2, 1.4, 1, b[2]);                       // head
    g.put(0, 5, 0xd9a441); g.hline(2, 4, 2, 0x17110d);                                        // beak, and its eye closed
    g.put(8, 6, 0xd9a441); g.put(10, 6, 0xd9a441);                                            // its feet
  });
}

// a small handful of turned earth
function graveMound() {
  const d = C.dirt, rnd = rng(8);
  return piece(24, 9, (g) => {
    g.ellipse(12, 9, 12, 8.6, d[1]); g.ellipse(11, 7.4, 9, 5.6, d[2]); g.ellipse(10, 5.4, 5.4, 2.6, d[3]);
    for (let i = 0; i < 12; i++) { const x = rnd.int(2, 21), y = rnd.int(3, 8); if (g.alpha(x, y)) g.put(x, y, rnd.chance(0.5) ? d[0] : d[3]); }
    g.ellipse(18, 7.4, 1.6, 1.2, C.stone[2]); g.put(17, 7, C.stone[3]);
  }, 0x2b221b);
}

// the old fire ring, cold: a patch of ash and char with a few small stones
// around it — kept low and to the sides, so the wood is what you see
function firePit() {
  const st = C.stone;
  return piece(40, 7, (g) => {
    g.ellipse(20, 5, 15, 2.4, 0x2b2420); g.ellipse(19, 4.6, 10, 1.4, 0x4a4440);               // scorched earth, old ash
    [[12, 4], [17, 5], [23, 4], [27, 5], [20, 4], [15, 6], [25, 6]].forEach(([x, y]) => g.put(x, y, 0x8f8a84));
    g.line(13, 5, 17, 4, 0x17110d); g.line(23, 6, 27, 5, 0x17110d);                            // charred stick ends
    [[13, 1.6], [20, 1.2], [27, 1.6]].forEach(([x, y]) => { g.ellipse(x, y + 1, 2.2, 1.5, st[1]); g.hline(Math.round(x - 1), Math.round(y), 2, st[2]); });
    [[2.5, 4.4, 2.4, 2], [7, 5.2, 2.2, 1.6], [33, 5.2, 2.2, 1.6], [37.5, 4.4, 2.4, 2]].forEach(([x, y, rx, ry]) => {
      g.ellipse(x, y, rx, ry, st[2]); g.hline(Math.round(x - 1), Math.round(y - 1), 2, st[4]); g.hline(Math.round(x - 1), 6, 3, st[1]);
    });
  }, st[0]);
}

// the wood you lay: split logs crossed over one another, their pale cut ends showing
function fireLogs() {
  const t = C.timber, bark = [t[1], t[3], t[4], 0x86644c];
  return piece(30, 13, (g) => {
    // one log: its body, a lit top edge, a dark underside, and the sawn end
    const log = (pts, lit, under, end) => {
      g.poly(pts, bark[1]); g.line(...lit, bark[3]); g.line(...under, C.ink);
      g.ellipse(end[0], end[1], 1.9, 2.1, C.cut[2]); g.put(Math.round(end[0]), Math.round(end[1]), C.cut[0]); g.put(Math.round(end[0]) - 1, Math.round(end[1]) - 1, C.cut[3]);
    };
    log([[3, 3], [28, 2], [28, 6], [3, 7]], [4, 3, 27, 2], [4, 7, 27, 6], [27.5, 4]);            // lying across the back
    log([[0, 9], [2, 13], [21, 5], [19, 1]], [1, 9, 19, 2], [3, 13, 21, 5], [19.6, 3.2]);        // crossed over it from the left
    log([[30, 9], [28, 13], [9, 5], [11, 1]], [29, 9, 11, 2], [27, 13, 9, 5], [10.4, 3.2]);      // and from the right
    [[6, 8], [10, 6], [22, 7], [25, 9], [15, 4]].forEach(([x, y]) => g.put(x, y, bark[0]));     // bark
    log([[8, 9], [23, 9], [23, 13], [8, 13]], [9, 9, 22, 9], [9, 12, 22, 12], [9, 11]);          // a short one in front
    g.put(14, 10, bark[0]); g.put(18, 11, bark[0]);
  });
}

// the campfire's flame: taller and fuller than a torch's, in four licks
function campfire() {
  const f = C.fire;
  const one = (lean, tall, side) => piece(16, 22, (g) => {
    const tip = 8 + lean, top = 21 - tall;
    g.poly([[1, 21], [15, 21], [15, 15], [tip + 2, top + 5], [tip, top], [tip - 1, top + 6], [1, 15]], f[1]);
    g.ellipse(8, 17, 7.4, 4.6, f[1]);
    g.poly([[3 + side, 12], [5 + side, 6], [6 + side, 13]], f[1]);                            // a second tongue
    g.poly([[4, 21], [12, 21], [12, 17], [tip + 1, top + 8], [tip, top + 5], [4, 17]], f[2]);
    g.ellipse(8, 18.4, 3.8, 3, f[2]);
    g.poly([[6, 21], [10, 21], [tip, top + 11]], f[3]); g.ellipse(8, 19.4, 2, 1.8, f[3]);      // the white heart
    g.put(tip, top, f[0]); g.put(1, 15, f[0]); g.put(14, 15, f[0]);
  }, f[0]);
  return sheet([one(0, 19, 0), one(1, 17, 1), one(-1, 21, 0), one(0, 18, 7)], 18, 24);
}

function stick() {
  return piece(10, 3, (g) => { g.rect(0, 1, 10, 2, C.timber[3]); g.hline(0, 1, 10, C.timber[4]); g.rect(3, 0, 2, 1, C.timber[2]); });
}

// ── assemble ──
// ── assemble ──

export function buildAll() {
  const rnd = rng(3);
  const sprites = {
    sky: sky(),
    'cloud-a': cloud(60, [0xdcebea, 0xb9d3d8]), 'cloud-b': cloud(46, [0xd2e5e8, 0xa9c8d2], 1),
    'cloud-c': cloud(70, [0xe9f0e2, 0xcadccf], 1), 'cloud-d': cloud(48, [0xeef2e0, 0xd5e2cc]),
    ...layers(),
    ground: ground(),
    fringe: fringe(),
    // trees along the road
    'spruce-a': spruce(74, 150, rnd), 'spruce-b': spruce(54, 104, rnd), 'spruce-c': spruce(32, 58, rnd),
    'pine-a': scotsPine(64, 172, rnd), 'birch-a': birch(56, 140, rnd), 'birch-b': birch(46, 112, rnd),
    'oak-a': oak(120, 132, rnd),
    'bush-a': bush(24, 15, rnd), 'bush-b': bush(30, 18, rnd, { berries: 0xb5334a }),
    'tuft-a': tuft(7, 6, 1), 'tuft-b': tuft(10, 9, 2), 'tuft-c': tuft(13, 12, 3),
    'flower-white': flower(0xf7f4ee), 'flower-yellow': flower(0xffe27a, 0xe8a02c), 'flower-pink': flower(0xf0b6c9),
    fern: fern(), pebble: pebble(), stump: stump(),
    // the first stretch
    carrot: carrot(), 'mound-a': mound(1), 'mound-b': mound(2),
    pond: pond(),
    'fox-log': foxLog(), 'fox-cub': foxCub(false), 'fox-cub-sit': foxCub(true), 'fox-eyes': foxEyes(),
    bread: bread(),
    ...icons(),
    // the horse's stretch, the crossing and the thorns
    'tallgrass-a': tallGrass(11), 'tallgrass-b': tallGrass(12), 'tallgrass-c': tallGrass(13),
    'tallgrass-low-a': tallGrass(14, 27), 'tallgrass-low-b': tallGrass(15, 27),
    'bramble-a': bramble(21), 'bramble-b': bramble(22), 'bramble-c': bramble(23, { canes: 6 }),
    'bramble-low': bramble(24, { w: 40, h: 14, canes: 4, low: true }),
    'stone-a': steppingStone(31), 'stone-b': steppingStone(32), 'stone-c': steppingStone(33),
    water: water(), torch: torch(), flame: flame(),
    // the animals (sprite sheets — frame sizes are in tools/animals.mjs)
    horse: horse('chestnut'), 'horse-grey': horse('grey'), 'horse-dark': horse('dark'), foal: foal(),
    cat: cat(), rabbit: rabbit(), bird: bird(), doe: doe(), 'doe-far': doeFar(), fawn: fawn(), stag: stag(), squirrel: squirrel(),
    // the fox that goes through the ice on Hjalmar's road, and the bullfinches in his storm
    fox: fox(), bullfinch: bullfinch(false), 'bullfinch-hen': bullfinch(true),
    // the old blind badger, the one that doesn't run from him
    badger: badger(),
    // who else is about on the road
    tit: tit(), 'butterfly-a': butterfly(0xf6efdd, 0xb9a98c), 'butterfly-b': butterfly(0xe9a13f, 0x7a4520),
    'butterfly-c': butterfly(0x8fb4dd, 0x4d6c9c), frog: frog(),
    // the moose, and the young spruce you hide from it in
    moose: moose(), thicket: thicket(),
    duck: duck(), duckling: duckling(), 'fallen-log': fallenLog(), turtle: turtle(), bee: bee(),
    // the trout left behind by the high water, and its puddle
    fish: fish(), puddle: puddle(),
    // the owls' tree, the handcart you push under it, and the stone for its wheel
    'owl-tree': owlTree(), owlet: owlet(), tawny: tawny(), handcart: handcart(), 'cart-wheel': cartWheel(), 'wedge-stone': wedgeStone(),
    windfall: windfall(), 'trunk-long': longTrunk(),
    // the boardwalk over the bog
    bog: bog(), 'bog-post': bogPost(), 'plank-rotten': rottenPlank(),
    // the stone stair's four steps (sizes: world/stoneStair.js)
    'ledge-1': ledge(49, 22, 61), 'ledge-2': ledge(49, 42, 62), 'ledge-3': ledge(49, 62, 63), 'ledge-4': ledge(39, 82, 64),
    plank: plank(), trestle: trestle(),
    'daisy-tall': tallDaisy(), 'daisy-tall-yellow': tallDaisy(0xffe27a, 0xe8a02c),
    'bee-pet': petTheBee(),
    mud: mud(), dish: dish(),
    acorn: acorn(), 'icon-acorn': acorn(), 'oak-old': oldOak(), snag: snag(),
    // the mushroom hill
    hill: hill(), mushroom: mushroom(), boulder: boulder(),
    'daisy-white': daisy(0xf7f4ee, 0xffd23f, true), 'daisy-yellow': daisy(0xffe27a, 0xe8a02c, true),
    'daisy-white-small': daisy(0xf7f4ee, 0xffd23f, false), 'daisy-yellow-small': daisy(0xffe27a, 0xe8a02c, false),
    // the last field (the scene tints all of this from cold night to warm dusk)
    'dusk-cold': bandedSky([0x0d1220, 0x121a2b, 0x1a2637, 0x243343, 0x314351, 0x415560, 0x546a70, 0x6b8286]),
    'dusk-warm': bandedSky([0x2b1a30, 0x46243a, 0x6b3343, 0x94494b, 0xbd6a4e, 0xdd8f56, 0xf2b368, 0xffd98c]),
    moon: moon(), sun: sun(), 'dusk-cloud-a': duskCloud(64), 'dusk-cloud-b': duskCloud(88),
    'oak-b': oak(132, 152, rnd), 'bare-a': bareTree(56, 96, rnd), 'bare-b': bareTree(48, 80, rnd),
    'nest-bough': nestBough(), nest: nest(), 'bird-fallen': birdFallen(), 'grave-mound': graveMound(),
    'fire-pit': firePit(), 'fire-logs': fireLogs(),
    campfire: campfire(), stick: stick()
  };
  return sprites;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public/assets/woods');
  fs.mkdirSync(out, { recursive: true });
  const sprites = buildAll();
  Object.entries(sprites).forEach(([name, img]) => img.save(path.join(out, `${name}.png`)));
  console.log(`wrote ${Object.keys(sprites).length} images to ${out}`);
}
