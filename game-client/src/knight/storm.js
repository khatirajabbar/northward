// The storm on Hjalmar's road: a wind that gets up as he goes on past the
// brook, out of the north, straight down the road into his face, and drives
// the snow sideways past him; the moon goes, the woods go white and then go
// altogether, and he walks slower, leaning into it. It blows itself out in
// the end, the way storms do, and the moon comes back.
//
// `level` is how hard it's blowing, 0 … 1. The scene says how hard it should
// be (`toward`), and it gets there gradually; `gust` is the wind coming in
// harder for a moment now and then (and `gusted` is true on the frame one
// starts, for whatever is out in it).
import { level as loudness, fade, made } from '../audio/sound.js';

const WIND = made('storm-wind') ? 'storm-wind' : 'amb-wind';    // (till the storm's own sound is made)
const RISES = 0.22;          // how quickly it gets up (level a second)
const FALLS = 0.14;          // and dies down

export default class Storm {
  constructor(scene) {
    this.scene = scene;
    this.level = 0;
    this.target = 0;
    this.gust = 0;
    this.gusted = false;
    this.nextGust = 0;
    this.gustAt = -1e9;
    this.sounding = false;
    const { W, H, groundY } = scene;

    if (!scene.textures.exists('knight-flake')) {
      const flake = scene.textures.createCanvas('knight-flake', 2, 2);
      flake.getContext().fillStyle = '#e8eff7';
      flake.getContext().fillRect(0, 0, 2, 2);
      flake.refresh();
    }
    // the snow driving past: in front of him, out in the woods, and streaming
    // along the top of the snow on the ground. (it's the screen it blows across,
    // so it goes with the view as he walks)
    const drive = (depth, cfg) => scene.add.particles(0, 0, 'knight-flake', { emitting: false, quantity: 1, ...cfg })
      .setScrollFactor(0).setDepth(depth);
    this.near = drive(35, {
      x: { min: W + 20, max: W + 120 }, y: { min: -80, max: H - 10 },
      speedX: { min: -1700, max: -1150 }, speedY: { min: 120, max: 300 },
      scaleX: { min: 4, max: 12 }, scaleY: 1, rotate: -9, alpha: { min: 0.5, max: 1 }, lifespan: 1600, frequency: 400
    });
    this.far = drive(-21, {
      x: { min: W + 10, max: W + 60 }, y: { min: -40, max: groundY },
      speedX: { min: -900, max: -620 }, speedY: { min: 60, max: 160 },
      scaleX: { min: 2, max: 6 }, scaleY: 1, rotate: -8, alpha: { min: 0.3, max: 0.6 }, lifespan: 2600, frequency: 400
    });
    this.along = drive(5.8, {
      x: { min: W + 10, max: W + 50 }, y: { min: groundY - 30, max: groundY - 8 },
      speedX: { min: -1100, max: -700 }, speedY: { min: -10, max: 14 },
      scaleX: { min: 5, max: 14 }, scaleY: 1, alpha: { min: 0.3, max: 0.65 }, lifespan: 2400, frequency: 400
    });
    // the sky going over to a dull grey, the moon and stars lost in it; the
    // woods going white with snow in the air; and a little of it over everything
    this.sky = scene.add.rectangle(0, 0, W, H, 0x283141).setOrigin(0, 0).setScrollFactor(0).setDepth(-35).setAlpha(0);
    this.haze = scene.add.rectangle(0, 0, W, H, 0x3f4c5f).setOrigin(0, 0).setScrollFactor(0).setDepth(-20.5).setAlpha(0);
    this.veil = scene.add.rectangle(0, 0, W, H, 0x8696aa).setOrigin(0, 0).setScrollFactor(0).setDepth(31).setAlpha(0);
  }

  // how hard it should be blowing: it gets there by itself
  toward(level) { this.target = Math.max(0, Math.min(1, level)); }

  update(dt) {
    const scene = this.scene, now = scene.time.now;
    const s = dt / 1000;
    this.level = this.level < this.target ? Math.min(this.target, this.level + RISES * s) : Math.max(this.target, this.level - FALLS * s);
    // now and then it comes in harder: up quickly, a moment, and back
    this.gusted = false;
    if (this.level > 0.4 && now > this.nextGust) {
      this.gusted = true;
      this.gustAt = now;
      this.nextGust = now + 2600 + Math.random() * 2600;
    }
    const t = (now - this.gustAt) / 1000;
    this.gust = t < 0.35 ? t / 0.35 : t < 1 ? 1 : Math.max(0, 1 - (t - 1) / 0.9);
    const blow = this.level * (0.82 + 0.3 * this.gust);

    // the snow in the air
    [[this.near, 3], [this.far, 7], [this.along, 14]].forEach(([emitter, every]) => {
      emitter.emitting = blow > 0.03;
      emitter.frequency = Math.min(400, every / Math.max(0.05, blow));
    });
    this.sky.setAlpha(0.92 * this.level);
    this.haze.setAlpha(0.7 * this.level);
    this.veil.setAlpha(0.06 * this.level + 0.1 * this.gust * this.level);
    // the moon, its ring, the stars and the clouds: gone in it
    (scene.skyLights || []).forEach(([light, alpha]) => light.setAlpha(alpha * (1 - 0.95 * this.level)));

    // and the sound of it: the night's own quiet wind giving way to it, the
    // music dropping under it (only while there's a storm: the rest of the
    // time the night's sounds are the scene's)
    if (this.level > 0 || this.sounding) {
      this.sounding = this.level > 0;
      loudness(scene, WIND, Math.min(1, blow));
      loudness(scene, 'amb-night', 1 - 0.8 * this.level);
      loudness(scene, 'music-night', 0.7 * (1 - 0.55 * this.level));
    }
  }

  // all over: its sound stops
  stop() {
    fade(this.scene, WIND, 0, 1200);
    [this.near, this.far, this.along].forEach((emitter) => { emitter.emitting = false; });
  }
}
