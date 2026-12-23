// Bullfinches, three of them, come down in the snow in the storm: puffed up
// into balls against the cold, too cold to fly, out on the open road with the
// wind going straight through them. A small bird can't keep warm in that.
// What Hjalmar has is the size of him, and his cape. Sit down in the snow
// between them and the wind, his back to it, and in his lee they're out of it:
// they stop shivering, and in a while they come to him, in by his feet. Then
// he spreads his cape over them, and sits there with them while the storm
// blows itself out over the three of them, and the snow settles on him.
//
// Come at them the way he walks, or jump, and they try to fly from him: the
// wind has them at once, throws them back down the road and rolls them over
// in the snow, and they're slow to trust him after that. Sit down on the wrong
// side of them, and they're still out in the wind. And he won't walk on and
// leave them out there.
//
// Like the fawn and the fox it owns its sprites and its state: the scene asks
// it what's offered here (offer), hands it E (act), and ticks it (update).
import { play, made } from '../audio/sound.js';
import { KNIGHT } from '../characters/knight.js';
import { bareSheet } from './windblown.js';
import { capeTextures, snowOnHim, SPREAD, SNOWED } from './cape.js';

const ART = 2;
const HEARS = 240;            // walking or jumping inside this, they try to fly from him
const LEE = [16, 120];        // sat down this far past the last of them, upwind, he's between them and the wind
const SETTLES = 1300;         // out of the wind this long, and they come to him
const WARY = 4000;            // after they've tried to fly from him, how long before they'll come near him
const MOON = 0xc8d2de;        // the light on them
const SPOTS = [-46, -56, -66];          // where they sit by him, from where he sits (just past his feet, where the cape comes down)
const UNDER = [-25, -38, -50];          // and in under his cape, when he spreads it (over his legs, the front one looking out)
const OUT = [-62, -77, -92];            // and where they hop out to, after
const HELM = [0, -18];                  // the top of his helm, sitting, from his middle (it's where one of them perches)

// sounds not made yet (tools/audio.mjs) borrow the nearest the forest has, or keep quiet
const sfx = (id, instead) => (made(id) ? id : instead);

export default class BirdsInTheStorm {
  constructor(scene, x) {
    this.scene = scene;
    const g = scene.groundY;
    this.x = x;
    this.floor = g + 3;
    this.stage = 'cold';            // cold → coming → by → under → out → gone
    this.busy = false;
    this.calm = 0;
    this.wary = 0;
    this.fleeing = 0;
    this.wrongSide = 0;
    this.toldSide = false;
    this.nextCall = 0;
    this.seen = false;              // (he's seen them, down in the snow)
    this.welcomed = false;          // (and asked them in out of the wind)

    // the three of them, close together, facing into the wind (the art faces left)
    this.birds = [['bullfinch', -16], ['bullfinch-hen', 0], ['bullfinch', 15]].map(([kind, dx]) => {
      const s = scene.add.sprite(x + dx, this.floor, `woods-${kind}`, 0).setOrigin(0.5, 1).setScale(ART)
        .setDepth(8.6).setTint(MOON).setFlipX(true).play(`${kind}-cold`);
      s.anims.setProgress(Math.random());
      return { s, kind, home: x + dx, moving: false };
    });

    // his cape, when he spreads it over them, and the snow that settles on him
    capeTextures(scene);
    this.cape = scene.add.image(0, 0, 'knight-cape-0').setScale(scene.size).setDepth(10.2).setVisible(false);
    this.inside = scene.add.image(0, 0, 'knight-cape-in-0').setScale(scene.size).setDepth(10.04).setVisible(false);     // (the dark of it, behind them)
    this.snowed = scene.add.image(0, 0, snowOnHim(scene, bareSheet(scene, `${KNIGHT}-sit-sheet`), 39)).setScale(scene.size).setDepth(10.05).setAlpha(0);

    // he won't walk on and leave them out there: a step past and he turns back to them
    this.stay = scene.add.rectangle(x + 330, g - 150, 20, 300).setVisible(false);
    scene.physics.add.existing(this.stay, true);
    this.stayHit = scene.physics.add.collider(scene.player, this.stay, () => {
      scene.player.setFlipX(true);
      this.turnedBack = scene.time.now;
    });
  }

  // he's just come up against the end of the road while they're still out in the storm
  get turningBack() { return this.turnedBack && this.scene.time.now - this.turnedBack < 400; }
  get done() { return this.stage === 'out' || this.stage === 'gone'; }
  // under his cape, or out and away: the storm's had its day
  get sheltered() { return this.stage === 'under' || this.done; }

  centre() { return this.birds.reduce((sum, b) => sum + b.s.x, 0) / this.birds.length; }
  last() { return Math.max(...this.birds.map((b) => b.s.x)); }     // the one furthest up the road, into the wind
  first() { return Math.min(...this.birds.map((b) => b.s.x)); }
  // whether he'd turn to them, sitting down near them
  near(px) { return !this.sheltered && Math.abs(px - this.centre()) < 300; }

  // where the marker goes, for the tasks
  spot() { return [this.centre(), this.scene.groundY - 46]; }
  shelterSpot() { return this.stage === 'cold' ? [this.last() + (LEE[0] + LEE[1]) / 2, this.scene.groundY - 80] : null; }

  // whether he's sitting where he keeps the wind off them: upwind of the last of them, and near
  inLee(px) {
    const ahead = px - this.last();
    return this.scene.sitting && ahead > LEE[0] && ahead < LEE[1];
  }

  // what he could do here now: { keys, label, action?, by? }, or null
  offer(px, onGround) {
    const scene = this.scene;
    if (!onGround || this.busy || this.sheltered) return null;
    if (this.stage === 'by' && scene.sitting) return { keys: ['e'], label: 'spread his cape over them', action: 'cape', by: this };
    const ahead = px - this.last();
    if (this.stage === 'cold' && ahead > LEE[0] && ahead < LEE[1] && !scene.sitting) return { keys: ['down'], label: 'sit down here, between them and the wind' };
    if (this.stage === 'cold' && Math.abs(px - this.centre()) < HEARS + 140 && scene.loud) return { keys: ['shift'], label: 'hold to move gently' };
    return null;
  }

  act(action) {
    if (action === 'cape') this.spreadCape();
  }

  update(px, dt) {
    const scene = this.scene, now = scene.time.now;
    if (!this.seen && Math.abs(px - this.centre()) < 460) {
      this.seen = true;
      scene.guide.say("they're too cold to fly.", 3200);
    }
    if (this.sheltered) { if (this.stage === 'under') this.underTheCape(now); return; }

    // he frightens them: they try to fly from him, and the wind has them
    if (scene.loud && Math.abs(px - this.centre()) < HEARS && now > this.fleeing) { this.flee(); return; }
    if (now < this.fleeing) return;

    const lee = this.inLee(px);
    if (this.stage === 'cold') {
      // out of the wind behind him: still at once, and after a while they come to him
      this.calm = lee && now > this.wary ? this.calm + dt : 0;
      this.birds.forEach((b) => { if (!b.moving) this.pose(b, lee ? 'snug' : 'cold'); });
      if (this.calm > SETTLES) this.comeToHim(px);
      else if (!lee && scene.storm.gusted) this.buffet();
      // sat down on the wrong side of them: they're still out in it
      const behind = this.first() - px;
      this.wrongSide = scene.sitting && behind > 0 && behind < 200 ? this.wrongSide + dt : 0;
      if (this.wrongSide > 1600 && !this.toldSide) {
        this.toldSide = true;
        scene.guide.tip(['down'], 'not there: between them and the wind', 5600);
      }
    } else if (!lee) {
      // he's got up: they're out in it again, where they are
      this.stage = 'cold';
      this.calm = 0;
      this.birds.forEach((b) => b.s.setDepth(8.6));
    } else if (this.stage === 'coming' && this.birds.every((b) => !b.moving)) {
      this.stage = 'by';
    }

    // a thin call now and then, cold and small
    if (Math.abs(px - this.centre()) < 700 && now > this.nextCall) {
      if (made('finch-call')) play(scene, 'finch-call', { volume: this.stage === 'cold' ? 0.45 : 0.25, vary: 0.12 });
      this.nextCall = now + 2600 + Math.random() * 2400;
    }
  }

  pose(b, how) {
    const key = `${b.kind}-${how}`;
    if (b.s.anims.currentAnim?.key !== key) b.s.play(key);
  }

  // they try to fly from him, and the storm throws them back down the road,
  // over and over in the snow; then huddled again where they've come down,
  // and wary of him a while
  flee() {
    const scene = this.scene, now = scene.time.now;
    this.stage = 'cold';
    this.calm = 0;
    this.fleeing = now + 1500;
    this.wary = now + WARY;
    play(scene, 'wings', { volume: 0.5 });
    const lowest = this.x - 180;
    this.birds.forEach((b, i) => {
      this.settle(b);
      b.moving = true;
      const to = Math.max(lowest + i * 14, b.s.x - 40 - Math.random() * 30);
      b.s.setFlipX(true);
      this.pose(b, 'flutter');
      scene.tweens.add({ targets: b.s, x: to, duration: 760, delay: i * 60, ease: 'Quad.out' });
      scene.tweens.chain({
        targets: b.s,
        tweens: [
          { y: this.floor - 16 - Math.random() * 12, duration: 240, delay: i * 60, ease: 'Quad.out' },
          { y: this.floor, duration: 300, ease: 'Quad.in' }
        ],
        onComplete: () => {
          this.pose(b, 'cold');
          this.roll(b, null, 420, () => { b.home = b.s.x; b.moving = false; });
        }
      });
    });
  }

  // a gust: it pushes them all back a little, and rolls one of them right over
  buffet() {
    const scene = this.scene;
    const roll = this.birds[Math.floor(Math.random() * this.birds.length)];
    this.birds.forEach((b) => {
      if (b.moving) return;
      b.moving = true;
      if (b === roll) {
        this.roll(b, b.home - 22, 520, () => this.hopTo(b, b.home, () => { b.moving = false; }));
      } else {
        scene.tweens.add({ targets: b.s, x: b.home - 3 - Math.random() * 4, angle: -12, duration: 220, yoyo: true, hold: 260,
          ease: 'Sine.out', onComplete: () => { b.s.setAngle(0); b.moving = false; } });
      }
    });
  }

  // over and over in the snow, the way the wind rolls it (round its middle,
  // not its feet), to `x` if there is one; then `then`
  roll(b, x, duration, then) {
    const s = b.s, half = (s.height * s.scaleY) / 2;
    s.setOrigin(0.5, 0.5).setY(this.floor - half);
    this.scene.tweens.add({ targets: s, angle: -360, duration, ease: 'Quad.out', ...(x === null ? {} : { x }),
      onComplete: () => { s.setAngle(0).setOrigin(0.5, 1).setY(this.floor); then(); } });
  }

  // whatever it was doing, stopped, and sat right way up on the snow (and any
  // hops it had still to make, forgotten)
  settle(b) {
    b.token = (b.token || 0) + 1;
    this.scene.tweens.killTweensOf(b.s);
    b.s.setAngle(0).setOrigin(0.5, 1).setY(this.floor);
  }

  // a hop at a time to `x`, then `then`
  hopTo(b, x, then, token = b.token) {
    const scene = this.scene;
    if (token !== b.token) return;
    if (Math.abs(x - b.s.x) < 2) { b.s.x = x; then(); return; }
    b.s.setFlipX(x > b.s.x);
    this.pose(b, 'hop');
    const to = Math.abs(x - b.s.x) <= 13 ? x : b.s.x + Math.sign(x - b.s.x) * 12;
    scene.tweens.add({ targets: b.s, x: to, duration: 200 });
    scene.tweens.add({ targets: b.s, y: this.floor - 6, duration: 100, yoyo: true, ease: 'Quad.out',
      onComplete: () => { b.s.y = this.floor; scene.time.delayedCall(70, () => this.hopTo(b, x, then, token)); } });
  }

  // in out of the wind, one after another, to sit by his feet, facing out
  comeToHim(px) {
    const scene = this.scene, way = scene.player.flipX ? -1 : 1;     // (the way he's facing: to them)
    this.stage = 'coming';
    if (!this.welcomed) {
      this.welcomed = true;
      scene.guide.say('come on. out of the wind.', 3200);
    }
    // (the nearest of them to him to the place nearest him)
    const order = this.fromHim();
    order.forEach((b, i) => {
      this.settle(b);
      b.moving = true;
      b.s.setDepth(10.1);
      scene.time.delayedCall(i * 380, () => this.hopTo(b, px - way * SPOTS[i], () => {
        b.home = b.s.x;
        b.s.setFlipX(way > 0);
        this.pose(b, 'snug');
        b.moving = false;
      }));
    });
  }

  // the three of them, the nearest to him first
  fromHim() {
    const k = this.scene.player;
    return [...this.birds].sort((a, b) => Math.abs(a.s.x - k.x) - Math.abs(b.s.x - k.x));
  }

  // his cape, round from his back and out over them, down to the snow; and
  // then nothing to do but sit there with them while the storm goes over
  spreadCape() {
    const scene = this.scene, k = scene.player;
    this.stage = 'under';
    this.busy = true;
    this.coveredAt = null;
    this.peeks = 0;
    k.setVelocityX(0).play(`${KNIGHT}-sit-out`);
    // (from the cape on his back: it comes round him as it shows, so the first,
    // smallest steps, which are only a lump over his lap, are never seen alone)
    this.cape.setPosition(k.x, k.y).setFlipX(k.flipX).setTexture('knight-cape-2').setVisible(true).setAlpha(0);
    this.inside.setPosition(k.x, k.y).setFlipX(k.flipX).setTexture('knight-cape-in-2').setVisible(true).setAlpha(0);
    this.snowed.setPosition(k.x, k.y).setFlipX(k.flipX).setAlpha(0);
    play(scene, sfx('cape', 'rustle'), { volume: 0.55 });
    scene.tweens.add({ targets: [this.cape, this.inside], alpha: 1, duration: 220 });
    scene.tweens.add({ targets: scene.blown, gathered: 1, duration: 220 });          // (it's the one off his back)
    SPREAD.forEach((_, i) => { if (i > 2) scene.time.delayedCall(20 + (i - 2) * 110, () => this.step(i)); });
    // in under it, close up to him
    const way = k.flipX ? -1 : 1;
    this.fromHim().forEach((b, i) => {
      b.s.setDepth(10.1);
      scene.time.delayedCall(120 + i * 130, () => this.hopTo(b, k.x - way * UNDER[i], () => {
        b.s.setFlipX(way > 0);
        this.pose(b, 'snug');
      }));
    });
    scene.time.delayedCall(20 + (SPREAD.length - 2) * 110, () => {
      this.coveredAt = scene.time.now;
      scene.done('birds-cape');
      // and the storm can go now: it blows itself out over them
      scene.storm.toward(0);
      scene.tweens.add({ targets: this.snowed, alpha: 1, duration: 5600, delay: 600 });
      scene.tweens.add({ targets: scene.blown, snow: 1, duration: 5600, delay: 600 });
    });
  }

  // the cape as far round as step `i` of it (cape.js: SPREAD)
  step(i) {
    this.cape.setTexture(`knight-cape-${i}`);
    this.inside.setTexture(`knight-cape-in-${i}`);
  }

  // the storm going over: the snow settling on the cape, a small head
  // coming out under its edge now and then to look; and when it's done, out
  underTheCape(now) {
    if (this.coveredAt === null) return;
    const scene = this.scene, t = now - this.coveredAt, way = scene.player.flipX ? -1 : 1;
    const settled = SNOWED.filter((_, i) => t > 1300 + i * 1400).length;
    if (settled > 0) this.cape.setTexture(`knight-cape-snow-${settled - 1}`);
    const [inner, middle, front] = this.fromHim();
    if (this.peeks === 0 && t > 2300) {
      this.peeks = 1;
      // the middle one, its head out from under, to look: and back in
      scene.tweens.add({ targets: middle.s, x: middle.s.x + way * 6, duration: 280, yoyo: true, hold: 1100, ease: 'Sine.out' });
      if (made('finch-call')) play(scene, 'finch-call', { volume: 0.25 });
    }
    if (this.peeks === 1 && t > 4200) {
      this.peeks = 2;
      front.s.setFlipX(way < 0);                                       // the one at the front turns its head
      scene.time.delayedCall(700, () => front.s.setFlipX(way > 0));
    }
    if (this.peeks === 2 && t > 5200) {
      this.peeks = 3;
      inner.s.play(`${inner.kind}-cold`);                              // a shiver, snug as it is
      scene.time.delayedCall(450, () => this.pose(inner, 'snug'));
    }
    if (t > 7600 && scene.storm.level < 0.06) this.comeOut();
  }

  // the storm's gone over: the cape back off them, the snow shaken off it, and
  // the three of them out on the snow, a shake, a look round; one of them up on
  // his helm a moment; and away, all three
  comeOut() {
    const scene = this.scene, k = scene.player, g = scene.groundY;
    this.stage = 'out';
    scene.done('birds-wait');
    scene.storm.stop();
    const way = k.flipX ? -1 : 1;                                     // (which way is in front of him)
    // the cape back round him, and off; the snow coming off it, and off him
    play(scene, sfx('cape', 'rustle'), { volume: 0.5 });
    // (gathered back round him as it goes, the way it came)
    [...SPREAD.keys()].reverse().slice(0, 5).forEach((i, n) => scene.time.delayedCall(n * 85, () => this.step(i)));
    scene.tweens.add({ targets: [this.cape, this.inside], alpha: 0, duration: 400, delay: 40, onComplete: () => { this.cape.setVisible(false); this.inside.setVisible(false); } });
    scene.tweens.add({ targets: scene.blown, gathered: 0, duration: 400, delay: 40 });
    scene.tweens.add({ targets: scene.blown, snow: 0, duration: 260, delay: 300 });
    // (along the top of it, from behind him to the snow in front)
    [[-24, -21], [-6, -28], [12, -26], [30, -17], [48, -9]].forEach(([dx, dy], i) => scene.time.delayedCall(60 + i * 70, () => scene.puff(k.x + way * dx, g + dy, 6)));
    scene.tweens.add({ targets: this.snowed, alpha: 0, duration: 260, delay: 300, onStart: () => scene.puff(k.x, k.y - 30, 8) });

    const order = this.fromHim();
    order.forEach((b, i) => {
      // out onto the snow in front of him, up on its legs…
      scene.time.delayedCall(320 + i * 160, () => this.hopTo(b, k.x - way * OUT[i], () => {
        b.s.setFlipX(way > 0);
        this.pose(b, 'sleek');
      }));
      // …and the snow shaken out of its feathers
      scene.time.delayedCall(1200 + i * 220, () => {
        b.s.play(`${b.kind}-shake`);
        this.shakeOff(b.s.x, b.s.y - 10);
        b.s.once('animationcomplete', () => this.pose(b, 'sleek'));
      });
    });
    scene.time.delayedCall(1500, () => play(scene, 'chirp', { volume: 0.5 }));

    // the nearest of them up onto his helm, for a moment
    const perched = order[0], [hx, hy] = [k.x + way * HELM[0], k.y + HELM[1]];
    scene.time.delayedCall(2300, () => {
      perched.s.setFlipX(hx > perched.s.x).setDepth(10.3);
      this.pose(perched, 'fly');
      play(scene, 'wings', { volume: 0.35 });
      scene.tweens.add({ targets: perched.s, x: hx, duration: 560, ease: 'Sine.inOut' });
      scene.tweens.chain({ targets: perched.s, tweens: [
        { y: hy - 16, duration: 380, ease: 'Quad.out' },
        { y: hy, duration: 180, ease: 'Quad.in' }
      ], onComplete: () => {
        perched.s.setFlipX(way > 0);
        this.pose(perched, 'sleek');
        scene.time.delayedCall(500, () => scene.guide.say('...hello up there.', 3000));
      } });
    });
    // the other two look up at it, and at him
    scene.time.delayedCall(3100, () => order.slice(1).forEach((b) => b.s.setFlipX(way < 0)));
    scene.time.delayedCall(3900, () => play(scene, 'chirp', { volume: 0.35 }));

    // and away up the road, all three, over the trees
    scene.time.delayedCall(4700, () => {
      play(scene, 'wings', { volume: 0.5 });
      order.forEach((b, i) => scene.time.delayedCall(i * 170, () => {
        b.s.setFlipX(true).setDepth(10.3);
        this.pose(b, 'fly');
        // (out over the top of the screen before they're gone: never vanishing in the air)
        const time = 2600 + i * 200;
        scene.tweens.add({ targets: b.s, x: b.s.x + 640 + i * 80, duration: time, ease: 'Sine.in' });
        scene.tweens.add({ targets: b.s, y: -50 - i * 30, duration: time, ease: 'Sine.inOut',
          onComplete: () => b.s.setVisible(false) });
      }));
    });
    // he gets up again, and the road's open
    scene.time.delayedCall(5400, () => {
      this.stage = 'gone';
      this.busy = false;
      this.stayHit.destroy();
      this.stay.destroy();
    });
  }

  // snow shaken out of a bird's feathers, every way
  shakeOff(x, y) {
    const scene = this.scene;
    for (let i = 0; i < 8; i++) {
      const bit = scene.add.rectangle(x + (Math.random() - 0.5) * 12, y + (Math.random() - 0.5) * 6, 2, 2, 0xeef3f8).setDepth(12);
      scene.tweens.add({ targets: bit, x: bit.x + (Math.random() - 0.5) * 30, y: bit.y - 4 - Math.random() * 8, alpha: 0,
        duration: 380 + Math.random() * 200, ease: 'Quad.out', onComplete: () => bit.destroy() });
    }
  }
}
