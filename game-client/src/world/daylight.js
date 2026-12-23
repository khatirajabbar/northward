import Phaser from 'phaser';

// The day going by. You leave home early: the light is pale and cool, there's
// mist between the trees and the sun comes through it in long beams. By the
// river it's clear day; after the big tree the sun is on its way down and the
// light slowly turns to gold, until the evening takes over at the old stag's
// glade (world/evening.js).
//
// Like the evening, it goes by how far up the road you've come, and never back.

const ART = 2;
const MIST_H = 64;           // the mist's picture, in art pixels
const DEPTH = 49.9;           // over the world, just under the evening's shade

// from home (0) to the stag's glade (1): the colour the world is seen through
const LIGHT = [
  [0, 0xd3e1ee], [0.07, 0xe2ebf2], [0.2, 0xffffff], [0.55, 0xffffff], [0.78, 0xffeedd], [1, 0xffdfc6]
];
const MIST_GONE = 0.2;
const BEAMS_GONE = 0.3;
const BEAM_EVERY = 460;       // px between beams, on their own far-off layer
const BEAM_FACTOR = 0.3;      // which slides by between the middle trees and the near ones

const ramp = (t, a, b) => Phaser.Math.Clamp((t - a) / (b - a), 0, 1);
const between = (from, to, t) => {
  const a = Phaser.Display.Color.ValueToColor(from), b = Phaser.Display.Color.ValueToColor(to);
  const c = Phaser.Display.Color.Interpolate.ColorWithColor(a, b, 100, Math.round(t * 100));
  return Phaser.Display.Color.GetColor(c.r, c.g, c.b);
};

// the light at a moment of the day
function lightAt(t) {
  let i = 0;
  while (i < LIGHT.length - 2 && t > LIGHT[i + 1][0]) i++;
  return between(LIGHT[i][1], LIGHT[i + 1][1], ramp(t, LIGHT[i][0], LIGHT[i + 1][0]));
}

export default class Daylight {
  constructor(scene, from, to) {
    this.scene = scene;
    this.from = from;
    this.to = to;
    this.t = 0;
    const { width } = scene.scale, groundY = scene.groundY;

    // the mist, in two layers: between the lines of trees, and along the foot of the road's own
    mistPicture(scene);
    this.mist = [[260, -22.5, 0.34], [170, -21, 0.3], [84, -20.9, 0.26]].map(([high, depth, thick]) =>
      scene.add.tileSprite(0, groundY, width, MIST_H * ART, 'mist').setTileScale(ART, ART).setOrigin(0, 1).setScale(1, high / (MIST_H * ART))
        .setDepth(depth).setScrollFactor(0).setAlpha(0).setData('thick', thick));

    // sunbeams, coming down through the trees from the left
    this.beams = [];
    beamPicture(scene);
    for (let i = 0; i < Math.ceil(width / BEAM_EVERY) + 2; i++) {
      const beam = scene.add.image(0, 0, 'sunbeam').setOrigin(0, 0).setScale(4, 4).setScrollFactor(0).setDepth(-22.2)
        .setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
      beam.nudge = [0, 90, -60, 40, -20][i % 5];
      beam.strong = [1, 0.6, 0.85, 0.5, 0.75][i % 5];
      this.beams.push(beam);
    }

    this.shade = scene.add.rectangle(0, 0, width, scene.scale.height, 0xffffff).setOrigin(0, 0).setScrollFactor(0)
      .setDepth(DEPTH).setBlendMode(Phaser.BlendModes.MULTIPLY);
  }

  update(px, evening) {
    const { scene } = this;
    const t = this.t = Math.max(this.t, Phaser.Math.Clamp((px - this.from) / (this.to - this.from), 0, 1));
    // the evening brings its own light: the day's gold hands over to it
    const light = between(lightAt(t), 0xffffff, ramp(evening, 0, 0.42));
    this.shade.setFillStyle(light).setVisible(light !== 0xffffff);

    const misty = 1 - ramp(t, 0.03, MIST_GONE);
    this.mist.forEach((band) => band.setAlpha(band.getData('thick') * misty).setVisible(misty > 0));

    const sunny = 1 - ramp(t, 0.08, BEAMS_GONE);
    const round = this.beams.length * BEAM_EVERY, scroll = scene.cameras.main.scrollX * BEAM_FACTOR;
    this.beams.forEach((beam, i) => {
      beam.setVisible(sunny > 0);
      if (sunny <= 0) return;
      const x = i * BEAM_EVERY + beam.nudge - scroll;
      beam.x = Math.round(((x % round) + round) % round) - BEAM_EVERY;
      // each brightens and fades on its own, as the leaves move above it
      beam.setAlpha(sunny * beam.strong * (0.1 + 0.035 * Math.sin(scene.time.now / 2600 + i * 1.9)));
    });
  }
}

// the mist: thick at the foot of the trees and thinning to nothing, in
// checkered steps, so it has no edge
function mistPicture(scene) {
  if (scene.textures.exists('mist')) return;
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], STEPS = 7;
  const picture = scene.textures.createCanvas('mist', 64, MIST_H);
  const ctx = picture.getContext();
  for (let y = 0; y < MIST_H; y++) {
    const thick = Math.pow(y / (MIST_H - 1), 1.5) * STEPS;
    for (let x = 0; x < 64; x++) {
      const step = Math.floor(thick + (BAYER[(y % 4) * 4 + (x % 4)] + 0.5) / 16);
      if (step <= 0) continue;
      ctx.fillStyle = `rgba(238, 246, 242, ${Math.min(1, step / STEPS)})`;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  picture.refresh();
}

// one beam: a slanting band of light, soft at both sides and fading out before
// it gets to the ground (drawn once, in steps, like everything else here)
function beamPicture(scene) {
  if (scene.textures.exists('sunbeam')) return;
  const W = 120, H = 164, WIDE = 30, LEAN = 0.5, STEPS = 6;
  const picture = scene.textures.createCanvas('sunbeam', W, H);
  const ctx = picture.getContext();
  for (let y = 0; y < H; y++) {
    const down = 1 - Math.pow(y / H, 1.6);
    for (let x = 0; x < W; x++) {
      const across = (x - y * LEAN) / WIDE;
      if (across <= 0 || across >= 1) continue;
      const soft = Math.sin(across * Math.PI);
      const a = Math.round(soft * down * STEPS) / STEPS;
      if (a <= 0) continue;
      ctx.fillStyle = `rgba(255, 244, 214, ${a})`;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  picture.refresh();
}
