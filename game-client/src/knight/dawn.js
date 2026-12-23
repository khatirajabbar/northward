import Phaser from 'phaser';

// The night going, on Hjalmar's road. Once the storm has blown itself out
// over the birds and he's walked on, it starts to get light: the stars go out,
// the moon pales, and the bottom of the sky warms to rose. When he sits down
// at the end of the road the sun comes up over the woods ahead of him: the
// sky goes to gold, the trees stand dark against it, the snow takes the warm
// light and glitters, and his eyes hardly shine any more.
//
// `level` is how far on it is: 0 the night, PALE the last of it (as light as
// walking on gets it), 1 the sun up. Like the storm, the scene says where it
// should get to (`toward`, and how quickly), and it gets there gradually. It
// only ever gets lighter.
const ART = 2;
export const PALE = 0.35;
const SUN_X = 1010;                      // where the sun comes up, on the screen
const SUN_LOW = 640, SUN_HIGH = 318;     // from behind the far hills, to up over the trees
// the woods, far to near, as they look with the sun behind them: pink in the
// distance, darker and darker nearer to
const WARM_WOODS = [0xffc6b2, 0xe7b0ae, 0xb7919f];
const WARM_CLOUD = 0xffb7a0, NIGHT_CLOUD = 0x9fb0c6;
const WARM_WORLD = 0xffdcc6;             // what the whole world is seen through, once the sun's up
// a winter dawn, top to bottom: still blue high up, through violet and rose to gold along the hills
const DAWN_SKY = [0x34406a, 0x4c5683, 0x6e6a93, 0x96768f, 0xbd8487, 0xdc9a7f, 0xf0b878, 0xffd99a];

const ramp = (t, a, b) => Phaser.Math.Clamp((t - a) / (b - a), 0, 1);
const smooth = (t, a, b) => { const x = ramp(t, a, b); return x * x * (3 - 2 * x); };
function blend(a, b, t) {
  const ch = (s) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * t);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

export default class Dawn {
  constructor(scene) {
    this.scene = scene;
    this.level = 0;
    this.target = 0;
    this.rate = 0.2;
    this.drawn = -1;
    const { W, H } = scene;
    // the sky: the dawn's, over the night's
    sky(scene, 'knight-dawn-sky', DAWN_SKY);
    glowTexture(scene, 'knight-sun-glow', 160, [255, 212, 158]);
    this.warm = scene.add.image(0, 0, 'knight-dawn-sky').setOrigin(0, 0).setScale(ART).setScrollFactor(0).setDepth(-39.6).setAlpha(0);
    // the sun, behind the far hills, and its light in the air, spilling over the woods in front of it
    this.sun = scene.add.image(SUN_X, SUN_LOW, 'woods-sun').setScale(ART * 1.25).setScrollFactor(0).setDepth(-24.5).setAlpha(0);
    this.glow = scene.add.image(SUN_X, SUN_LOW, 'knight-sun-glow').setScale(ART).setScrollFactor(0).setDepth(-21.9)
      .setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
    // and over the whole world: warmer, and a little brighter (under his eyes and the guide)
    this.shade = scene.add.rectangle(0, 0, W, H, 0xffffff).setOrigin(0, 0).setScrollFactor(0).setDepth(30.5)
      .setBlendMode(Phaser.BlendModes.MULTIPLY);
    this.light = scene.add.rectangle(0, 0, W, H, 0xff9a58).setOrigin(0, 0).setScrollFactor(0).setDepth(30.6)
      .setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
    // what's in the night sky, as alphas the storm dims from as well (KnightScene.skyLights)
    const pair = (thing) => scene.skyLights.find(([it]) => it === thing);
    this.stars = pair(scene.stars);
    this.moon = scene.moonLights.map((light) => ({ pair: pair(light), full: pair(light)[1] }));
    // the frost on the snow catching the sun
    scene.time.addEvent({ delay: 90, loop: true, callback: () => this.glitter() });
    this.draw();
  }

  // how light it should get, and how quickly (level a second)
  toward(level, rate = this.rate) {
    this.target = Math.max(this.target, Math.min(1, level));
    this.rate = rate;
  }

  update(dt) {
    if (this.level < this.target) this.level = Math.min(this.target, this.level + this.rate * dt / 1000);
    if (this.level !== this.drawn) this.draw();
  }

  draw() {
    const scene = this.scene, L = this.level;
    this.drawn = L;
    // the sky
    this.warm.setAlpha(smooth(L, 0, 0.85));
    this.stars[1] = 1 - smooth(L, 0.05, 0.4);
    this.moon.forEach((m) => { m.pair[1] = m.full * (1 - smooth(L, 0.3, 0.8)); });
    scene.clouds.forEach((cloud) => cloud.setTint(blend(NIGHT_CLOUD, WARM_CLOUD, smooth(L, 0.15, 0.9))));
    // the sun coming up
    const up = Phaser.Math.Easing.Sine.Out(ramp(L, PALE, 1));
    const sunY = SUN_LOW + (SUN_HIGH - SUN_LOW) * up;
    this.sun.setY(sunY).setAlpha(ramp(L, PALE, PALE + 0.06));
    this.glow.setY(sunY).setAlpha(0.42 * smooth(L, 0.4, 1));
    // the light on everything
    scene.bgLayers.forEach((layer, i) => layer.setTint(blend(0xffffff, WARM_WOODS[i], smooth(L, 0.08, 1))));
    this.shade.setFillStyle(blend(0xffffff, WARM_WORLD, smooth(L, 0.12, 1)));
    this.light.setAlpha(0.09 * smooth(L, 0.45, 1));
    scene.mist.setAlpha(0.16 * (1 - 0.8 * smooth(L, 0.1, 1)));
    // the snow stops falling as the sky clears, and his eyes don't show in the daylight
    scene.snowfall = 1 - smooth(L, 0, PALE);
    if (scene.eyes) scene.eyes.glow = 1 - 0.6 * smooth(L, 0.45, 1);
  }

  // the sun somewhere else in the sky (for the last of it: low, beside his sword)
  sunAt(x, y) {
    this.sun.setPosition(x, y);
    this.glow.setPosition(x, y);
  }

  // a glint here and there on the snow, once the sun's on it
  glitter() {
    const scene = this.scene, chance = smooth(this.level, 0.55, 1);
    if (Math.random() > chance * 0.9) return;
    const x = scene.cameras.main.scrollX + Math.random() * scene.W;
    const y = scene.groundY - 6 + Math.round(Math.random() * 26) * 2;
    const glint = scene.add.rectangle(x, y, 2, 2, 0xffffff, 0).setDepth(31);
    scene.tweens.add({ targets: glint, alpha: 0.95, duration: 160, yoyo: true, hold: 60, onComplete: () => glint.destroy() });
  }
}

// ── drawn here, in the art's own pixels (shown at 2x) ──

// a sky: its colours top to bottom, going one into the next in narrow bands,
// each dithered into the one under it, the way the forest's day sky does
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const BAND = 9;
function sky(scene, key, colours) {
  if (scene.textures.exists(key)) return key;
  const W = 640, H = 360, bands = H / BAND;
  const canvas = scene.textures.createCanvas(key, W, H), c = canvas.getContext();
  const image = c.createImageData(W, H);
  const tones = Array.from({ length: bands + 1 }, (_, i) => {
    const at = (Math.min(i, bands - 1) / (bands - 1)) * (colours.length - 1), from = Math.min(colours.length - 2, Math.floor(at));
    return blend(colours[from], colours[from + 1], at - from);
  });
  for (let y = 0; y < H; y++) {
    const band = Math.floor(y / BAND), into = (y % BAND) / BAND;
    for (let x = 0; x < W; x++) {
      const n = tones[into > (BAYER[(y % 4) * 4 + (x % 4)] + 0.5) / 16 ? band + 1 : band], i = (y * W + x) * 4;
      image.data[i] = n >> 16; image.data[i + 1] = (n >> 8) & 255; image.data[i + 2] = n & 255; image.data[i + 3] = 255;
    }
  }
  c.putImageData(image, 0, 0);
  canvas.refresh();
  return key;
}

const NIGHT_SKY = [0x0d1220, 0x121a2b, 0x1a2637, 0x243343, 0x314351, 0x415560, 0x546a70, 0x6b8286];
export const nightSky = (scene) => sky(scene, 'knight-night-sky', NIGHT_SKY);

// a light in the air round something (the sun, the moon): `r` across from its
// middle, `falls` how quickly it goes, dithered off to nothing at its edge
export function glowTexture(scene, key, r, [red, green, blue], falls = 1.7) {
  if (scene.textures.exists(key)) return key;
  const size = r * 2, STEPS = 6;
  const canvas = scene.textures.createCanvas(key, size, size), c = canvas.getContext();
  const image = c.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x + 0.5 - r, y + 0.5 - r) / r;
      if (d >= 1) continue;
      const step = Math.min(STEPS, Math.floor((1 - d) ** falls * STEPS + (BAYER[(y % 4) * 4 + (x % 4)] + 0.5) / 16));
      if (step <= 0) continue;
      const i = (y * size + x) * 4;
      image.data[i] = red; image.data[i + 1] = green; image.data[i + 2] = blue;
      image.data[i + 3] = Math.round((255 * step) / STEPS);
    }
  }
  c.putImageData(image, 0, 0);
  canvas.refresh();
  return key;
}
