import Phaser from 'phaser';
import { play } from '../audio/sound.js';
import { KNIGHT } from '../characters/knight.js';
import { STRETCHES, stretch } from './road.js';

// Who else is about on the road. Nobody here needs your help, there's nothing
// to press and nothing is counted: great tits pecking on the path, hares, frogs
// on the banks, butterflies, a trout jumping, a deer standing a long way off in
// the mist, a leaf coming down off a birch.
//
// But they notice how you come. Stride up and they're gone; walk gently (hold
// shift), or stop and stand a while, and they let you by, and a hare may
// even come and have a look at you. It's what the whole road is about, found
// out by yourself.

const ART = 2;
const AWAKE = 1000;           // px either side of you: further off than that, nobody moves
const STARTLED = 150;         // how near you get, striding, before the tits go up
const HARE_BOLTS = 210;
const HARE_COMES = 150;       // stand still this near a hare…
const HARE_WAIT = 1700;       // …for this long, and it comes over
const FROG_JUMPS = 90;
const DUSK = 0.4;             // of the evening: they've gone to bed

const { Between, FloatBetween } = Phaser.Math;
const pick = (list) => list[Math.floor(Math.random() * list.length)];

export default class Life {
  // `birches`: where the birches along the road stand (their leaves come down)
  constructor(scene, birches) {
    this.scene = scene;
    this.birches = birches;
    this.feared = scene.characterId === KNIGHT;      // from the red knight, everyone runs (see knight/)
    this.tits = [];
    this.hares = [];
    this.frogs = [];
    this.butterflies = [];
    this.does = [];
    this.nextLeaf = 0;
    this.nextTrout = 0;

    this.settle();
    this.farOff();
  }

  floor(x) { return this.scene.hills.surfaceAt(x) + 2; }

  // ── where everyone is ──

  settle() {
    const { scene } = this;
    const at = (id, along) => { const s = stretch(id); return s.from + (s.to - s.from) * along; };

    // tits on the path, in the quiet between one thing and the next
    [['past-the-carrots', 0.45, 3], ['past-the-fox', 0.3, 2], ['over-the-river', 0.5, 4], ['past-the-stones', 0.35, 2],
      ['past-the-thorns', 0.6, 3], ['past-the-pond', 0.55, 3], ['sunset-ridge', 0.3, 2]]
      .forEach(([id, along, many]) => this.flock(at(id, along), many));

    // hares, at the side of it
    [['past-the-carrots', 0.82], ['over-the-river', 0.82], ['past-the-thorns', 0.3], ['past-the-pond', 0.25]]
      .forEach(([id, along]) => this.hare(at(id, along)));

    // frogs, wherever there's water to jump into: [where it sits, which way the water is]
    [[scene.lakeCenterX - 96, 1], [scene.lakeCenterX + 20, 1], [scene.crossX + scene.crossWidth / 2 + 26, -1],
      [scene.duckPondX + 130, -1], [scene.boardwalk.bogR + 26, -1]]
      .forEach(([x, way]) => this.frog(x, way));

    // butterflies, over the flowers
    STRETCHES.filter((s) => s.walk && stretch(s.id).from < scene.stagX).forEach((s, i) => {
      for (let n = 0; n < 2; n++) this.butterfly(at(s.id, 0.2 + 0.5 * n + 0.1 * (i % 3)), pick(['a', 'b', 'c']));
    });
    [-170, 60, 210].forEach((dx, i) => this.butterfly(scene.restTreeX + dx, 'abc'[i]));
  }

  // a doe a long way off between the trees, before you've met any deer. on a
  // layer of her own that slides by slowly, so she's put where she'll come into
  // view as you get to `x` on the road; she looks up, and by and by walks on
  farOff() {
    const { scene } = this;
    const FACTOR = 0.4;                               // the pace of the nearest line of trees
    // (where the road is flat: a rise would hide her. the second one comes by
    // while you're resting under the big tree)
    [stretch('past-the-stones').from + 1000, scene.restTreeX - 20].forEach((x) => {
      const { width } = scene.scale;
      const doe = scene.add.sprite(width * 0.68 + (x - width / 2) * FACTOR, scene.groundY - 24, 'woods-doe-far')
        .setOrigin(0.5, 1).setScale(ART).setScrollFactor(FACTOR, 1).setDepth(-21.5).setTintFill(0x2f5a5a).setAlpha(0.85).setFlipX(true);
      doe.play('doe-far-nose');                           // head down, eating
      doe.roadX = x;
      doe.seen = 0;
      this.does.push(doe);
    });
  }

  flock(x, many) {
    for (let i = 0; i < many; i++) {
      const bx = Math.round(x + i * 34 + Between(-9, 9));
      const tit = this.scene.add.sprite(bx, this.floor(bx), 'woods-tit').setOrigin(0.5, 1).setScale(ART).setDepth(6)
        .setFlipX(Math.random() < 0.5);
      tit.play({ key: 'tit-peck', startFrame: Between(0, 7) });
      tit.nextHop = 0;
      this.tits.push(tit);
    }
  }

  hare(x) {
    const hare = this.scene.add.sprite(x, this.floor(x), 'woods-rabbit').setOrigin(0.5, 1).setScale(ART).setDepth(6).play('rabbit-sit');
    hare.calm = 0;
    this.hares.push(hare);
  }

  frog(x, way) {
    const frog = this.scene.add.sprite(x, this.floor(x), 'woods-frog').setOrigin(0.5, 1).setScale(ART).setDepth(9)
      .setFlipX(way > 0).play('frog-sit');           // (the art faces left)
    frog.way = way;
    this.frogs.push(frog);
  }

  butterfly(x, kind) {
    const fly = this.scene.add.sprite(x, this.floor(x) - 40, `woods-butterfly-${kind}`).setScale(ART).setDepth(9.2).play(`butterfly-${kind}`);
    Object.assign(fly, { homeX: x, seed: Math.random() * 100, away: 0 });
    this.butterflies.push(fly);
  }

  // ── every frame ──

  update(px, delta) {
    const { scene } = this;
    const now = scene.time.now;
    const speed = Math.abs(scene.player.body.velocity.x);
    // gently: slowly, or not at all. (on the horse it's the hooves they hear)
    const gentle = !this.feared && !scene.riding && speed < 100 && scene.player.body.blocked.down;
    const night = scene.evening.t > DUSK;
    const near = (thing) => Math.abs(thing.x - px) < AWAKE;

    this.tits.forEach((tit) => { if (!tit.gone && near(tit)) this.tendTit(tit, px, gentle, now); });
    this.hares.forEach((hare) => { if (!hare.gone && !hare.moving && near(hare)) this.tendHare(hare, px, gentle, speed, delta); });
    this.frogs.forEach((frog) => { if (!frog.gone && !gentle && Math.abs(frog.x - px) < (this.feared ? 200 : FROG_JUMPS)) this.plop(frog); });
    this.butterflies.forEach((fly) => this.flutter(fly, px, now, delta, near(fly), night));
    this.does.forEach((doe) => this.tendDoe(doe, px, now));

    if (now > this.nextLeaf) { this.nextLeaf = now + Between(700, 1900); this.leaf(px); }
    if (now > this.nextTrout) { if (this.nextTrout) this.trout(px); this.nextTrout = now + Between(5000, 11000); }
  }

  tendTit(tit, px, gentle, now) {
    const away = Math.abs(tit.x - px);
    if (!gentle && away < (this.feared ? 380 : STARTLED)) { this.upAndAway(tit, px); return; }
    if (now < tit.nextHop || tit.hopping) return;
    tit.nextHop = now + Between(500, 2400);
    // hop along a little; if you're right beside it, out from under your feet
    const dir = away < 44 ? Math.sign(tit.x - px) || 1 : pick([-1, 1]);
    const to = tit.x + dir * Between(8, 16);
    tit.hopping = true;
    tit.setFlipX(dir > 0).play('tit-stand');
    this.hop(tit, to, 7, 170, () => { tit.hopping = false; if (!tit.gone) tit.play('tit-peck'); });
  }

  // one goes, and the rest go with it, a heartbeat apart
  upAndAway(first, px) {
    const { scene } = this;
    const flock = this.tits.filter((t) => !t.gone && Math.abs(t.x - first.x) < 200);
    play(scene, 'wings', { volume: 0.55, vary: 0.15 });
    flock.forEach((tit) => {
      tit.gone = true;
      scene.time.delayedCall(Between(0, 260), () => {
        scene.tweens.killTweensOf(tit);
        const dir = Math.sign(tit.x - px) || 1;
        tit.setFlipX(dir > 0).setDepth(12).play({ key: 'tit-fly', startFrame: Between(0, 3) });
        // (out over the top of the screen before they're gone)
        const time = Between(1900, 2300);
        scene.tweens.add({ targets: tit, x: tit.x + dir * Between(480, 760), duration: time, ease: 'Sine.in' });
        scene.tweens.add({ targets: tit, y: scene.cameras.main.scrollY - 50, duration: time, ease: 'Sine.inOut',
          onComplete: () => tit.destroy() });
      });
    });
    this.tits = this.tits.filter((t) => !t.gone);
  }

  tendHare(hare, px, gentle, speed, delta) {
    const away = Math.abs(hare.x - px);
    if (!gentle && away < (this.feared ? 440 : HARE_BOLTS)) { this.bolt(hare, Math.sign(hare.x - px) || 1); return; }
    hare.setFlipX(px > hare.x);                      // it keeps an eye on you
    // stood still beside it for a while: it comes to see who you are
    hare.calm = gentle && speed < 5 && away < HARE_COMES && away > 40 ? hare.calm + delta : 0;
    if (hare.calm < HARE_WAIT) return;
    hare.calm = HARE_WAIT - 700;
    const to = hare.x + Math.sign(px - hare.x) * Math.min(26, away - 34);
    hare.moving = true;
    hare.play('rabbit-hop');
    this.hop(hare, to, 9, 300, () => { hare.moving = false; if (!hare.gone) hare.play('rabbit-sit'); });
  }

  bolt(hare, dir) {
    const { scene } = this;
    hare.gone = true;
    play(scene, 'rustle', { volume: 0.4 });
    hare.setFlipX(dir > 0);
    let hops = 0;
    const next = () => {
      if (!hare.active) return;
      // (on till it's off the screen, however fast you come after it)
      const { scrollX, width } = scene.cameras.main;
      if (++hops > 40 || hare.x < scrollX - 40 || hare.x > scrollX + width + 40) { hare.destroy(); return; }
      hare.play('rabbit-hop');
      this.hop(hare, hare.x + dir * 82, 18, 230, next);
    };
    next();
    this.hares = this.hares.filter((h) => h !== hare);
  }

  // along the ground to x in an arc, and then whatever's next
  hop(thing, x, height, ms, then) {
    const from = { x: thing.x, y: this.floor(thing.x) }, floor = this.floor(x);
    this.scene.tweens.addCounter({ from: 0, to: 1, duration: ms,
      onUpdate: (tween) => {
        if (!thing.active || (thing.gone && thing.texture.key === 'woods-tit')) return;
        const t = tween.getValue();
        thing.setPosition(from.x + (x - from.x) * t, from.y + (floor - from.y) * t - Math.sin(t * Math.PI) * height);
      },
      onComplete: () => { if (thing.active) then(); } });
  }

  // off the bank and into the water, and rings where it went in
  plop(frog) {
    const { scene } = this;
    frog.gone = true;
    frog.play('frog-leap');
    const from = { x: frog.x, y: frog.y }, to = { x: frog.x + frog.way * 58, y: scene.groundY + 26 };
    scene.tweens.addCounter({ from: 0, to: 1, duration: 380,
      onUpdate: (tween) => {
        const t = tween.getValue();
        frog.setPosition(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t - Math.sin(t * Math.PI) * 34);
      },
      onComplete: () => {
        frog.destroy();
        play(scene, 'splash', { volume: 0.25, vary: 0.2 });
        this.rings(to.x, to.y);
      } });
  }

  rings(x, y, depth = 12) {
    [0, 220].forEach((wait) => this.scene.time.delayedCall(wait, () => {
      const ring = this.scene.add.rectangle(x, y, 14, 2, 0xd9f0ee, 0.8).setDepth(depth);
      this.scene.tweens.add({ targets: ring, scaleX: 4, alpha: 0, duration: 900, ease: 'Sine.out', onComplete: () => ring.destroy() });
    }));
  }

  // round and about its flowers; up out of your way if you come right by; gone at dusk
  flutter(fly, px, now, delta, near, night) {
    fly.setVisible(near && !night);
    if (!near || night) return;
    const t = now / 1000 + fly.seed;
    const close = Math.abs(fly.x - px) < 60;
    fly.away += ((close ? 1 : 0) - fly.away) * Math.min(1, delta / (close ? 260 : 1800));
    const x = fly.homeX + Math.sin(t * 0.41) * 70 + Math.sin(t * 1.13) * 26;
    fly.setFlipX(x > fly.x);
    fly.x = x;
    fly.y = this.floor(x) - 34 - Math.sin(t * 0.77) * 14 - Math.sin(t * 5.1) * 5 - fly.away * 62;
  }

  tendDoe(doe, px, now) {
    if (doe.gone || Math.abs(px - doe.roadX) > 700) return;
    if (!doe.seen) { if (px > doe.roadX - 120) { doe.seen = now; doe.play('doe-far-idle'); } return; }   // her head comes up
    if (now - doe.seen < 5200) return;
    doe.gone = true;                                  // and she walks on, in among the trees
    doe.play('doe-far-walk');
    this.scene.tweens.add({ targets: doe, x: doe.x + 330, duration: 7000 });
    this.scene.tweens.add({ targets: doe, alpha: 0, delay: 4600, duration: 2400, onComplete: () => doe.destroy() });
  }

  // a leaf off one of the birches you can see
  leaf(px) {
    const { scene } = this;
    const seen = this.birches.filter((x) => Math.abs(x - px) < 620);
    if (!seen.length || scene.evening.t > 0.8) return;
    const x = pick(seen) + Between(-40, 40), floor = scene.hills.surfaceAt(x) + 2;
    const leaf = scene.add.rectangle(x, floor - Between(130, 220), 4, 2, pick([0xb9cf6a, 0x9bbd57, 0xe0c25a]), 0.95).setDepth(9.1);
    const drift = Between(-50, 90), sway = FloatBetween(1.5, 3);
    const from = leaf.y;
    scene.tweens.addCounter({ from: 0, to: 1, duration: Between(3600, 5600),
      onUpdate: (tween) => {
        const t = tween.getValue();
        leaf.setPosition(Math.round(x + drift * t + Math.sin(t * Math.PI * 2 * sway) * 16), Math.round(from + (floor - from) * t));
        leaf.scaleY = Math.sin(t * 26) > 0 ? 1 : 2;   // turning over as it comes
      },
      onComplete: () => scene.tweens.add({ targets: leaf, alpha: 0, duration: 1400, delay: 1200, onComplete: () => leaf.destroy() }) });
  }

  // a trout, out of the river and back in
  trout(px) {
    const { scene } = this;
    if (scene.riding) return;
    const water = [[scene.riverX, scene.riverWidth], [scene.crossX, scene.crossWidth]].find(([x]) => Math.abs(x - px) < 560);
    if (!water || Math.abs(px - water[0]) < water[1] / 2) return;       // not while you're out on the stones
    const x = water[0] + Between(-water[1] / 2 + 90, water[1] / 2 - 90), y = scene.groundY + 22, dir = pick([-1, 1]);
    const fish = scene.add.sprite(x, y, 'woods-fish', 2).setScale(ART).setDepth(6.5).setFlipX(dir > 0);
    this.rings(x, y);
    play(scene, 'splash', { volume: 0.18, vary: 0.2 });
    scene.tweens.addCounter({ from: 0, to: 1, duration: 620,
      onUpdate: (tween) => {
        const t = tween.getValue();
        fish.setPosition(x + dir * 46 * t, y - Math.sin(t * Math.PI) * 52).setAngle(dir * (-38 + 76 * t));
      },
      onComplete: () => { this.rings(fish.x, y); fish.destroy(); } });
  }
}
