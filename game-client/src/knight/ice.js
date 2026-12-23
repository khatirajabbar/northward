// The ice, for Hjalmar's road: a frozen brook across the road, the way the
// game shows its ground (the snow below his feet is the ground going off
// toward you): a strip of ice between its snowy banks, bluer than the snow,
// streaked where the wind's blown snow over it, and broken open in one place
// near the top, where the fox went through; the snow at the ends of its banks;
// the long dead branch he reaches out to it with; and his old greatsword, drawn
// as it is on his back (the same dark blade with its gold edge, the guard, the
// pommel), so it's the same sword he leaves standing in the snow. The brook and
// the branch are in the forest's art pixels (shown at 2x); the sword in his
// (shown at his size).

const BLADE = ['#0d0c10', '#1c1b23', '#2c2a35', '#b8892e', '#e0b85a'];   // as in his sheets: dark steel, gold

// `key`: the brook, `w` x `h` art pixels, its top edge level with the top of the
// snowfield. `hole`: [from, to] across, `rows`: [from, to] down, where it's
// broken open. `offset`: where the snowfield's pattern is at its left edge, so
// the banks are the same snow as the field either side
export function brookTexture(scene, key, w, h, { hole: [h0, h1], rows: [v0, v1], offset = 0 }) {
  if (scene.textures.exists(key)) return key;
  const canvas = scene.textures.createCanvas(key, w, h);
  const c = canvas.getContext();
  const px = (x, y, colour) => { c.fillStyle = colour; c.fillRect(x, y, 1, 1); };
  const field = scene.textures.get('knight-snowfield').getSourceImage();
  for (let x = -(offset % field.width); x < w; x += field.width) {
    for (let y = 0; y < h; y += field.height) c.drawImage(field, x, y);
  }
  // the hole: a broken oval, ragged all round
  const cx = (h0 + h1 - 1) / 2, cy = (v0 + v1 - 1) / 2, rx = (h1 - h0) / 2, ry = (v1 - v0) / 2;
  const jag = [0, 0.6, -0.4, 0.5, 0, -0.6, 0.3, 0.7, -0.3, 0, 0.5, -0.5, 0.2, 0.6, -0.2, 0, 0.4, -0.4];
  const inHole = (x, y) => {
    const t = (x - cx) / (rx + 0.3);
    if (Math.abs(t) >= 1) return false;
    return Math.abs(y - cy) < ry * Math.sqrt(1 - t * t) + jag[((x % jag.length) + jag.length) % jag.length] * 0.8;
  };
  // long cracks running across it from the hole, and streaks of snow along it
  const cracks = [[4, cy + 3, 0.42, 26], [w - 6, cy + 1, -0.55, 22], [cx + 3, cy + ry + 1, 1.7, 16]].map(([x0, y0, slope, length]) => {
    const cells = new Set();
    if (Math.abs(slope) > 1) for (let i = 0; i < length; i++) cells.add(`${Math.round(x0 + i / slope + Math.sin(i * 0.9) * 0.8)},${Math.round(y0 + i)}`);
    else for (let i = 0; i < length; i++) cells.add(`${Math.round(x0 + i * Math.sign(slope))},${Math.round(y0 + i * Math.abs(slope) + Math.sin(i * 0.7) * 0.9)}`);
    return cells;
  });
  const crack = (x, y) => cracks.some((cells) => cells.has(`${x},${y}`));
  const streaks = [[9, 1, 8], [44, 3, 6], [15, 15, 9], [40, 18, 10], [22, 23, 7], [46, 27, 6], [12, 29, 8]];
  const blown = (x, y) => streaks.some(([sx, sy, len]) => Math.abs(x - sx) < len && Math.abs(y - sy - Math.sin(x * 0.4 + sy) * 0.6) < 1.1 - Math.abs(x - sx) / len);
  for (let y = 0; y < h; y++) {
    // its banks wander a little, the snow coming out over the ice and back
    const left = 2 + Math.round(Math.sin(y * 0.55) * 1.2 + Math.sin(y * 0.21 + 1));
    const right = w - 3 - Math.round(Math.sin(y * 0.47 + 2) * 1.2 + Math.sin(y * 0.17));
    for (let x = left; x <= right; x++) {
      let colour;
      if (x === left || x === right) colour = '#93aac0';                       // the ice's edge, in the shadow of the bank
      else if (inHole(x, y)) {
        // the broken far edge of it, its thickness lit by the moon; the water, darker nearer
        colour = !inHole(x, y - 1) ? '#86a9c4' : y > cy + 0.5 ? '#0f233a' : '#17304b';
      } else if (inHole(x, y - 1)) colour = '#eef5fa';                        // its near edge, catching the light
      else if (crack(x, y)) colour = '#dcebf5';                               // an old crack in it, white
      else if (crack(x, y - 1)) colour = '#8fabc3';                           // and dark under its edge
      else if (blown(x, y)) colour = '#d5e2ed';                               // snow blown over it, lying in long streaks
      else if (blown(x, y - 1) || blown(x + 2, y)) colour = '#bfd2e2';        // thinner at their edges
      else colour = y < 2 ? '#bed2e2' : '#b0c7da';                             // the ice: the far end of it catching more sky
      px(x, y, colour);
    }
    px(left - 1, y, '#f3f7fb');                                                 // a lip of fresh snow along each bank
    px(right + 1, y, '#f3f7fb');
  }
  // the moon on the water in it, and broken bits of ice afloat
  for (let x = Math.ceil(cx - rx * 0.5); x < cx + rx * 0.3; x += 2) if (inHole(x, Math.round(cy)) && inHole(x, Math.round(cy) - 1)) px(x, Math.round(cy), '#3d6283');
  [[h0 + 2, Math.round(cy) + 1], [h1 - 4, Math.round(cy)]].forEach(([x, y]) => {
    if (inHole(x, y) && inHole(x + 1, y)) { px(x, y, '#c9dcea'); px(x + 1, y, '#a9c3d8'); }
  });
  canvas.refresh();
  return key;
}

// the snow at the end of the bank, coming to a lip and down onto the ice (the
// near bank; flipped for the far one)
export function bankTexture(scene) {
  if (scene.textures.exists('knight-bank')) return;
  // (as tall as the blanket's edge, down to where the ice starts, and a little onto it)
  const W = 12, H = 7;
  const canvas = scene.textures.createCanvas('knight-bank', W, H);
  const c = canvas.getContext();
  const px = (x, y, colour) => { c.fillStyle = colour; c.fillRect(x, y, 1, 1); };
  const tops = [1, 0, 0, 1, 0, 0, 1, 1, 2, 3, 5, 6];
  for (let x = 0; x < W; x++) {
    for (let y = tops[x]; y < (x < 9 ? 6 : H); y++) {
      const slope = x > 6 && (x === W - 1 || tops[x + 1] > y);      // the face of the lip, in its own shadow
      px(x, y, y === tops[x] ? '#f6f9fc' : slope ? '#c9d7e5' : '#e3ebf3');
    }
  }
  canvas.refresh();
}

// his sword, pommel up: 'knight-sword', and as it's stood in the snow all
// this while, with snow on its pommel and along its guard: 'knight-sword-snowy';
// and in the morning sun, the snow on its guard slid off: 'knight-sword-capped'
export const SWORD_LENGTH = 46;
export function swordTextures(scene) {
  const W = 10, H = SWORD_LENGTH;
  [['knight-sword', false, false], ['knight-sword-snowy', true, true], ['knight-sword-capped', true, false]].forEach(([key, cap, guard]) => {
    if (scene.textures.exists(key)) return;
    const canvas = scene.textures.createCanvas(key, W, H);
    const c = canvas.getContext();
    const px = (x, y, colour) => { c.fillStyle = colour; c.fillRect(x, y, 1, 1); };
    // the pommel
    px(4, 1, BLADE[4]); px(5, 1, BLADE[4]); px(4, 2, BLADE[3]); px(5, 2, BLADE[4]);
    // the grip, bound in dark leather
    for (let y = 3; y <= 8; y++) { px(4, y, BLADE[1]); px(5, y, y % 2 ? BLADE[2] : BLADE[1]); }
    // the guard
    for (let x = 1; x <= 8; x++) {
      px(x, 9, x === 1 || x === 8 ? BLADE[4] : BLADE[3]);
      px(x, 10, x === 1 || x === 8 ? BLADE[3] : '#8a6420');
    }
    // the blade: its gold edge, the dark steel, narrowing to the point
    for (let y = 11; y < H; y++) {
      const left = H - 1 - y;
      if (left >= 3) { px(3, y, BLADE[3]); px(6, y, BLADE[2]); }
      px(4, y, BLADE[1]);
      if (left >= 1) px(5, y, left >= 3 ? BLADE[1] : BLADE[2]);
    }
    px(5, 14, '#8e8aa0'); px(5, 15, '#5d5a6c');                       // the moon on the steel, just under the guard
    if (cap) {                                                        // in the morning: the sun behind it, all down its edges
      for (let y = 11; y < H - 3; y++) { px(3, y, '#ffd98c'); px(6, y, y % 5 ? '#f0b868' : '#ffe6b0'); px(4, y, '#5a4650'); px(5, y, '#3a2e3a'); }
      for (let x = 1; x <= 8; x++) px(x, 9, '#ffe3a1');
      px(4, 1, '#fff0c4'); px(5, 1, '#ffe3a1');
    }
    if (cap) { px(4, 0, '#f2f6fa'); px(5, 0, '#f2f6fa'); }
    if (guard) {
      [1, 2, 3, 6, 7, 8].forEach((x) => px(x, 8, '#eef3f8'));
      px(3, 11, '#e6edf4');
    }
    canvas.refresh();
  });
}

// a long dead branch, grey with age, snapped off a tree in some storm, snow
// lying along it: 'knight-branch' (the forest's pixels, shown at 2x). Its
// thick broken end on the left, thinning to a forked tip on the right
export const BRANCH_LENGTH = 52;
export function branchTexture(scene) {
  if (scene.textures.exists('knight-branch')) return;
  const W = BRANCH_LENGTH, H = 9;
  const canvas = scene.textures.createCanvas('knight-branch', W, H);
  const c = canvas.getContext();
  const px = (x, y, colour) => { c.fillStyle = colour; c.fillRect(x, y, 1, 1); };
  const DARK = '#352d27', MID = '#574b42', LIT = '#7d6e61', SNOW = '#eef3f8';
  const mid = (x) => 5 + Math.round(Math.sin(x * 0.16 + 0.5) * 0.9);         // its line wanders a little
  for (let x = 0; x < W; x++) {
    const y = mid(x), thick = x < 16 ? 3 : x < 38 ? 2 : 1;
    const top = y - (thick === 3 ? 1 : thick === 2 ? 1 : 0);
    for (let k = 0; k < thick; k++) px(x, top + k, k === 0 ? LIT : k === thick - 1 ? DARK : MID);
    if (x < 44 && x > 1 && (x * 7) % 11 < 5) px(x, top - 1, SNOW);          // snow along it, in patches
  }
  // its broken end, splintered
  px(0, mid(0) - 2, MID); px(1, mid(1) + 2, DARK);
  // twigs: up, down, and a fork at the tip
  const twig = (x, steps) => { let [cx, cy] = [x, mid(x) - 1]; steps.forEach(([dx, dy]) => { cx += dx; cy += dy; px(cx, cy, MID); }); };
  twig(14, [[1, -1], [1, -1], [1, -1]]);
  twig(27, [[1, 2], [1, 1]]);
  twig(36, [[1, -1], [1, -1], [1, 0]]);
  twig(49, [[1, -1], [1, -1]]);
  px(17, mid(17) - 5, SNOW);
  canvas.refresh();
}
