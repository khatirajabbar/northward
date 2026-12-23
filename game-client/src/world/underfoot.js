import Phaser from 'phaser';

// What your feet do to the road: the grass and flowers lean out of your way as
// you go through them and stand up again behind you, and a little dust comes up
// when you land.

const REACH = 30;             // px either side of you that a blade feels you
const LEAN = 16;              // degrees, right beside you
const SQUARE = 400;           // the road is looked through in pieces this long

export default class Underfoot {
  constructor(scene) {
    this.scene = scene;
    this.squares = new Map();  // piece of road → what grows on it
    this.leaning = new Set();
    this.fell = 0;
  }

  // something growing by the road that you can brush past
  add(blade) {
    const square = Math.floor(blade.x / SQUARE);
    if (!this.squares.has(square)) this.squares.set(square, []);
    this.squares.get(square).push(blade);
    return blade;
  }

  update(player, delta, onGround) {
    const px = player.x, feet = player.body.bottom;
    const here = Math.floor(px / SQUARE);
    for (let s = here - 1; s <= here + 1; s++) {
      (this.squares.get(s) || []).forEach((blade) => { if (Math.abs(blade.x - px) < REACH && Math.abs(blade.y - feet) < 30) this.leaning.add(blade); });
    }
    const quick = Math.min(1, delta / 90), slow = Math.min(1, delta / 260);
    this.leaning.forEach((blade) => {
      const off = blade.x - px;
      const touched = Math.abs(off) < REACH && Math.abs(blade.y - feet) < 30;
      const want = touched ? (off < 0 ? -1 : 1) * LEAN * (1 - Math.abs(off) / REACH) : 0;
      blade.angle += (want - blade.angle) * (touched ? quick : slow);
      if (!touched && Math.abs(blade.angle) < 0.4) { blade.setAngle(0); this.leaning.delete(blade); }
    });

    // (how fast you were falling a moment ago: landing has already stopped you)
    if (onGround && this.fell > 200) this.dust(px, feet, Math.min(1, this.fell / 520));
    this.fell = onGround ? 0 : player.body.velocity.y;
  }

  dust(x, y, much) {
    const { scene } = this;
    for (let i = 0; i < Math.round(4 + much * 6); i++) {
      const side = i % 2 ? 1 : -1;
      const speck = scene.add.rectangle(x + side * Phaser.Math.Between(2, 9), y - 1, 3, 3, i % 3 ? 0xcdbf9b : 0x9aa77a, 0.75).setDepth(10.4);
      scene.tweens.add({ targets: speck, x: speck.x + side * Phaser.Math.Between(8, 12 + 20 * much), y: y - Phaser.Math.Between(3, 6 + 9 * much),
        alpha: 0, scale: 0.6, duration: Phaser.Math.Between(320, 560), ease: 'Quad.out', onComplete: () => speck.destroy() });
    }
  }
}
