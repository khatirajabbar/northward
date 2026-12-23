// A fox that has gone through the ice of a brook across his road, and can't
// get out: each time it gets its forepaws up on the edge, the edge breaks
// under them, and it's tiring. He can't go out to it: one step onto the ice
// and it cracks under all that armour. What there is, is a long dead branch,
// sticking up out of a drift back down the road. Slid out across the ice from
// the bank it reaches the hole, and gives the fox something that holds where
// the ice won't. But a fox won't climb out towards a great red knight: he has
// to step back from the bank and keep still, and let it come out by itself.
//
// Like the fawn, it owns its sprites and its state: the scene asks it what's
// offered here (offer), hands it E (act), and ticks it (update).
import Phaser from 'phaser';
import { play, made } from '../audio/sound.js';
import { KNIGHT } from '../characters/knight.js';
import { youngSpruces } from './winter.js';
import { brookTexture, bankTexture, branchTexture, BRANCH_LENGTH } from './ice.js';

const ART = 2;
export const BROOK = 112;             // the brook, bank to bank
export const RUNS_TO = 880;           // the young spruces the fox goes off into, past the far bank
export const BRANCH_BACK = 150;       // the branch sticks up out of a drift this far back from the bank
const HOLE = [38, 96];                // where the fox went through: across, from the near bank…
const HOLE_ROWS = [4, 22];            // …and down, from the top of the ice
const AWAY = 150;                     // how far back from the bank he has to be before it dares come out
const HEARS = 330;                    // walking or jumping inside this frightens it
const SETTLES = 1400;                 // that far off and quiet this long, and it starts out
const WET = 0xb0a3a6;                 // its coat soaked dark…
const DRY = 0xc8d2de;                 // …and dry, in the moonlight
const FW = 46, FH = 26;               // its frame
const HEAD_UP = 17;                   // rows of it out of the water, swimming
const LEANS = -24;                    // the branch, stuck in the drift at a slant

// sounds not made yet (tools/audio.mjs) borrow the nearest the forest has, or keep quiet
const sfx = (id, instead) => (made(id) ? id : instead);
const blend = (a, b, t) => {
  const ch = (s) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * t);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
};

export default class FoxInTheIce {
  constructor(scene, b0) {
    this.scene = scene;
    const g = scene.groundY;
    this.b0 = b0;                              // the near bank's edge
    this.b1 = b0 + BROOK;                      // and the far one's
    this.iceY = g - 4;                         // the far edge of the ice, level with the top of the snowfield
    this.h0 = b0 + HOLE[0];
    this.h1 = b0 + HOLE[1];
    this.hole = [(this.h0 + this.h1) / 2, this.iceY + (HOLE_ROWS[0] + HOLE_ROWS[1]) / 2];
    this.cutY = this.iceY + 15;                // the water in the hole: anything below this is under it
    this.branchX = b0 - BRANCH_BACK;
    this.long = BRANCH_LENGTH * ART;           // the branch, on screen
    this.branch = 'lying';                     // lying → carried → laid
    this.stage = 'in';                         // the fox: in → climbing → out → gone
    this.cracked = false;                      // he's felt the ice give under him
    this.seen = false;                         // (and he's seen it, in the water)
    this.busy = false;
    this.quiet = 0;
    this.lastCrack = -1e9;
    this.nextSplash = 0;
    this.nextSlosh = 0;
    this.nextWhine = 0;
    this.settled = 0;
    this.panicking = null;

    // the brook: dark water under a slab of ice, open where the fox went in
    const rows = Math.ceil((scene.H - this.iceY) / ART);
    const brook = brookTexture(scene, 'knight-brook', BROOK / ART, rows,
      { hole: HOLE.map((v) => v / ART), rows: HOLE_ROWS.map((v) => v / ART), offset: b0 / ART });
    scene.add.image(b0, this.iceY, brook).setOrigin(0, 0).setScale(ART).setDepth(2.1);
    // and its banks, the snow coming to a lip and down onto the ice
    bankTexture(scene);
    scene.add.image(b0 - 18, g - 8, 'knight-bank').setOrigin(0, 0).setScale(ART).setDepth(5.65);
    scene.add.image(this.b1 + 18, g - 8, 'knight-bank').setOrigin(1, 0).setScale(ART).setDepth(5.65).setFlipX(true);

    // the long dead branch, its broken end stuck in a drift, slanting up out of it
    branchTexture(scene);
    this.stick = scene.add.image(this.branchX, g - 14, 'knight-branch').setScale(ART).setAngle(LEANS).setDepth(5.5);
    scene.add.image(this.branchX - 36, g + 3, 'knight-drift').setOrigin(0.5, 1).setScale(ART).setDepth(5.62);

    // the fox, at the near edge of the hole, a forepaw up on the ice
    this.foxX = this.h0 + 30;
    this.swimY = this.cutY + (FH - HEAD_UP) * ART;
    this.animal = scene.add.sprite(this.foxX, this.swimY, 'woods-fox', 11).setOrigin(0.5, 1).setScale(ART)
      .setDepth(5.72).setTint(WET).play('fox-swim');
    this.waterline();

    // the young spruces it'll go off into, a long way up the road
    this.coverX = this.b1 + RUNS_TO;
    youngSpruces(scene, this.coverX, 'b', true);

    // the ice won't hold him: a step out onto it and it cracks, and he's back on the bank
    // (and there's no going on past it, before the fox is out)
    this.gate = scene.add.rectangle(b0 + 8, g - 150, 8, 300).setVisible(false);
    scene.physics.add.existing(this.gate, true);
    this.atGate = -1e9;
    this.gateHit = scene.physics.add.collider(scene.player, this.gate, () => { this.atGate = scene.time.now; });
  }

  // the fox is out of the water
  get free() { return this.stage === 'out' || this.stage === 'gone'; }

  // whether (x, y) is in the hole in the ice (and a little round it)
  inHole(x, y) {
    const [hx, hy] = this.hole;
    return ((x - hx) / ((HOLE[1] - HOLE[0]) / 2 + 3)) ** 2 + ((y - hy) / ((HOLE_ROWS[1] - HOLE_ROWS[0]) / 2 + 3)) ** 2 < 1;
  }

  // only what's above the water shows of it: the rest is cut off at the waterline
  waterline() {
    const a = this.animal;
    const rows = (this.cutY - (a.y - FH * ART)) / ART;
    if (rows >= FH) a.setCrop();
    else a.setCrop(0, 0, FW, Math.max(0, rows));
  }

  // where the marker goes, for the tasks
  holeSpot() { return [this.foxX - 20, this.scene.groundY - 74]; }
  branchSpot() { return this.branch === 'lying' && !this.busy ? [this.branchX + 10, this.scene.groundY - 76] : null; }
  bankSpot() { return this.busy ? null : [this.b0 - 24, this.scene.groundY - 80]; }
  backSpot() { return this.stage === 'in' ? [this.b0 - AWAY - 50, this.scene.groundY - 80] : null; }

  // whether he'd be watching it: the branch is across the ice, and it's not out and away yet
  watching() { return this.branch === 'laid' && this.stage !== 'gone'; }

  // what he could do here now: { keys, label, action? }, or null
  offer(px, onGround) {
    if (this.busy || !onGround) return null;
    if (this.branch === 'lying' && this.cracked && Math.abs(px - this.branchX) < 60) return { keys: ['e'], label: 'take the branch', action: 'take' };
    if (this.branch === 'carried' && px > this.b0 - 64 && px < this.b0 + 4) return { keys: ['e'], label: 'slide it out over the ice', action: 'lay' };
    if (this.free && px > this.b0 - 70 && px < this.b0 + 6) return { keys: ['up'], label: 'jump across' };
    return null;
  }

  act(action) {
    if (action === 'take') this.take();
    else if (action === 'lay') this.lay();
  }

  update(px, dt, onGround) {
    const scene = this.scene, now = scene.time.now;
    // the first sight of it, in the water
    if (!this.seen && px > this.b0 - 520) {
      this.seen = true;
      scene.guide.say("it's gone through the ice.", 3200);
    }
    // a foot out onto the ice, at the near bank, and it cracks under him: he's back on the bank
    if (!this.free && onGround && now - this.atGate < 120 && now >= scene.scrambleUntil && this.crack(this.b0 + 18)) {
      scene.push(-170, 300);
      if (!this.cracked) scene.time.delayedCall(700, () => scene.guide.say('too heavy. i need something long.', 3800));
      this.cracked = true;
    }
    // over the brook, once the fox is out: the ice still won't hold him. land on
    // it, or step out on it, and it cracks (or, where it's open, he's in the
    // water) and he's thrown off it, to whichever bank is nearer
    if (this.free && onGround && px > this.b0 + 6 && px < this.b1 - 6 && now >= scene.scrambleUntil) {
      if (px > this.h0 + 4 && px < this.h1 - 4) {
        this.splash(12, px);
        play(scene, sfx('ice-water', 'splash'), { volume: 0.6 });
      } else this.crack(px);
      scene.push(px < (this.b0 + this.b1) / 2 ? -200 : 200, 380, -300);
    }
    // carrying the branch: in his hands, out in front of him
    if (this.branch === 'carried' && !this.busy) this.carry();
    if (this.stage === 'in') this.inTheWater(px, dt, now);
    else if (this.stage === 'climbing' && (px > this.b0 - AWAY + 30 || (scene.loud && Math.abs(px - this.animal.x) < HEARS))) this.slipBack();
  }

  // the branch at his side, in his far hand, the way he's facing
  carry() {
    const k = this.scene.player, way = k.flipX ? -1 : 1;
    this.stick.setPosition(k.x + way * 30, k.y + 13).setFlipX(way < 0).setAngle(way * -7).setDepth(9.9);
  }

  inTheWater(px, dt, now) {
    const scene = this.scene, a = this.animal;
    const near = Math.abs(px - this.foxX);
    const frightened = near < HEARS && scene.loud;
    // it thrashes when he's loud near it, or standing over it at the bank, or
    // the ice has just cracked; otherwise it paddles, slower as it tires
    const panic = frightened || near < 110 || now < this.lastCrack + 2200;
    if (panic !== this.panicking) {
      this.panicking = panic;
      a.play(panic ? 'fox-struggle' : 'fox-swim');
    }
    if (now > this.settled) {
      a.y = this.swimY + Math.round(Math.sin(now / 340) * 1.5);
      this.waterline();
    }
    if (now > this.nextSplash) {
      this.splash(panic ? 5 : 2);
      this.nextSplash = now + (panic ? 380 : 1300) + Math.random() * 500;
      if (panic && near < 640 && now > this.nextSlosh) {
        play(scene, sfx('ice-water', 'splash'), { volume: 0.3, vary: 0.2 });
        this.nextSlosh = now + 1700 + Math.random() * 900;
      }
    }
    if (near < 700 && now > this.nextWhine) {
      if (made('fox-whine')) play(scene, 'fox-whine', { volume: panic ? 0.5 : 0.3, vary: 0.15 });
      this.nextWhine = now + (panic ? 1900 : 4600) + Math.random() * 1600;
    }
    // the branch is across the ice: once he's well back from the bank, and quiet, it comes out
    if (this.branch === 'laid') {
      this.quiet = px < this.b0 - AWAY && !frightened ? this.quiet + dt : 0;
      if (this.quiet > SETTLES) this.climbOut();
    }
  }

  // its forepaws over the end of the branch, and it hauls itself up out of the
  // water onto it; then along it to the bank, low and slow, soaked through,
  // and off it into the snow
  climbOut() {
    const scene = this.scene, a = this.animal, g = scene.groundY;
    this.stage = 'climbing';
    a.play('fox-haul');
    this.climb = scene.tweens.chain({
      targets: a,
      tweens: [
        { y: this.swimY - 10, duration: 520, ease: 'Quad.out',
          onStart: () => this.splash(7), onUpdate: () => this.waterline() },
        // hauling itself along it, its hind end still in the water; and up onto its feet
        { x: this.h0 + 16, y: g + 14, duration: 900, ease: 'Sine.inOut',
          onStart: () => { a.setDepth(8); this.splash(4); },
          onUpdate: () => this.waterline() },
        { x: this.h0 - 14, y: g + 4, duration: 640, ease: 'Sine.out',
          onStart: () => { a.setCrop(); a.play('fox-walk'); a.anims.timeScale = 0.5; this.splash(3); } },
        { x: this.b0 - 24, angle: 0, duration: 2400, ease: 'Sine.inOut', onStart: () => a.setCrop() }
      ],
      onComplete: () => this.onTheBank()
    });
  }

  // he came back, or made a noise: it loses its nerve, and its hold, and it's back in
  slipBack() {
    const scene = this.scene, a = this.animal;
    this.climb?.stop();
    this.stage = 'in';
    this.quiet = 0;
    this.panicking = null;
    this.settled = scene.time.now + 320;
    a.anims.timeScale = 1;
    a.setAngle(0).setDepth(5.72).play('fox-struggle');
    scene.tweens.add({ targets: a, x: this.foxX, y: this.swimY, duration: 260, ease: 'Quad.in',
      onUpdate: () => this.waterline(), onComplete: () => { this.waterline(); this.splash(8); } });
    play(scene, sfx('ice-water', 'splash'), { volume: 0.4 });
  }

  onTheBank() {
    const scene = this.scene, a = this.animal;
    this.stage = 'out';
    a.anims.timeScale = 1;
    // (the way on is open now: he can jump the brook)
    this.gateHit.destroy();
    this.gate.destroy();
    // it shakes the water out of its coat…
    a.play('fox-shake');
    play(scene, sfx('shake-off', 'rustle'), { volume: 0.45 });
    this.spray(a.x, a.y - 18);
    scene.tweens.addCounter({ from: 0, to: 1, duration: 900, onUpdate: (t) => a.setTint(blend(WET, DRY, t.getValue())) });
    // …looks at him a moment…
    scene.time.delayedCall(950, () => a.setFlipX(false).play('fox-idle'));
    // …and away: back out over the ice (it holds a fox), over the hole, up the far bank and off
    scene.time.delayedCall(2500, () => this.runOff());
  }

  runOff() {
    const scene = this.scene, a = this.animal, g = scene.groundY;
    this.stage = 'gone';
    scene.guide.say('good. off you go.', 3000);
    a.setFlipX(true).play('fox-run');
    const from = this.h0 - 14, to = this.h1 + 14, bank = this.b1 + 14;
    scene.tweens.chain({
      targets: a,
      tweens: [
        { x: from, y: g + 4, duration: Math.max(80, (from - a.x) * 3.2) },
        { x: to, duration: 340,
          onStart: () => { a.play('fox-leap'); scene.tweens.add({ targets: a, y: g - 10, duration: 170, ease: 'Quad.out', yoyo: true }); } },
        { x: bank, y: g + 4, duration: (bank - to) * 3.2, onStart: () => a.play('fox-run') },
        { x: this.coverX + 4, duration: (this.coverX + 4 - bank) * 3.4 }
      ],
      onComplete: () => a.setVisible(false)
    });
  }

  // ── what he does, with E ──

  // he goes to where he needs to stand for it, then does it
  stepTo(x, then) {
    const scene = this.scene, k = scene.player, from = k.x;
    if (Math.abs(x - from) < 3) { then(); return; }
    k.setFlipX(x < from).play(`${scene.look}-walk`, true);
    scene.tweens.addCounter({ from, to: x, duration: Math.abs(x - from) * 7,
      onUpdate: (t) => k.body.reset(t.getValue(), k.y),
      onComplete: () => then() });
  }

  // up out of the drift, shedding its snow, and into his hands
  take() {
    const scene = this.scene, k = scene.player;
    this.busy = true;
    const side = k.x < this.branchX ? -1 : 1;
    this.stepTo(this.branchX + side * 34, () => {
      const way = side > 0 ? -1 : 1;                  // (facing it)
      k.setFlipX(way < 0).play(`${KNIGHT}-stoop`);
      scene.time.delayedCall(240, () => k.play(`${KNIGHT}-hold`));
      play(scene, sfx('step-snow', 'rustle'), { volume: 0.5 });
      scene.puff(this.branchX - 30, scene.groundY - 4, 8);
      scene.tweens.add({ targets: this.stick, x: k.x + way * 30, y: k.y + 13, angle: way * -7, duration: 560, ease: 'Sine.inOut',
        onStart: () => this.stick.setDepth(9.9).setFlipX(way < 0),
        onComplete: () => {
          k.play(`${KNIGHT}-idle`);
          this.branch = 'carried';
          this.busy = false;
        } });
    });
  }

  // down onto the ice at the edge of the bank, and slid out across it, its
  // broken end on the snow and its tip out over the hole
  lay() {
    const scene = this.scene, k = scene.player, g = scene.groundY;
    this.busy = true;
    this.stepTo(this.b0 - 34, () => {
      k.setFlipX(false).play(`${KNIGHT}-stoop`);
      const from = this.b0 - 30;
      this.tip = from + this.long;
      scene.tweens.chain({ targets: this.stick, tweens: [
        { x: from + this.long / 2 - 40, y: g - 1, angle: 0, duration: 420, ease: 'Sine.in',
          onStart: () => this.stick.setFlipX(false),
          onComplete: () => play(scene, 'plank', { volume: 0.45 }) },
        { x: from + this.long / 2, duration: 700, ease: 'Quad.out' }
      ], onComplete: () => {
        this.stick.setDepth(5.7);
        k.play(`${KNIGHT}-idle`);
        this.branch = 'laid';
        this.busy = false;
      } });
    });
  }

  // ── the ice, the water ──

  // the ice giving under him: a crack running out through it either way from
  // under his foot, chips of it thrown up, a jolt. (a step at a time: not
  // every moment he stands there)
  crack(x) {
    const scene = this.scene, now = scene.time.now, g = scene.groundY;
    if (now < this.lastCrack + 600) return false;
    this.lastCrack = now;
    play(scene, sfx('ice-crack', 'twig'), { volume: 0.75, vary: 0.1 });
    // (in the brook's own pixels: two of the screen's to one of its)
    const x0 = Math.round(x / ART) * ART, y0 = g + 6;
    const lines = scene.add.graphics().setDepth(5.52);
    const onIce = (cx, cy) => cx > this.b0 + 6 && cx < this.b1 - 8 && cy > this.iceY + 2 && cy < g + 44 && !this.inHole(cx, cy);
    const branch = (dx, dy, length) => {
      let cx = x0, cy = y0;
      for (let i = 0; i < length; i++) {
        cx += dx * ART;
        cy += dy * ART + (Math.random() < 0.3 ? Phaser.Math.Between(-1, 1) * ART : 0);
        if (!onIce(cx, cy)) break;
        lines.fillStyle(0x6f8fac).fillRect(cx, cy + ART, ART, ART);
        lines.fillStyle(0xf4fbff).fillRect(cx, cy, ART, ART);
      }
    };
    branch(-1, 0, 8); branch(1, 0, 9); branch(-1, 1, 6); branch(1, 1, 7); branch(0, 1, 5); branch(1, -1, 3);
    scene.tweens.add({ targets: lines, alpha: 0, delay: 2400, duration: 1600, onComplete: () => lines.destroy() });
    // and chips of it thrown up
    for (let i = 0; i < 6; i++) {
      const chip = scene.add.rectangle(x0 + (Math.random() - 0.5) * 16, y0, 2, 2, 0xe8f3fa).setDepth(12);
      scene.tweens.add({ targets: chip, x: chip.x + (Math.random() - 0.5) * 26, y: y0 - 8 - Math.random() * 14, alpha: 0,
        duration: 420 + Math.random() * 300, ease: 'Quad.out', onComplete: () => chip.destroy() });
    }
    return true;
  }

  // water thrown up round it (or him), and a ring spreading on the water in the hole
  splash(n, x0 = this.animal.x - 18) {
    const scene = this.scene, y0 = this.cutY - 2;
    for (let i = 0; i < n; i++) {
      const drop = scene.add.rectangle(x0 + (Math.random() - 0.5) * 28, y0, 2, 2, Math.random() < 0.5 ? 0xd7e8f4 : 0x9cc0dc).setDepth(5.75);
      scene.tweens.add({ targets: drop, x: drop.x + (Math.random() - 0.5) * 24, duration: 520 });
      scene.tweens.add({ targets: drop, y: y0 - 6 - Math.random() * 14, duration: 260, ease: 'Quad.out', yoyo: true, onComplete: () => drop.destroy() });
    }
    const ring = scene.add.rectangle(this.hole[0], this.cutY, 4, 2, 0x6f93b3, 0.9).setDepth(2.2);
    scene.tweens.add({ targets: ring, scaleX: 7, alpha: 0, duration: 700, ease: 'Quad.out', onComplete: () => ring.destroy() });
  }

  // shaken out of its coat, every way
  spray(x, y) {
    const scene = this.scene;
    for (let i = 0; i < 16; i++) {
      const drop = scene.add.rectangle(x + (Math.random() - 0.5) * 30, y + (Math.random() - 0.5) * 10, 2, 2, 0xcfe2f0).setDepth(12);
      const wait = Math.random() * 700, way = Math.random() < 0.5 ? -1 : 1;
      scene.tweens.add({ targets: drop, x: drop.x + way * (16 + Math.random() * 26), duration: 500, delay: wait });
      scene.tweens.add({ targets: drop, y: drop.y - 6 - Math.random() * 10, duration: 220, delay: wait, ease: 'Quad.out', yoyo: true,
        onComplete: () => drop.destroy() });
    }
  }
}
