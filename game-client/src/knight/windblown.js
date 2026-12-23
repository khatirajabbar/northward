// His feather and his cape, moving. On his sheets they're painted on, the same
// in every frame whatever the wind's doing; so on his own road they're taken
// off him (his sheets without them: `bareSheet`) and drawn again as he goes,
// in the same pixels and colours, hanging from his helm and his shoulders. A
// little air moves them on a quiet night; they trail behind him as he walks
// and lift as he comes down from a jump; and in the storm they stream out down
// the road, harder with every gust (knight/storm.js).
//
// Each is a line of short pieces, one hung from the next. Every piece has an
// angle: 0 is straight down, 90 straight out behind him, 180 straight up, 270
// straight out in front. The wind says which angle it would like, and each
// piece gets there a little after the one before it, with a wave running down
// the whole line the way it does in a flag.
import { KNIGHT, KNIGHT_ARMED } from '../characters/knight.js';

const FRAME = 64;
const PAD = 32;                         // the drawings are his 64px frame with this much more on every side
const SIZE = FRAME + PAD * 2;
const REDRAWN = 1000 / 15;              // redrawn this often: his own frames change about as fast
const STEP = 1 / 60;

// the colours only his feather and cape have, and the ones only his sword has
// (the near-black outline is round all three)
const OUTLINE = '#08070a';
const FEATHER = { light: '#cc3a3c', mid: '#a8222b', dark: '#7e1520', deep: '#5a0d14' };
const CAPE = { trim: '#4a1018', light: '#2c2533', mid: '#241f29', base: '#1b171f', dark: '#121016' };
const ONLY_THEIRS = [...Object.values(FEATHER), '#4a1018', '#241f29', '#1b171f', '#121016'];
const SWORD = ['#e0b85a', '#b8892e', '#2c2a35', '#1c1b23'];
const EYE = '#f2c8b8';                  // the one pixel in the corner of his eye: where his head is in a frame
const SNOW_ON = '#eef3f8';

const number = (hex) => parseInt(hex.slice(1), 16);
const THEIRS = new Set(ONLY_THEIRS.map(number)), BLADE = new Set(SWORD.map(number));
const EYE_AT = [36, 29];                // where that is when he's standing still, which everything below is measured from
const HELM = [22.5, 13.5];              // the back of his crest, where the feather's fixed
const SHOULDER = [20.5, 40];            // and his shoulders, where the cape is
const GROUND = 60;                      // the snow, in his frame

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

// ── his sheets, without them ──

// the sheet `key` with no feather and no cape on it, made the first time it's
// asked for; and in `heads`, by frame, how far his head is from where it is
// when he's standing still
export function bareSheet(scene, key) {
  const bare = key.replace(/-([a-z]+)-sheet$/, '-bare-$1-sheet');
  if (scene.textures.exists(bare)) return bare;
  const image = scene.textures.get(key).getSourceImage();
  const { width: w, height: h } = image;
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const c = canvas.getContext('2d', { willReadFrequently: true });
  c.drawImage(image, 0, 0);
  const data = c.getImageData(0, 0, w, h), d = data.data;
  const was = new Int32Array(w * h).fill(-1);
  for (let i = 0; i < was.length; i++) if (d[i * 4 + 3] > 20) was[i] = (d[i * 4] << 16) | (d[i * 4 + 1] << 8) | d[i * 4 + 2];
  const outline = number(OUTLINE), eye = number(EYE);
  const bySword = (i) => [-w - 1, -w, -w + 1, -1, 1, w - 1, w, w + 1].some((n) => BLADE.has(was[i + n]));
  const heads = {}, across = w / FRAME;
  was.forEach((colour, i) => {
    if (colour === eye) {
      const x = i % w, y = Math.floor(i / w);
      const frame = Math.floor(y / FRAME) * across + Math.floor(x / FRAME);
      heads[frame] = [(x % FRAME) - EYE_AT[0], (y % FRAME) - EYE_AT[1]];
    }
    if (THEIRS.has(colour) || (colour === outline && !bySword(i))) d[i * 4 + 3] = 0;
  });
  c.putImageData(data, 0, 0);
  scene.textures.addSpriteSheet(bare, canvas, { frameWidth: FRAME, frameHeight: FRAME });
  scene.textures.get(bare).customData = { heads };
  return bare;
}

// ── a line of pieces, hung one from the next ──
class Hanging {
  constructor(rest, long, { stiff, loose, damp }) {
    this.rest = rest;                     // the angle each piece hangs at when there's no wind
    this.long = long;                     // how long each piece is
    this.stiff = rest.map((_, i) => lerp(stiff, loose, i / (rest.length - 1)));    // how quickly each one follows
    this.damp = damp;
    this.angles = [...rest];
    this.speeds = rest.map(() => 0);
  }

  settle(want) { this.angles = this.rest.map((_, i) => want(i)); this.speeds.fill(0); }

  update(want) {
    this.angles.forEach((angle, i) => {
      this.speeds[i] += ((want(i) - angle) * this.stiff[i] - this.speeds[i] * this.damp) * STEP;
      this.angles[i] += this.speeds[i] * STEP;
    });
  }

  // where each piece starts and ends, from [x, y] down, with `wave(i)` on it;
  // none of it under the ground
  line([x, y], wave, ground = Infinity) {
    const points = [[x, y]];
    this.angles.forEach((angle, i) => {
      const a = (angle + wave(i)) * Math.PI / 180;
      const dy = Math.min(Math.cos(a) * this.long, Math.max(0, ground - y));
      // (come down to the snow, the rest of it lies along it in folds, out behind him)
      const lying = dy < Math.cos(a) * this.long - 0.01;
      const dx = lying ? -Math.sqrt(this.long ** 2 - dy ** 2) * 0.55 : -Math.sin(a) * this.long;
      x += dx; y += dy;
      points.push([x, y]);
    });
    return points;
  }
}

// how far along a line, 0 … 1: [x, y], and which way it's going there
function along(points, t) {
  const at = clamp(t) * (points.length - 1), i = Math.min(points.length - 2, Math.floor(at)), f = at - i;
  const [xa, ya] = points[i], [xb, yb] = points[i + 1];
  // (turned a little into the next piece, so the corners are round)
  const before = points[Math.max(0, i - 1)], after = points[Math.min(points.length - 1, i + 2)];
  const from = [xb - before[0], yb - before[1]], to = [after[0] - xa, after[1] - ya];
  const dx = lerp(from[0], to[0], f), dy = lerp(from[1], to[1], f), n = Math.hypot(dx, dy) || 1;
  return [lerp(xa, xb, f), lerp(ya, yb, f), dx / n, dy / n];
}

export default class Windblown {
  constructor(scene, knight) {
    this.scene = scene;
    this.knight = knight;
    this.gathered = 0;                  // 1: his cape's round something else (the birds), and not on his back
    this.snow = 0;                      // how much has settled on the feather, 0 … 1
    this.phase = 0;
    this.drift = Math.random() * 100;
    this.owed = 0;
    this.sinceDrawn = 1e9;
    this.over = 0;                      // the wind behind him has the feather up over his helm: 0 … 1
    this.shown = '';
    this.wasFlipped = knight.flipX;

    this.feathers = [
      new Hanging([46, 40, 35, 31, 28, 26, 22], 3.6, { stiff: 150, loose: 70, damp: 11 }),
      new Hanging([50, 45, 40, 36, 34, 32], 3.9, { stiff: 140, loose: 60, damp: 10 })
    ];
    this.cloth = new Hanging([10, 15, 17, 18, 18, 17], 3.2, { stiff: 110, loose: 55, damp: 11 });

    const drawing = (key, depth) => {
      const texture = scene.textures.exists(key) ? scene.textures.get(key) : scene.textures.createCanvas(key, SIZE, SIZE);
      return scene.add.image(knight.x, knight.y, texture).setDepth(depth);
    };
    this.cape = drawing('knight-blown-cape', knight.depth - 0.02);
    this.feather = drawing('knight-blown-feather', knight.depth + 0.06);

    this.settle();
    const follow = (_, delta) => this.follow(Math.min(100, delta));
    scene.events.on('postupdate', follow);
    scene.events.once('shutdown', () => scene.events.off('postupdate', follow));
  }

  // the wind as it is on him: how hard, and + when it blows him back the way he
  // came from (his face to it), - when it's behind him
  feel() {
    const { knight, scene } = this, storm = scene.storm, way = knight.flipX ? -1 : 1;
    const night = 0.1 + 0.07 * Math.sin(this.drift * 0.7) + 0.05 * Math.sin(this.drift * 1.9 + 1);     // (a little air, coming and going)
    const wind = night * (1 - storm.level) + storm.level * (0.72 + 0.4 * storm.gust);
    const body = knight.body;
    return { wind: wind * way + clamp(body.velocity.x * way / 220, -1, 1) * 0.3, fall: body.blocked.down ? 0 : clamp(body.velocity.y / 420, -1, 1) };
  }

  // the angles the wind would have them at
  wanted() {
    const { wind, fall } = this.feel(), hard = Math.abs(wind), back = clamp(wind, 0, 1.2), front = clamp(-wind, 0, 1.2);
    this.over = front > 0.5 ? 1 : front < 0.35 ? 0 : this.over;
    const feather = (which) => (i) => {
      const { rest } = this.feathers[which], apart = (which ? -1 : 0.5) * (5 + 9 * hard) * i / rest.length;
      // (behind him, it goes up over the crest of his helm and out in front)
      if (this.over) return [205, 245, 268, 274, 277, 279, 280][i] - apart;
      return lerp(rest[i], 88 - i * 1.5, clamp(back) ** 0.8) + apart + (fall > 0 ? fall * 60 : fall * 14) - front * 25;
    };
    const cloth = (i) => {
      const { rest } = this.cloth;
      return lerp(rest[i], 54 + i * 6, clamp(back)) - front * (12 + i * 5) + (fall > 0 ? fall * 34 : fall * 6);
    };
    return { feather, cloth, hard };
  }

  // the wave running down them, bigger the further from where they're fixed
  // and the harder it blows
  wave(rest, calm, blown, behind = 0) {
    const size = lerp(calm, blown, Math.min(1, this.hard)), n = rest.length;
    return (i) => Math.sin(this.phase - behind - i * 0.95) * size * ((i + 0.6) / n) + Math.sin(this.phase * 1.7 - i * 1.3) * size * 0.25 * (i / n);
  }

  settle() {
    const { feather, cloth, hard } = this.wanted();
    this.hard = hard;
    this.feathers.forEach((f, which) => f.settle(feather(which)));
    this.cloth.settle(cloth);
  }

  follow(delta) {
    const { knight, scene } = this;
    if (!knight.active) { this.cape.setVisible(false); this.feather.setVisible(false); return; }

    // him, without them (his animations put his own sheets back at every new frame)
    let key = knight.texture.key;
    const frame = knight.frame.name;
    if (!key.includes('-bare-')) {
      if (!key.startsWith(KNIGHT) && !key.startsWith(KNIGHT_ARMED)) return;
      const bare = bareSheet(scene, key);
      // (a frame that isn't of him from the side keeps them as they're painted)
      if (scene.textures.get(bare).customData.heads[frame]) knight.setTexture(key = bare, frame);
    }
    const head = scene.textures.get(key).customData?.heads?.[frame];
    [this.cape, this.feather].forEach((part) => part.setPosition(knight.x, knight.y).setScale(knight.scaleX, knight.scaleY)
      .setFlipX(knight.flipX).setAngle(knight.angle).setVisible(knight.visible && !!head).setAlpha(knight.alpha));
    this.cape.setAlpha(knight.alpha * (1 - this.gathered));
    if (!head) return;

    // he's turned round: they swing after him
    if (knight.flipX !== this.wasFlipped) {
      this.wasFlipped = knight.flipX;
      this.feathers.forEach((f) => { f.speeds = f.speeds.map((_, i) => -90 - i * 40); });
      this.cloth.speeds = this.cloth.speeds.map((_, i) => -40 - i * 25);
      this.sinceDrawn = 1e9;
    }
    this.owed = Math.min(0.1, this.owed + delta / 1000);
    while (this.owed >= STEP) {
      this.owed -= STEP;
      this.drift += STEP;
      const { feather, cloth, hard } = this.wanted();
      this.hard = lerp(this.hard, hard, 0.08);
      this.phase += STEP * Math.PI * 2 * (0.35 + 1.9 * Math.min(1.1, this.hard));
      this.feathers.forEach((f, which) => f.update(feather(which)));
      this.cloth.update(cloth);
    }
    this.sinceDrawn += delta;
    const now = `${key}/${frame}`;
    if (this.sinceDrawn < REDRAWN && now === this.shown) return;
    this.sinceDrawn = 0;
    this.shown = now;
    this.drawCape(head);
    this.drawFeather(head);
  }

  // `cells`, 'x,y' → colour, onto a drawing, with the dark line round them
  paint(image, cells) {
    const c = image.texture.getContext();
    c.clearRect(0, 0, SIZE, SIZE);
    const put = (x, y, colour) => { c.fillStyle = colour; c.fillRect(x + PAD, y + PAD, 1, 1); };
    cells.forEach((_, k) => {
      const [x, y] = k.split(',').map(Number);
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { if (!cells.has(`${x + dx},${y + dy}`)) put(x + dx, y + dy, OUTLINE); });
    });
    cells.forEach((colour, k) => { const [x, y] = k.split(',').map(Number); put(x, y, colour); });
    image.texture.refresh();
  }

  // the feather: two long strands of it, together at his helm and apart at their ends
  drawFeather([hx, hy]) {
    const cells = new Map();
    [1, 0].forEach((which) => {
      const points = this.feathers[which].line([HELM[0] + hx - which * 0.5, HELM[1] + hy + which * 1.6],
        this.wave(this.feathers[which].rest, 3, 34, which * 0.9));
      const steps = 90;
      for (let s = 0; s <= steps; s++) {
        const t = s / steps, [x, y, dx, dy] = along(points, t);
        // (thickest a third of the way along it, and down to a point)
        const half = t < 0.3 ? lerp(1.2, 2, t / 0.3) : lerp(2, 0.1, (t - 0.3) / 0.7);
        for (let v = -half; v <= half; v += 0.4) {
          const px = Math.round(x + dy * v), py = Math.round(y - dx * v);
          const barb = Math.floor(t * 22 + v * 0.8) % 4;       // (the barbs, slanting back along it)
          const under = v / half * Math.sign(dx || -1);          // (its underside's in shadow)
          const colour = under < -0.55 ? FEATHER.mid : barb === 0 && t > 0.25 ? FEATHER.mid : FEATHER.light;
          cells.set(`${px},${py}`, which ? (colour === FEATHER.light ? FEATHER.mid : FEATHER.dark) : colour);
        }
      }
    });
    if (this.snow > 0) {
      [...cells.keys()].forEach((k) => {
        const [x, y] = k.split(',').map(Number);
        if (!cells.has(`${x},${y - 1}`) && ((x * 7) % 10) / 10 < this.snow) cells.set(k, SNOW_ON);
      });
    }
    this.paint(this.feather, cells);
  }

  // the cape: its back edge is the line, and the rest of it hangs in from there,
  // wider the further down; torn along the hem
  drawCape([hx, hy]) {
    const cells = new Map();
    // (his shoulders low, sitting: the end of it's down on the snow, and heaped there)
    const heaped = SHOULDER[1] + hy > 45;
    const points = this.cloth.line([SHOULDER[0] + hx, SHOULDER[1] + hy], this.wave(this.cloth.rest, 2, 24), heaped ? GROUND - 2 : GROUND);
    const long = this.cloth.long * this.cloth.rest.length;
    const TEETH = [0, 2.2, 0.4, 2.8, 0.8, 1.8, 0, 3, 0.6, 2.2, 0.2, 2.4, 1];
    for (let s = 0; s <= 70; s++) {
      const t = s / 70, [x, y, dx, dy] = along(points, t);
      const wide = lerp(5, 13, Math.sqrt(t));
      for (let v = 0; v <= wide; v += 0.4) {
        const px = Math.round(x + dy * v), py = Math.round(y - dx * v);
        if (py > GROUND) continue;
        const torn = TEETH[Math.floor(v) % TEETH.length];
        if (heaped ? py < GROUND - (1 - t) * 12 : (1 - t) * long < torn) continue;
        // its folds, running down it, and the light moving on them with the wind
        const fold = Math.sin(v * 1.25 + 0.6 + Math.sin(this.phase - t * 4) * 0.9 * t);
        const colour = v < 0.8 ? CAPE.trim : fold > 0.75 ? CAPE.light : fold > 0.2 ? CAPE.mid : fold > -0.6 ? CAPE.base : CAPE.dark;
        cells.set(`${px},${py}`, colour);
      }
    }
    this.paint(this.cape, cells);
  }
}
