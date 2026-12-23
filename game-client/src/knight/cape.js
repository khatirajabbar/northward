// His cape, spread over the birds in the storm: drawn in his own pixels
// (shown at his size), the way his sheets draw it, black and torn at the hem.
// He's sitting down in the snow (his sheets' "sit-out" frame), and the cape
// comes round from his back, over his shoulders and out along his arm to the
// snow past his feet, like a tent. The wind's on his back, and whatever is in
// under it is out of the wind.
//
// The drawing is a list of pixels in the same places as his frame (and a
// little past its front edge, where the cape comes down to the snow), so it's
// laid exactly over him and flips with him. It's plain code with no Phaser in
// it, so the art tools can draw it too.

const ARMOUR = ['#160a0d', '#3d0a12', '#64121b', '#861a24', '#b8303a', '#e8685f'];   // his armour, dark → light
const CLOTH = ['#08070a', '#140f16', '#1c131e', '#2a2130', '#3a3142'];               // the cape, dark → light
export const SNOW_ON = '#eef3f8';

export const PAD = 24;                   // the drawing is his 64px frame with this much more either side
export const SIZE = [64 + PAD * 2, 64];

// fill a polygon, points as [[x, y], ...], through put(x, y)
function poly(put, points, colour) {
  const ys = points.map((p) => p[1]);
  for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
    const hits = [];
    for (let i = 0; i < points.length; i++) {
      const [xa, ya] = points[i], [xb, yb] = points[(i + 1) % points.length];
      const yc = y + 0.5;
      if ((ya <= yc && yb > yc) || (yb <= yc && ya > yc)) hits.push(xa + ((yc - ya) / (yb - ya)) * (xb - xa));
    }
    hits.sort((a, b) => a - b);
    for (let i = 0; i + 1 < hits.length; i += 2) {
      for (let x = Math.ceil(hits[i] - 0.5); x <= Math.floor(hits[i + 1] - 0.5); x++) put(x, y, colour);
    }
  }
}

// `put(x, y, colour)` in his frame's pixels, facing right (as his sheets
// are). It goes over him: the cape pulled round from his back, over his
// shoulders, and held out in front of him on his arm, down to the snow past
// the birds, so that they're sitting in under it as if it were a tent; open
// on this side, so you can see them in there. `part`: 'front', what's over
// them, or 'inside', the dark of it behind them. `spread`: 0 … 1, the cape
// coming round and out over them. `snow`: 0 … 1, how much has settled on it
const REACH = 82;                                    // how far out in front of him it comes down to the snow
const OPEN = [[43, 62], [44, 54], [47, 50], [52, 48], [60, 47.5], [67, 49], [73, 53], [77, 58], [78, 62]];   // the way in, on this side
export function drawCape(put, { part = 'front', spread = 1, snow = 0 } = {}) {
  const at = (x, y, c) => put(x + PAD, y, c);
  const cells = new Map();
  const mark = (x, y, c) => { cells.set(`${x},${y}`, c); };
  const has = (x, y) => cells.has(`${x},${y}`);
  const top = (x) => { for (let y = 30; y < 64; y++) if (has(x, y)) return y; return -1; };
  // (as it comes round, everything in front of his chest is nearer to him, and lower)
  const out = ([x, y]) => (x <= 42 ? [x, y] : [42 + (x - 42) * spread, 61 - (61 - y) * (0.55 + 0.45 * spread)]);
  // the line along the top of it: up his back, over his shoulders, out along
  // his arm, and down to the snow
  const line = [[16, 52], [17, 49], [20, 46], [24, 44.6], [30, 43.6], [36, 43], [42, 42.4], [50, 41.6], [58, 41.4], [64, 42.6], [70, 46], [75, 50.5], [79, 55.5], [REACH, 61]].map(out);
  if (part === 'inside') {
    poly(at, [...line.slice(5), out([REACH - 1, 62]), [36, 62]], CLOTH[0]);
    return;
  }
  poly(mark, [...line, out([REACH, 62]), [14, 62], [14.5, 57]], CLOTH[2]);
  const reach = Math.floor(out([REACH, 61])[0]);
  // the light along the top of it, and its folds, hanging from his shoulders and his arm
  for (let x = 14; x <= reach; x++) {
    const y = top(x);
    if (y < 0) continue;
    mark(x, y, CLOTH[4]);
    if (has(x, y + 1)) mark(x, y + 1, CLOTH[3]);
  }
  [[22, 47, 21, 61], [29, 46, 28, 61], [36, 45, 38, 61], [61, 43, 66, 50], [68, 46, 76, 58], [74, 51, 80, 61]].forEach(([x0, y0, x1, y1]) => {
    const [a0, b0] = out([x0, y0]), [a1, b1] = out([x1, y1]);
    for (let y = Math.round(b0); y <= b1; y++) {
      const x = Math.round(a0 + (a1 - a0) * (y - b0) / Math.max(1, b1 - b0));
      if (cells.get(`${x},${y}`) === CLOTH[2]) mark(x, y, CLOTH[1]);
      if (cells.get(`${x + 1},${y}`) === CLOTH[2]) mark(x + 1, y, CLOTH[3]);
    }
  });
  // the way in: cut out of it, its edge catching a little light, torn along it
  const open = new Set();
  if (spread > 0.35) poly((x, y) => open.add(`${x},${y}`), OPEN.map(out), 0);
  open.forEach((k) => cells.delete(k));
  open.forEach((k) => {
    const [x, y] = k.split(',').map(Number);
    if (has(x, y - 1) && !open.has(`${x},${y - 1}`)) {
      mark(x, y - 1, CLOTH[3]);
      if ((x * 5) % 7 < 2) mark(x, y, CLOTH[1]);
    }
  });
  // his hand, holding it out at the end of his arm
  const [hx, hy] = out([59, 42]).map(Math.round);
  [[0, 0, ARMOUR[4]], [1, 0, ARMOUR[5]], [2, 0, ARMOUR[4]], [-1, 1, ARMOUR[3]], [0, 1, ARMOUR[4]], [1, 1, ARMOUR[4]], [2, 1, ARMOUR[3]],
    [3, 1, ARMOUR[2]], [0, 2, ARMOUR[2]], [1, 2, ARMOUR[2]], [2, 2, ARMOUR[1]]].forEach(([dx, dy, c]) => mark(hx + dx, hy + dy, c));
  // snow, settling along the top of it
  if (snow > 0) {
    for (let x = 14; x <= reach; x++) {
      const y = top(x);
      if (y < 0) continue;
      if (((x * 7) % 10) / 10 < snow) mark(x, y - 1, SNOW_ON);
      if (snow > 0.6 && ((x * 13) % 10) / 10 < snow - 0.5) mark(x, y - 2, SNOW_ON);
    }
  }
  // outlined in his outline's dark
  const edge = [];
  cells.forEach((c, k) => {
    const [x, y] = k.split(',').map(Number);
    [[1, 0], [-1, 0], [0, -1]].forEach(([dx, dy]) => { if (!has(x + dx, y + dy) && !open.has(`${x + dx},${y + dy}`)) edge.push([x + dx, y + dy]); });
  });
  edge.forEach(([x, y]) => at(x, y, ARMOUR[0]));
  cells.forEach((c, k) => { const [x, y] = k.split(',').map(Number); at(x, y, c); });
  // and the snow drifted up over its hem, along the ground
  for (let x = 13; x <= reach + 2; x++) {
    if (open.has(`${x},60`)) continue;
    const deep = 1 + Math.round(0.8 + Math.sin(x * 0.7) * 0.8 + snow * 1.2);
    for (let y = 63 - deep; y < 63; y++) at(x, y, y === 63 - deep ? SNOW_ON : '#dfe8f0');
  }
}

// ── as pictures, for the scene ──

export const SPREAD = [0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1];     // the cape coming round over them, a step at a time
export const SNOWED = [0.25, 0.5, 0.75, 1];                     // and then the snow on it, as the storm goes on

function canvasTexture(scene, key, [w, h], draw) {
  if (scene.textures.exists(key)) return key;
  const canvas = scene.textures.createCanvas(key, w, h);
  const c = canvas.getContext();
  draw((x, y, colour) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    c.fillStyle = colour;
    c.fillRect(x, y, 1, 1);
  });
  canvas.refresh();
  return key;
}

// 'knight-cape-0' … : the cape spreading (SPREAD); 'knight-cape-in-0' … : the dark inside it, behind the birds; 'knight-cape-snow-0' … : spread, under snow (SNOWED)
export function capeTextures(scene) {
  SPREAD.forEach((spread, i) => canvasTexture(scene, `knight-cape-${i}`, SIZE, (put) => drawCape(put, { spread })));
  SPREAD.forEach((spread, i) => canvasTexture(scene, `knight-cape-in-${i}`, SIZE, (put) => drawCape(put, { spread, part: 'inside' })));
  SNOWED.forEach((snow, i) => canvasTexture(scene, `knight-cape-snow-${i}`, SIZE, (put) => drawCape(put, { snow })));
}

// the snow that settles on him as he sits there: along the top of his helm and
// its crest (the rest of him is under the cape, and the snow on his feather
// moves with it: knight/windblown.js). From his own frame, so it's exactly
// where he is: `key`, a sheet, `frame`, which of it
export function snowOnHim(scene, key, frame) {
  const out = `${key}-${frame}-snowed`;
  if (scene.textures.exists(out)) return out;
  const f = scene.textures.getFrame(key, frame);
  const look = document.createElement('canvas');
  look.width = f.width; look.height = f.height;
  const lc = look.getContext('2d');
  lc.drawImage(f.source.image, f.cutX, f.cutY, f.width, f.height, 0, 0, f.width, f.height);
  const d = lc.getImageData(0, 0, f.width, f.height).data;
  const solid = (x, y) => x >= 0 && y >= 0 && x < f.width && y < f.height && d[(y * f.width + x) * 4 + 3] > 20;
  return canvasTexture(scene, out, [f.width, f.height], (put) => {
    for (let x = 0; x < f.width; x++) {
      for (let y = 0; y < 44; y++) {
        if (!solid(x, y) || solid(x, y - 1)) continue;
        put(x, y, SNOW_ON);                                         // the top of him: snow on it
        if (solid(x, y + 1) && solid(x - 1, y) && solid(x + 1, y) && x % 3 !== 1) put(x, y + 1, '#d6e2ee');
      }
    }
  });
}
