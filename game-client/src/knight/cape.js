// His cape, spread over the birds in the storm: drawn in his own pixels
// (shown at his size), the way his sheets draw it, black and torn at the hem.
// He's sitting down in the snow (his sheets' "sit-out" frame), and the cape
// comes round from his back, over his shoulders, down his front and out over
// his lap to the snow past his feet: a low mound over him, his hand at the
// front holding it down round them. The wind's on his back, and whatever is
// in under the front edge of it is out of the wind.
//
// The drawing is a list of pixels in the same places as his frame (and a
// little past its front edge, where the cape comes down to the snow), so it's
// laid exactly over him and flips with him. It's plain code with no Phaser in
// it, so the art tools can draw it too.

const ARMOUR = ['#160a0d', '#3d0a12', '#64121b', '#861a24', '#b8303a', '#e8685f'];   // his armour, dark → light
const CLOTH = ['#08070a', '#140f16', '#1c131e', '#2a2130', '#3a3142'];               // the cape, dark → light
export const SNOW_ON = '#eef3f8';

export const PAD = 16;                   // the drawing is his 64px frame with this much more either side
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
// shoulders and down his front, and out over his lap and his legs to the
// snow past his feet, his hand at the front holding it round them: whatever
// is in under the front of it is out of the wind. `spread`: 0 … 1, the cape
// coming round and down over them. `snow`: 0 … 1, how much has settled on it
export function drawCape(put, { spread = 1, snow = 0 } = {}) {
  const at = (x, y, c) => put(x + PAD, y, c);
  const cells = new Map();
  const mark = (x, y, c) => { cells.set(`${x},${y}`, c); };
  const has = (x, y) => cells.has(`${x},${y}`);
  const top = (x) => { for (let y = 30; y < 64; y++) if (has(x, y)) return y; return -1; };
  // the line along the top of it: over his shoulders, down his front, over his
  // knees and down to the snow in front of him (coming round as it spreads)
  const reach = 47 + 23 * spread;                    // how far out in front it comes down
  const line = [[16, 52], [17, 49], [20, 46], [24, 44.6], [30, 44], [36, 44], [41, 45], [45, 47]];
  const out = [[49, 50], [54, 52], [59, 54], [63, 56], [66, 58], [69, 60.5]];
  out.forEach(([x, y]) => {
    const t = (x - 45) / (69 - 45);
    line.push([45 + (reach - 45) * t, 47 + (y - 47) * Math.min(1, spread * 1.4)]);
  });
  poly(mark, [...line, [reach + 1, 61], [14, 61], [14.5, 57]], CLOTH[2]);
  // the light along the top of it, and its folds
  for (let x = 14; x <= reach + 1; x++) {
    const y = top(x);
    if (y < 0) continue;
    mark(x, y, CLOTH[4]);
    if (has(x, y + 1)) mark(x, y + 1, CLOTH[3]);
  }
  [[22, 47, 21, 60], [29, 46, 28, 60], [36, 46, 37, 60], [44, 49, 46, 60], [53, 53, 55, 60]].forEach(([x0, y0, x1, y1]) => {
    for (let y = y0; y <= y1; y++) {
      const x = Math.round(x0 + (x1 - x0) * (y - y0) / (y1 - y0));
      if (cells.get(`${x},${y}`) === CLOTH[2]) mark(x, y, CLOTH[1]);
      if (cells.get(`${x + 1},${y}`) === CLOTH[2]) mark(x + 1, y, CLOTH[3]);
    }
  });
  // the torn hem, along the snow
  for (let x = 15; x <= reach; x++) if ((x * 5) % 7 < 2) cells.delete(`${x},61`);
  // his hand, at the front, round it
  const hx = Math.round(45 + (reach - 45) * 0.42), hy = top(hx) + 1;
  [[0, 0, ARMOUR[4]], [1, 0, ARMOUR[5]], [2, 0, ARMOUR[4]], [-1, 1, ARMOUR[3]], [0, 1, ARMOUR[4]], [1, 1, ARMOUR[3]],
    [2, 1, ARMOUR[2]], [0, 2, ARMOUR[2]], [1, 2, ARMOUR[1]]].forEach(([dx, dy, c]) => mark(hx + dx, hy + dy, c));
  // snow, settling along the top of it
  if (snow > 0) {
    for (let x = 14; x <= reach + 1; x++) {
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
    [[1, 0], [-1, 0], [0, -1]].forEach(([dx, dy]) => { if (!has(x + dx, y + dy)) edge.push([x + dx, y + dy]); });
  });
  edge.forEach(([x, y]) => at(x, y, ARMOUR[0]));
  cells.forEach((c, k) => { const [x, y] = k.split(',').map(Number); at(x, y, c); });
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

// 'knight-cape-0' … : the cape spreading (SPREAD); 'knight-cape-snow-0' … : spread, under snow (SNOWED)
export function capeTextures(scene) {
  SPREAD.forEach((spread, i) => canvasTexture(scene, `knight-cape-${i}`, SIZE, (put) => drawCape(put, { spread })));
  SNOWED.forEach((snow, i) => canvasTexture(scene, `knight-cape-snow-${i}`, SIZE, (put) => drawCape(put, { snow })));
}

// the snow that settles on him as he sits there: along the top of his helm,
// its crest and its plume (the rest of him is under the cape). From his own
// frame, so it's exactly where he is: `key`, a sheet, `frame`, which of it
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
