import { play, made } from '../audio/sound.js';
import { KNIGHT } from '../characters/knight.js';
import { glowTexture } from './dawn.js';

// The end of Hjalmar's road. He sits down in the snow to watch the sun come
// up, and while he sits there, still, they come to him, the ones that ran
// from him in the night: the bullfinches first, down out of the sky onto him;
// then the hare from the start of the road, which stops and looks at him, and
// hops on right past him; the fox, which turns round once and lies down
// behind him; the doe and her fawn, out of the woods; and last the old badger,
// shuffling up to him through the snow, which turns round once against his
// back and goes to sleep there. And the last of it is his sword, back at the
// start of the road where he left it, standing in the snow in the first of
// the sun.
const ART = 2;
const NEAR = 90;              // how near the spot he has to be, to sit and watch from it
const FOX_LIES = 152;         // the fox lies down this far behind him…
const BADGER_SLEEPS = 54;     // …and the badger, right up against his back
const CLOSE = 2;             // how much nearer the view is, for the last of it
const HERE = 60;              // where the view comes to rest: him a little left of the middle
// the birds, and where each comes down: on his helm, on the toe of his boot,
// and in the snow by his feet (from his middle, sitting with his legs out in
// front of him, facing the sun)
const FLOCK = [['bullfinch', [-1, -18]], ['bullfinch-hen', [24, 36]], ['bullfinch', [46, null]]];
const sfx = (id, instead) => (made(id) ? id : instead);

export default class AtDawn {
  constructor(scene, x) {
    this.scene = scene;
    this.x = x;
    this.started = false;
    this.busy = false;
    const g = scene.groundY;
    this.floor = g + 3;
    // they're all off in the woods somewhere, for now
    const animal = (key, y, depth) => scene.add.sprite(0, y, `woods-${key}`).setOrigin(0.5, 1).setScale(ART).setDepth(depth).setVisible(false);
    this.birds = FLOCK.map(([kind, perch]) => ({ kind, perch, s: animal(kind, 0, 10.3) }));
    this.hare = animal('rabbit', g + 2, 9.7);        // (it goes by behind him)
    this.fox = animal('fox', g + 3, 9.8);
    this.doe = animal('doe', g + 4, 8);
    this.fawn = animal('fawn', g + 4, 8.5);
    this.badger = animal('badger', g + 2, 9.9);
    glintTexture(scene);
  }

  // where the marker goes: the spot to sit and watch from
  spot() { return this.started ? null : [this.x, this.scene.groundY - 70]; }

  offer(px, onGround) {
    if (this.started || !onGround || this.scene.sitting || Math.abs(px - this.x) > NEAR) return null;
    return { keys: ['down'], label: 'sit down, and watch the sun come up' };
  }

  update(px) {
    if (!this.started && this.scene.sitting && Math.abs(px - this.x) <= NEAR) this.begin();
  }

  // he sits, and the sun comes up, and they come
  begin() {
    const scene = this.scene, k = scene.player, cam = scene.cameras.main;
    this.started = true;
    this.busy = true;
    scene.done('dawn');
    k.setVelocityX(0).setFlipX(false).play(`${KNIGHT}-sit-out`);
    this.kx = k.x;
    this.ky = k.y;
    cam.stopFollow();
    cam.pan(k.x + HERE, cam.midPoint.y, 3600, 'Sine.easeInOut');
    scene.dawn.toward(1, 0.65 / 20);           // the sun's up in twenty seconds or so
    scene.sunrise();
    const at = (ms, fn) => scene.time.delayedCall(ms, fn);
    at(2600, () => this.birdsCome());
    at(6400, () => this.hareComes());
    at(10200, () => this.foxComes());
    at(14000, () => this.deerCome());
    at(12000, () => this.badgerComes());
    at(26200, () => scene.guide.say("...they're not running.", 3600));
    at(31000, () => this.lastOfIt());
  }

  // down out of the sky, one after another, the way they went
  birdsCome() {
    const scene = this.scene;
    play(scene, 'wings', { volume: 0.3 });
    this.birds.forEach((b, i) => {
      const [dx, dy] = b.perch;
      const to = [this.kx + dx, dy === null ? this.floor : this.ky + dy];
      const time = 2800 + i * 300, delay = i * 650;
      b.s.setPosition(this.kx + 620 + i * 90, -30 - i * 40).setFlipX(false).setVisible(true).play(`${b.kind}-fly`);
      scene.tweens.add({ targets: b.s, x: to[0], duration: time, delay, ease: 'Sine.out' });
      scene.tweens.add({ targets: b.s, y: to[1], duration: time, delay, ease: 'Sine.inOut',
        onComplete: () => {
          b.s.play(`${b.kind}-sleek`);
          play(scene, sfx('finch-call', 'chirp'), { volume: 0.3 });
          // and round, to face the way he's facing
          scene.time.delayedCall(700 + i * 200, () => b.s.setFlipX(true));
        } });
      scene.time.delayedCall(delay + time - 320, () => b.s.play(`${b.kind}-flutter`));
    });
  }

  // the hare from the start of the night: up to him, a long look, and on past him
  hareComes() {
    const scene = this.scene, hare = this.hare;
    hare.setPosition(this.kx - 640, hare.y).setFlipX(true).setVisible(true);
    this.hop(hare, this.kx - 250, () => {
      hare.play('rabbit-sit');
      scene.time.delayedCall(2200, () => this.hop(hare, this.kx + 150, () => hare.play('rabbit-sit')));
    });
  }

  hop(hare, to, then) {
    const scene = this.scene, floor = hare.y;
    const once = () => {
      if (hare.x >= to - 2) { then(); return; }
      hare.play('rabbit-hop');
      scene.tweens.add({ targets: hare, x: Math.min(to, hare.x + 64), duration: 280 });
      scene.tweens.add({ targets: hare, y: floor - 16, duration: 140, yoyo: true, ease: 'Quad.out',
        onComplete: () => scene.time.delayedCall(170, once) });
    };
    once();
  }

  // the fox, trotting up out of the woods behind him, slower as it gets near;
  // it turns round once, the way a fox does, and lies down at his back
  foxComes() {
    const scene = this.scene, fox = this.fox, stop = this.kx - FOX_LIES;
    fox.setPosition(this.kx - 680, fox.y).setFlipX(true).setVisible(true).play('fox-walk');
    scene.tweens.chain({ targets: fox, tweens: [
      { x: stop - 110, duration: 4400 },
      { x: stop, duration: 1700, ease: 'Sine.out', onStart: () => { fox.anims.timeScale = 0.6; } },
      { x: stop, duration: 700, onStart: () => { fox.anims.timeScale = 1; fox.play('fox-idle'); } },
      { x: stop, duration: 460, onStart: () => fox.setFlipX(false) },
      { x: stop, duration: 10, onStart: () => fox.setFlipX(true) }
    ], onComplete: () => {
      fox.play('fox-lie');
      scene.puff(fox.x, scene.groundY - 2, 5);
      // and after a while, its head down on its paws
      scene.time.delayedCall(6500, () => fox.play('fox-rest'));
    } });
  }

  // last, the doe and her fawn, out of the trees: she stops a way off; the
  // fawn comes on, nearer to him than it's ever been, and puts its nose down
  deerCome() {
    const scene = this.scene, doe = this.doe, fawn = this.fawn;
    doe.setPosition(this.kx - 700, doe.y).setFlipX(true).setVisible(true).play('doe-walk');
    fawn.setPosition(this.kx - 790, fawn.y).setFlipX(true).setVisible(true).play('fawn-walk');
    scene.tweens.add({ targets: doe, x: this.kx - 440, duration: 5200, ease: 'Sine.out', onComplete: () => doe.play('doe-idle') });
    scene.tweens.add({ targets: fawn, x: this.kx - 256, duration: 7600, ease: 'Sine.out', onComplete: () => {
      fawn.play('fawn-idle');
      scene.time.delayedCall(1300, () => {
        fawn.play('fawn-nose');
        scene.time.delayedCall(1800, () => fawn.play('fawn-idle'));
      });
    } });
  }

  // the old badger, slow, a long way behind the rest: up to him, its nose to
  // his back, round once, and down against him, asleep
  badgerComes() {
    const scene = this.scene, badger = this.badger, stop = this.kx - BADGER_SLEEPS;
    badger.setPosition(this.kx - 640, badger.y).setFlipX(true).setVisible(true).play('badger-walk');
    badger.anims.timeScale = 1.3;
    scene.tweens.chain({ targets: badger, tweens: [
      { x: stop - 70, duration: 9200 },
      { x: stop - 16, duration: 1500, ease: 'Sine.out', onStart: () => { badger.anims.timeScale = 0.8; } },
      { x: stop - 16, duration: 1600, onStart: () => { badger.anims.timeScale = 1; badger.play('badger-sniff'); } },
      { x: stop, duration: 600, ease: 'Sine.inOut', onStart: () => badger.setFlipX(false).play('badger-idle') }   // (round, and backed up against him)
    ], onComplete: () => {
      badger.play('badger-asleep');
      scene.puff(badger.x, scene.groundY - 2, 5);
    } });
  }

  // the view `zoom` times as near, the ground at the bottom of it. (what stays
  // still on the screen, the sky and the woods, comes up with the ground)
  closeIn(zoom) {
    const scene = this.scene, cam = scene.cameras.main, up = scene.H / 2 - scene.H / (2 * zoom);
    cam.setZoom(zoom);
    cam.scrollY = up;
    scene.guide.tag.setVisible(false);
    scene.dawn.sunAt(scene.W / 2 - 74, 446);
    scene.children.list.forEach((thing) => {
      if (thing.scrollFactorY < 1 && thing.depth < 95) thing.y -= up * (1 - thing.scrollFactorY);
    });
  }

  // and the last of it: back at the start of the road, his sword where he
  // left it, the night's snow on it, in the sun
  lastOfIt() {
    const scene = this.scene, cam = scene.cameras.main;
    scene.ended = true;
    scene.guide.hidePrompt();
    cam.fadeOut(2600, 0, 0, 0);
    cam.once('camerafadeoutcomplete', () => {
      const sword = scene.sword.blade;
      sword.setTexture('knight-sword-snowy');
      cam.setScroll(sword.x - scene.W / 2, 0);
      // close in on it, the sun low beside it, its light on the snow round it; and nothing else to look at
      this.closeIn(CLOSE);
      scene.rabbit.cover.setVisible(false);
      scene.add.image(sword.x, scene.groundY - 34, glowTexture(scene, 'knight-sword-glow', 44, [255, 206, 140], 1.3)).setScale(ART).setDepth(1.9)
        .setBlendMode('ADD').setAlpha(0.34);
      cam.fadeIn(2600, 0, 0, 0);
      const top = sword.y - sword.displayHeight / 2;
      const at = (ms, fn) => scene.time.delayedCall(ms, fn);
      // the sun catching its pommel, and again
      const glint = () => {
        const star = scene.add.image(sword.x, top + 2, 'knight-glint').setScale(0).setDepth(31.7);
        scene.tweens.add({ targets: star, scale: ART * 1.5, angle: 45, duration: 420, yoyo: true, hold: 160, ease: 'Sine.out',
          onComplete: () => star.destroy() });
      };
      at(2600, glint);
      at(7600, glint);
      // the snow along its guard, warmed, slipping off
      at(4300, () => {
        sword.setTexture('knight-sword-capped');
        const guard = top + 8.5 * sword.scaleY;
        [-5, -3, -1, 3, 5, 6].forEach((dx, i) => {
          const flake = scene.add.rectangle(sword.x + dx, guard, 2, 2, 0xeef3f8).setDepth(5.55);
          scene.tweens.add({ targets: flake, y: scene.groundY - 3, x: flake.x + dx * 0.6, duration: 520 + i * 60, delay: i * 40,
            ease: 'Quad.in', onComplete: () => scene.tweens.add({ targets: flake, alpha: 0, duration: 400, onComplete: () => flake.destroy() }) });
        });
      });
      // his name, once more
      at(5800, () => scene.roadsEnd());
    });
  }
}

// a glint of sun on steel: a small four-pointed star
function glintTexture(scene) {
  if (scene.textures.exists('knight-glint')) return;
  const canvas = scene.textures.createCanvas('knight-glint', 9, 9);
  const c = canvas.getContext();
  for (let i = 0; i < 9; i++) {
    const a = 1 - Math.abs(i - 4) / 4.5;
    c.fillStyle = `rgba(255,250,236,${a.toFixed(2)})`;
    c.fillRect(i, 4, 1, 1);
    c.fillRect(4, i, 1, 1);
  }
  canvas.refresh();
}
