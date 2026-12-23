// After everything else on his road has run from him: an old badger that
// doesn't. Its eyes have gone cloudy with age, and it can't see the great red
// shape coming. It can hear, though: walk the way he walks, in all that armour,
// or jump, and it hunches up where it is, its fur on end, and won't move again
// till it's been quiet a while.
//
// It's lost. Its sett, under the roots of a dead tree, snowed shut in the
// night, and it keeps coming back to where its door should be, scraping at the
// snow, and wandering off again. He digs the door out (hold E). It smells home,
// and comes; and on the way past it stops at him and puts its nose to his
// hand, and goes in.
//
// Like the other animals on his road, it owns its sprites and its state: the
// scene asks it what's offered here (offer), hands it E while he digs (hold),
// and ticks it (update).
import { play, made } from '../audio/sound.js';
import { KNIGHT } from '../characters/knight.js';
import { wintry } from './winter.js';
import { settTextures, SETT_W, SETT_H, DOOR } from './sett.js';

const ART = 2;
const HEARS = 270;          // walking or jumping inside this frightens it
const WARY = 2200;          // and it stays hunched up this long after the last noise
const SHUFFLE = 30;         // how fast it potters about (on screen, a second)
const HOMEWARD = 40;        // and how fast it goes home
const NOSE = 38;            // its nose, from its middle
const DIG = 2800;           // how long digging the door out takes, holding E
const SCOOP = 640;          // a double handful of snow, flung back behind him
const GAP = 2800;           // between one thing he says here and the next
const TINT = 0xc8d2de;      // the moonlight on its coat
const DARK = 0x1c202a;      // and what's left of it, going in under the root

const blend = (a, b, t) => {
  const ch = (s) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * t);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
};

export default class OldBadger {
  constructor(scene, x) {
    this.scene = scene;
    const g = scene.groundY;
    this.x = x;                                              // the middle of its sett
    this.floor = g + 2;
    this.doorX = x + (DOOR.cx - SETT_W / 2) * ART;          // the middle of its door
    this.digX = this.doorX - 34;                             // where he stands to dig it out
    this.scrapeX = this.doorX - 14 - NOSE;                   // where it stands, nose to the snow in the door
    this.leftmost = this.doorX - 340;                        // and how far off it wanders
    this.stage = 'lost';                                     // lost → smelling → coming → hello → going → home
    this.dug = 0;
    this.digging = false;
    this.nextScoop = 0;
    this.knows = false;                                      // he's seen where its door is
    this.said = 0;
    this.saidAt = -1e9;
    this.afraidUntil = 0;
    this.wasAfraid = false;
    this.tipped = false;
    this.plan = [];
    this.doing = null;
    this.scraping = false;
    this.nextFleck = 0;

    // the dead tree it lives under, and its home dug in under the roots
    settTextures(scene);
    scene.add.image(x + 22, g + 4, wintry(scene, 'woods-snag')).setOrigin(0.5, 1).setScale(ART).setDepth(3);
    this.sett = scene.add.image(x, g + 4, 'knight-sett').setOrigin(0.5, 1).setScale(ART).setDepth(6.5);
    this.plug = scene.add.image(x, g + 4, 'knight-sett-plug').setOrigin(0.5, 1).setScale(ART).setDepth(6.55);
    this.mouth = scene.add.image(x, g + 4, 'knight-sett-mouth').setOrigin(0.5, 1).setScale(ART).setDepth(6.7);
    // the snow he digs out of its door, heaped up behind him
    this.heap = scene.add.image(this.digX - 62, g + 3, 'knight-drift').setOrigin(0.5, 1).setScale(ART, 0).setDepth(6.2);

    // the badger, nosing about in the snow in front of it
    this.animal = scene.add.sprite(this.scrapeX - 130, this.floor, 'woods-badger').setOrigin(0.5, 1).setScale(ART)
      .setDepth(8).setTint(TINT).setFlipX(true);
    this.next();

    // he won't walk on and leave it out in the cold
    this.stay = scene.add.rectangle(x + 150, g - 150, 20, 300).setVisible(false);
    scene.physics.add.existing(this.stay, true);
    scene.physics.add.collider(scene.player, this.stay, () => {
      if (this.stage === 'home') return;
      scene.player.setFlipX(true);
      this.turnedBack = scene.time.now;
    });
  }

  get home() { return this.stage === 'home'; }
  get open() { return this.stage !== 'lost'; }

  // he's just come up against the end of the road while it's still out in the cold
  get turningBack() { return this.turnedBack && this.scene.time.now - this.turnedBack < 400; }

  // whether he's by it (to sit down facing it)
  near(px) { return this.stage !== 'home' && Math.abs(px - this.animal.x) < 300; }

  // where the markers go, for the tasks
  spot() { return this.stage === 'lost' ? [this.animal.x, this.scene.groundY - 54] : null; }
  doorSpot() { return this.stage === 'lost' && !this.digging ? [this.doorX, this.scene.groundY - 64] : null; }

  // what he could do here now: { keys, label, action? }, or null
  offer(px, onGround) {
    const scene = this.scene;
    if (!onGround || this.stage === 'home' || this.stage === 'going') return null;
    if (this.stage === 'lost' && this.knows && Math.abs(px - this.digX) < 44 && !scene.sitting) {
      return { keys: ['e'], label: 'hold to dig out its door', action: 'dig', by: this };
    }
    if (this.stage === 'lost' && scene.loud && Math.abs(px - this.animal.x) < HEARS + 120) return { keys: ['shift'], label: 'hold to move gently' };
    if (this.stage !== 'lost' && !scene.sitting && Math.abs(px - this.doorX) < 240) return { keys: ['down'], label: 'sit down, and keep still' };
    return null;
  }

  act() { /* (its one thing is held, not pressed: hold) */ }

  update(px, dt) {
    if (this.stage === 'home') return;
    const scene = this.scene, now = scene.time.now, a = this.animal;
    // a noise near it, and it hunches up where it is, its fur on end, till it's been quiet a while
    if (scene.loud && Math.abs(px - a.x) < HEARS && this.stage !== 'going') {
      if (now >= this.afraidUntil) {
        a.play('badger-afraid');
        play(scene, 'rustle', { volume: 0.2, vary: 0.25 });
      }
      this.afraidUntil = now + WARY;
      if (!this.tipped) {
        this.tipped = true;
        scene.time.delayedCall(700, () => scene.guide.tip(['shift'], 'hold to move gently', 5200));
      }
    }
    const afraid = now < this.afraidUntil;
    this.talk(px, now, afraid);
    if (afraid) {
      this.wasAfraid = true;
      if (this.doing && this.doing.until !== undefined) this.doing.until += dt;   // (what it was doing waits)
      return;
    }
    if (this.wasAfraid) {
      this.wasAfraid = false;
      this.again();
    }

    const step = this.doing;
    if (!step) return;
    if (step.until !== undefined) {
      if (step.scrape && now > this.nextFleck) { this.fleck(); this.nextFleck = now + 360; }
      if (now >= step.until) this.next();
      return;
    }
    if (step.enter) { this.goingIn(dt); return; }
    if (step.walk === undefined) return;
    const dir = Math.sign(step.walk - a.x) || 1;
    // lost, it won't walk into him: it stops short of him, nose up, and turns away
    if (this.stage === 'lost' && (px - a.x) * dir > 0 && Math.abs(px - (a.x + dir * NOSE)) < 54) {
      const back = dir > 0 ? Math.max(this.leftmost, a.x - 130) : Math.min(this.scrapeX - 60, a.x + 130);
      this.plan = [{ listen: 1500 }, { walk: back }, { sniff: 1200 }];
      this.next();
      return;
    }
    // going home, and he's in its way: it stops at him, and puts its nose to his hand
    if (this.stage === 'coming' && dir > 0 && px > a.x && px < this.doorX + 24 && a.x + NOSE >= px - (scene.sitting ? 28 : 14)) {
      this.stage = 'hello';
      this.plan = [{ sniff: 2900, hello: true }, { stage: 'going' }, { walk: this.scrapeX }, { enter: true }];
      this.next();
      return;
    }
    const move = (this.stage === 'lost' ? SHUFFLE : HOMEWARD) * dt / 1000;
    if (Math.abs(step.walk - a.x) <= move) {
      a.x = step.walk;
      this.next();
      return;
    }
    a.x += dir * move;
  }

  // what he says, here: once each, one after another, as he sees how it is with it
  talk(px, now, afraid) {
    if (now < this.saidAt + GAP) return;
    const scene = this.scene, a = this.animal;
    const said = () => { this.said += 1; this.saidAt = now; };
    if (this.said === 0 && !afraid && Math.abs(px - a.x) < 400) {
      said();
      scene.guide.say("you're not running.", 3000);
    } else if (this.said === 1 && (Math.abs(px - a.x) < 260 || Math.abs(px - this.doorX) < 200)) {
      said();
      scene.guide.say("you can't see me, can you.", 3400);
    } else if (this.said === 2 && this.stage === 'lost' && (Math.abs(px - this.doorX) < 190 || (this.scraping && Math.abs(px - this.doorX) < 520))) {
      said();
      this.knows = true;
      scene.guide.say("your home's under the snow.", 3600);
    }
  }

  // the next thing it does
  next() {
    const scene = this.scene, a = this.animal, now = scene.time.now;
    this.scraping = false;
    if (!this.plan.length) {
      if (this.stage !== 'lost') { this.doing = null; return; }
      this.wander();
    }
    const step = this.doing = this.plan.shift();
    if (step.stage) {
      this.stage = step.stage;
      if (step.stage === 'going') this.goHome();
      this.next();
      return;
    }
    if (step.face !== undefined) {
      a.setFlipX(step.face > a.x);
      this.next();
      return;
    }
    if (step.listen) step.until = now + step.listen;
    if (step.sniff) step.until = now + step.sniff;
    if (step.scrape) {
      step.until = now + step.scrape;
      this.scraping = true;
      a.setFlipX(true);
    }
    if (step.walk !== undefined) a.setFlipX(step.walk > a.x);
    if (step.hello) this.hello();
    this.again();
  }

  // (the right look for what it's doing: again, after a fright)
  again() {
    const step = this.doing, a = this.animal;
    if (!step) return;
    if (step.walk !== undefined || step.enter) a.play('badger-walk', true);
    else if (step.listen) a.play('badger-idle', true);
    else if (step.sniff || step.scrape) a.play('badger-sniff', true);
  }

  // lost: back to where its door was, nose at the snow, and off again, nosing about
  wander() {
    const away = Math.round(this.leftmost + Math.random() * (this.scrapeX - 170 - this.leftmost));
    this.plan = [{ walk: this.scrapeX }, { scrape: 2000 }, { walk: away }, { sniff: 1300 }, { listen: 1900 }];
  }

  // snow scraped off the drift in its door, a little at a time
  fleck() {
    const scene = this.scene, a = this.animal;
    const way = a.flipX ? 1 : -1, x = a.x + way * (NOSE - 3), y = this.floor - 6;
    for (let i = 0; i < 3; i++) {
      const bit = scene.add.rectangle(x + (Math.random() - 0.5) * 6, y, 2, 2, 0xeef3f8).setDepth(8.1);
      scene.tweens.add({ targets: bit, x: bit.x - way * (6 + Math.random() * 12), y: y - 4 - Math.random() * 8, alpha: 0,
        duration: 360 + Math.random() * 200, ease: 'Quad.out', onComplete: () => bit.destroy() });
    }
  }

  // ── his part: digging the door out ──

  // holding E where he can reach the door: double handfuls of snow out of it,
  // flung back behind him (he can let go, and it stays dug as far as he got)
  hold(held, dt) {
    const scene = this.scene, k = scene.player, now = scene.time.now;
    if (this.stage !== 'lost' || !this.knows || !held || Math.abs(k.x - this.digX) > 44) {
      if (this.digging) k.play(`${KNIGHT}-idle`);
      this.digging = false;
      this.nextScoop = 0;
      return false;
    }
    this.digging = true;
    // (up to it first, if he isn't quite there)
    const off = this.digX - k.x;
    if (Math.abs(off) > 5 && this.dug < 1) {
      k.setFlipX(off < 0).setVelocityX(Math.sign(off) * 90);
      k.anims.play(`${KNIGHT}-walk`, true);
      this.nextScoop = 0;
      return true;
    }
    k.setVelocityX(0).setFlipX(false);
    k.anims.play(`${KNIGHT}-dig`, true);
    if (now >= this.nextScoop) {
      this.nextScoop = now + SCOOP;
      scene.time.delayedCall(330, () => this.fling());
    }
    this.dug = Math.min(1, this.dug + dt / DIG);
    const rows = DOOR.floor - DOOR.shut + 1, gone = Math.round(this.dug * rows);
    this.plug.setCrop(0, DOOR.shut + gone, SETT_W, SETT_H - DOOR.shut - gone);
    this.heap.setScale(ART, ART * Math.min(1, this.dug * 1.3));
    if (this.dug >= 1) this.opened();
    return this.stage === 'lost';
  }

  // a double handful of snow, up over his shoulder and down behind him
  fling() {
    const scene = this.scene, k = scene.player, g = scene.groundY;
    if (made('step-snow')) play(scene, 'step-snow', { volume: 0.4, vary: 0.25 });
    else play(scene, 'earth', { volume: 0.35, vary: 0.2 });
    const x0 = k.x + 16, y0 = g - 20;
    for (let i = 0; i < 8; i++) {
      const bit = scene.add.rectangle(x0 + (Math.random() - 0.5) * 10, y0, 2 + Math.round(Math.random()) * 2, 2, 0xeef3f8, 0.95).setDepth(12);
      const toX = this.heap.x + (Math.random() - 0.5) * 44, top = y0 - 40 - Math.random() * 26;
      const time = 560 + Math.random() * 160;
      scene.tweens.add({ targets: bit, x: toX, duration: time });
      scene.tweens.chain({ targets: bit, tweens: [
        { y: top, duration: time * 0.45, ease: 'Quad.out' },
        { y: g - 2 - Math.random() * 6, duration: time * 0.55, ease: 'Quad.in' },
        { alpha: 0, duration: 260 }
      ], onComplete: () => bit.destroy() });
    }
  }

  // the door's open: it stops where it is, and lifts its nose. it can smell home
  opened() {
    const scene = this.scene, k = scene.player;
    this.stage = 'smelling';
    this.digging = false;
    this.plug.setVisible(false);
    k.play(`${KNIGHT}-idle`);
    scene.puff(this.doorX, scene.groundY - 8, 10);
    play(scene, 'rustle', { volume: 0.3 });
    this.afraidUntil = 0;
    this.plan = [{ face: this.doorX }, { listen: 1700 }, { stage: 'coming' }, { walk: this.scrapeX }, { stage: 'going' }, { enter: true }];
    this.next();
  }

  // its nose to his hand (or his boot, if he's standing)
  hello() {
    const scene = this.scene, k = scene.player, a = this.animal;
    a.setFlipX(true);
    if (!scene.sitting && !scene.moving) k.setFlipX(a.x < k.x);
    scene.time.delayedCall(500, () => { if (this.stage === 'hello') scene.guide.say('...hello.', 2600); });
  }

  // on, past him, to its door
  goHome() {
    const scene = this.scene, k = scene.player;
    if (Math.abs(k.x - this.animal.x) < 600) scene.guide.say('go on. home.', 3000);
    if (scene.sitting) scene.time.delayedCall(900, () => { if (scene.sitting) k.setFlipX(this.doorX < k.x); });
  }

  // in under the root, into the dark, and gone
  goingIn(dt) {
    const a = this.animal, to = this.x - 6, from = this.doorX - 30;
    if (a.depth !== 6.6) a.setDepth(6.6).setFlipX(true);
    a.x = Math.min(to, a.x + HOMEWARD * 0.7 * dt / 1000);
    const t = Math.max(0, Math.min(1, (a.x - from) / (to - from)));
    a.setTint(blend(TINT, DARK, Math.min(1, t * 1.4))).setAlpha(1 - Math.max(0, t - 0.35) / 0.65);
    if (a.x >= to) this.atHome();
  }

  atHome() {
    const scene = this.scene;
    this.stage = 'home';
    this.doing = null;
    this.animal.setVisible(false);
    this.stay.destroy();
    play(scene, 'rustle', { volume: 0.18 });
  }
}
