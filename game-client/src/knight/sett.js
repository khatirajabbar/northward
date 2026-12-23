// The old badger's home, for Hjalmar's road: a sett dug in under the roots of
// a dead tree, the way badgers dig them, its door a dark hole under the
// biggest root; and tonight snowed shut. In the forest's art pixels (shown at
// 2x), on the same snow as the blanket either side (knight/winter.js):
//   'knight-sett'        the mound of snow over the roots, the door dark in it
//   'knight-sett-mouth'  the same with the door cut out: drawn over the badger
//                        as it goes in, so it goes in under the root, not in
//                        front of it
//   'knight-sett-plug'   the snow drifted into the door (dug away from the top)
// All three are the same size, to be put in the same place.

export const SETT_W = 60, SETT_H = 30;
// the door: an arch under the root, its floor the second row from the bottom.
// (`shut`: the rows the snow's drifted up to; the top of it is still dark, a
// gap under the root, where you can see there's a way in)
export const DOOR = { cx: 17, rx: 10.5, top: 12, floor: 28, shut: 14 };

const SNOW = { lit: '#f6f9fc', body: '#e3ebf3', low: '#d6e0ea', shade: '#c9d7e5', deep: '#b9c9da' };
const BARK = { dark: '#251f1b', mid: '#3a312b', lit: '#574a40', knot: '#1c1714' };
const HOLE = { deep: '#090b11', wall: '#151924', floor: '#221d1a' };
const PLUG = { lit: '#f3f7fb', body: '#dfe8f1', shade: '#c7d4e2' };

// the mound's top edge, across: rising out of the blanket to the foot of the tree, and down again
const RISE = [[0, 28], [3, 24], [7, 18], [12, 13], [20, 10], [30, 8], [38, 5], [45, 5], [51, 9], [55, 15], [58, 22], [59, 27]];
function topOf(x) {
  for (let i = 1; i < RISE.length; i++) {
    const [x0, y0] = RISE[i - 1], [x1, y1] = RISE[i];
    if (x <= x1) return Math.round(y0 + (y1 - y0) * (x - x0) / (x1 - x0));
  }
  return SETT_H - 1;
}

export function inDoor(x, y) {
  if (y > DOOR.floor) return false;
  const dx = (x - DOOR.cx) / DOOR.rx, dy = (y - DOOR.floor) / (DOOR.floor - DOOR.top + 0.5);
  return dx * dx + dy * dy < 1;
}

// a root: a thick curve (a cubic through four points), thinning toward its end,
// knobbly here and there
function root(set, points, from, to, knobs = []) {
  const [p0, p1, p2, p3] = points;
  const at = (t) => {
    const u = 1 - t;
    return [0, 1].map((k) => u * u * u * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t * t * t * p3[k]);
  };
  for (let t = 0; t <= 1; t += 0.01) {
    const [cx, cy] = at(t);
    const knob = knobs.reduce((k, [kt, kr]) => Math.max(k, kr * Math.max(0, 1 - Math.abs(t - kt) / 0.06)), 0);
    const r = from + (to - from) * t + knob;
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        const d = Math.hypot(x - cx, y - cy);
        if (d > r) continue;
        // lit along its top, dark underneath
        const side = (y - cy) / r;
        set(x, y, side < -0.45 ? BARK.lit : side > 0.4 ? BARK.dark : BARK.mid, 'root');
      }
    }
  }
}

export function settTextures(scene) {
  if (scene.textures.exists('knight-sett')) return;
  const W = SETT_W, H = SETT_H;
  const grid = Array.from({ length: H }, () => new Array(W).fill(null));
  const kind = Array.from({ length: H }, () => new Array(W).fill(null));
  const set = (x, y, colour, what) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    grid[y][x] = colour;
    kind[y][x] = what;
  };

  // the mound: snow heaped over the roots, a lit line along its top, bluer low down
  for (let x = 0; x < W; x++) {
    const top = topOf(x);
    for (let y = top; y < H; y++) {
      const n = Math.sin(x * 0.9 + y * 0.35) + Math.sin(x * 0.23 - y * 1.1);   // (the blanket's own unevenness)
      set(x, y, y === top ? SNOW.lit : y >= H - 3 ? SNOW.low : n > 1.3 ? SNOW.low : SNOW.body, 'snow');
    }
  }
  // the foot of the tree, flaring out into its roots as it goes into the snow
  for (let y = 0; y <= 8; y++) {
    const half = 4.5 + y * y * 0.11;
    for (let x = Math.round(41 - half); x <= Math.round(41 + half); x++) {
      const edge = x <= Math.round(41 - half) + 1 ? BARK.lit : x >= Math.round(41 + half) - 1 ? BARK.dark : (x * 3 + y) % 5 === 0 ? BARK.dark : BARK.mid;
      set(x, y, edge, 'root');
    }
  }
  // the roots: the big one going off along the ground, humped up over the door
  // and down into the snow beside it; a short one on the other side, straight
  // down into the snow
  root(set, [[35, 6], [27, 4], [17, 7], [10, 12]], 3.6, 2.7, [[0.3, 0.6], [0.75, 0.45]]);
  root(set, [[10, 12], [7, 16], [5, 22], [5, 28]], 2.7, 2.1, [[0.55, 0.45]]);
  root(set, [[47, 6], [51, 7], [53, 10], [54, 15]], 2.8, 1.5, [[0.45, 0.4]]);
  // a knot here and there in the bark
  [[26, 5], [15, 8], [5, 20], [52, 9], [39, 3]].forEach(([x, y]) => { if (kind[y] && kind[y][x] === 'root') set(x, y, BARK.knot, 'root'); });
  // and the snow drifted up round the end of the short root, burying it
  for (let x = 50; x < W; x++) for (let y = 13; y < H; y++) if (y >= topOf(x) + 1 && kind[y][x] === 'root' && y > 12 + (x - 50) * 0.2) set(x, y, SNOW.body, 'snow');
  // the snow lying along the top of them, and their shadow on the snow under them
  for (let x = 0; x < W; x++) {
    for (let y = 1; y < H; y++) {
      if (kind[y][x] === 'root' && kind[y - 1][x] !== 'root' && kind[y - 1][x] !== 'cap') {
        set(x, y - 1, SNOW.lit, 'cap');
        if (y > 1 && (x * 5) % 7 < 4) set(x, y, SNOW.body, 'cap');                                    // thick on it, here and there
      }
      if (kind[y - 1][x] === 'root' && kind[y][x] === 'snow') set(x, y, SNOW.shade, 'snow');
    }
  }
  // the door: dark under the root, the earth of its walls just showing, the
  // trodden floor; and the snow in front of it, its threshold
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (!inDoor(x, y)) continue;
      const rim = !inDoor(x, y - 1) || !inDoor(x - 1, y) || !inDoor(x + 1, y);
      set(x, y, y === DOOR.floor ? HOLE.floor : rim ? HOLE.wall : HOLE.deep, 'door');
    }
  }
  for (let x = 0; x < W; x++) if (kind[DOOR.floor][x] === 'door') set(x, DOOR.floor + 1, x % 4 === 0 ? SNOW.shade : SNOW.body, 'snow');

  // out onto canvases: the whole of it; the same without the door; and the snow that's filled the door
  const draw = (key, which) => {
    const canvas = scene.textures.createCanvas(key, W, H);
    const c = canvas.getContext();
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const colour = which(x, y);
        if (!colour) continue;
        c.fillStyle = colour;
        c.fillRect(x, y, 1, 1);
      }
    }
    canvas.refresh();
  };
  draw('knight-sett', (x, y) => grid[y][x]);
  draw('knight-sett-mouth', (x, y) => (kind[y][x] === 'door' ? null : grid[y][x]));
  draw('knight-sett-plug', (x, y) => {
    if (!inDoor(x, y) || y < DOOR.shut) return null;
    // drifted in nearly to the top, a lit edge along it, a hollow where the wind's scooped it
    if (y === DOOR.shut) return PLUG.lit;
    const hollow = (x - DOOR.cx + 2) ** 2 / 26 + (y - 20) ** 2 / 5 < 1;
    return hollow ? PLUG.shade : PLUG.body;
  });
}
