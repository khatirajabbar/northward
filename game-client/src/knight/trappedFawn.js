// A fawn pinned under a tree the snow brought down, its mother watching from
// further up the road. No one person could lift that tree; Hjalmar can. But a
// fawn that thinks it's being hunted fights to get free and would hurt
// itself, and all it sees coming is a great red shape walking straight at it.
// So he goes gently, sits down in the snow near it and stays there until it
// lies still, and only then takes hold of the tree. Walk up the way he walks,
// or jump about, and it's frightened all over again. And he won't walk on and
// leave it there: try, and he stops and turns back to it.
//
// Like the puzzles on the forest road, it owns its sprites and its state; the
// scene asks it what's offered here (offer), ticks it (update), and hands it
// E while he's holding the tree (hold).
import Phaser from 'phaser';
import { play } from '../audio/sound.js';
import { wintry } from './winter.js';

const ART = 2;
const HEARS = 360;          // walking or jumping inside this frightens it
const BESIDE = 230;         // close enough to sit by it
const SETTLES = 3200;       // sitting quietly near it this long (ms), and it's still
const STANDING = 9000;      // just standing still nearby works too, only slower
const LIFTS = 1100;         // how long raising the tree takes, holding E
const TREE = 182 * ART;     // the trunk's length on screen
const REST = 2;             // the tree's angle lying across the fawn (its low end down on it)
const RAISED = -6.5;        // and held up off it
const ANIMAL = 0xc8d2de;    // the moonlight on fur

export default class TrappedFawn {
  constructor(scene, x) {
    this.scene = scene;
    const g = scene.groundY;
    this.x = x;                          // the fawn, facing up the road to its mother
    this.lowEnd = x - 8;                 // the tree's low end, across its hindquarters
    this.highEnd = this.lowEnd - TREE;   // its other end, back down the road, up on a stump
    this.liftX = x - 66;                 // where he stands to lift it: behind the fawn, his hands under the tree
    this.doeHome = x + 420;              // where its mother stands and watches
    this.exitX = x + 1150;               // the young spruces far up the road that the deer go off into

    this.stage = 'pinned';               // pinned → still → lifting → free
    this.calm = 0;                       // 0 frightened … 1 lying still
    this.lift = 0;                       // how far the tree is up (0 … 1)
    this.panicking = false;
    this.nextBleat = 0;
    this.seen = false;                   // (he's seen it, under the tree)

    // the stump its far end came down on, and the tree, pivoting there, with
    // the snow that's settled along its top
    scene.add.image(this.highEnd + 18, g + 4, wintry(scene, 'woods-stump')).setOrigin(0.5, 1).setScale(ART).setDepth(8.6);
    this.tree = scene.add.container(this.highEnd + 8, g - 20).setDepth(9).setAngle(REST);
    const trunk = scene.add.image(-8, 0, wintry(scene, 'woods-trunk-long')).setOrigin(0, 0.7).setScale(ART);
    // (the wood begins 7 art pixels down the picture: its branch stubs stand above it)
    const cap = scene.add.tileSprite(-2, (7 - 0.7 * 26) * ART - 5, TREE - 20, 6, 'knight-snow').setOrigin(0, 0).setTileScale(ART, ART);
    this.tree.add([trunk, cap]);

    // the fawn under it, facing the way it wants to go: to its mother
    this.fawn = scene.add.sprite(x, g + 4, 'woods-fawn').setOrigin(0.5, 1).setScale(ART).setDepth(8.5)
      .setTint(ANIMAL).setFlipX(true).play('fawn-frightened');
    // and the doe, up the road, looking back at it (the art faces left), never
    // letting him much nearer than this
    this.doe = scene.add.sprite(this.doeHome, g + 4, 'woods-doe').setOrigin(0.5, 1).setScale(ART).setDepth(8)
      .setTint(ANIMAL).play('doe-idle');
    this.doeStartled = false;
    this.doeMoving = false;

    // where the two of them go, once it's free: young spruces a long way up the
    // road, just more of the wood when you come to them
    this.cover = scene.add.image(this.exitX, g + 6, wintry(scene, 'woods-thicket')).setOrigin(0.5, 1).setScale(ART).setDepth(9.4);

    // he won't walk on and leave it there: a step past it and he stops, and turns back to it
    this.stay = scene.add.rectangle(x + 120, g - 150, 20, 300).setVisible(false);
    scene.physics.add.existing(this.stay, true);
    scene.physics.add.collider(scene.player, this.stay, () => {
      if (this.stage === 'free') return;
      scene.player.setFlipX(true);
      this.turnedBack = scene.time.now;
    });
  }

  get free() { return this.stage === 'free'; }

  // he's just come up against the end of the road while it's still trapped
  get turningBack() { return this.turnedBack && this.scene.time.now - this.turnedBack < 400; }

  // what he could do here now: { keys, label, action? }, or null
  offer(px, onGround) {
    const scene = this.scene, near = Math.abs(px - this.x);
    if (this.stage === 'free' || this.stage === 'lifting' || !onGround) return null;
    if (this.stage === 'still' && Math.abs(px - this.liftX) < 40) return { keys: ['e'], label: 'hold to lift the tree', action: 'lift' };
    if (this.stage === 'still' && near < BESIDE) return { keys: ['shift'], label: 'gently, up to the tree' };
    if (near < BESIDE && !scene.sitting) return { keys: ['down'], label: 'sit down, and wait' };
    if (near < HEARS + 160 && near >= BESIDE && scene.loud) return { keys: ['shift'], label: 'hold to move gently' };
    return null;
  }

  update(px, dt) {
    const scene = this.scene, near = Math.abs(px - this.x);
    if (!this.seen && near < 520) {
      this.seen = true;
      scene.guide.say("it's caught under the tree.", 3200);
    }
    if (this.stage !== 'pinned' && this.stage !== 'still') return;

    const frightened = near < HEARS && scene.loud;
    if (frightened) {
      this.calm = Math.max(0, this.calm - dt / 500);
      if (this.stage === 'still') this.stage = 'pinned';           // startled all over again
    } else if (near < BESIDE && scene.sitting) {
      this.calm = Math.min(1, this.calm + dt / SETTLES);
    } else if (near < BESIDE && !scene.moving) {
      this.calm = Math.min(1, this.calm + dt / STANDING);
    }
    if (this.stage === 'pinned' && this.calm >= 1) {
      this.stage = 'still';
      play(scene, 'peep', { volume: 0.25 });                        // a small breath out
    }
    // fighting to get free, or lying quiet under the tree
    const panic = this.stage === 'pinned' && (frightened || this.calm < 0.35);
    if (panic !== this.panicking) {
      this.panicking = panic;
      this.fawn.play(panic ? 'fawn-frightened' : 'fawn-idle');
    }
    // and its mother, stamping where she stands while it struggles
    if (frightened !== this.doeStartled) {
      this.doeStartled = frightened;
      if (!this.doeMoving) this.doe.play(frightened ? 'doe-frightened' : 'doe-idle');
    }
    // it calls for her: often while it's frightened, now and then otherwise
    const now = scene.time.now;
    if (near < 900 && now > this.nextBleat) {
      play(scene, 'bleat', { volume: panic ? 0.55 : 0.3, vary: 0.15 });
      this.nextBleat = now + (panic ? 2200 : 5200) + Math.random() * 1200;
    }

    this.keepDoeAway(px);
  }

  // she won't let him near: if he comes on, she backs away up the road, and
  // comes back to watch over her fawn when he's further off
  keepDoeAway(px) {
    if (this.doeMoving) return;
    const doe = this.doe, scene = this.scene;
    const wantX = Math.max(this.doeHome, px + 380);
    if (Math.abs(wantX - doe.x) < 30) return;
    this.doeMoving = true;
    const away = wantX > doe.x;
    doe.setFlipX(away).play(scene.loud && away ? 'doe-frightened' : 'doe-walk');
    scene.tweens.add({ targets: doe, x: wantX, duration: Math.abs(wantX - doe.x) * (away ? 6 : 12),
      onComplete: () => {
        this.doeMoving = false;
        if (this.stage === 'pinned' || this.stage === 'still') doe.setFlipX(false).play(this.doeStartled ? 'doe-frightened' : 'doe-idle');
      } });
  }

  // holding E at the low end of the tree: up it comes (and down again if he lets go)
  hold(held, dt) {
    if (this.stage !== 'still' && this.stage !== 'lifting') return false;
    const knight = this.scene.player;
    if (held) {
      this.stage = 'lifting';
      this.lift = Math.min(1, this.lift + dt / LIFTS);
      knight.setVelocityX(0).setFlipX(false);
      knight.anims.play('lpc-hjalmar-haul', true);
    } else if (this.stage === 'lifting') {
      this.lift = Math.max(0, this.lift - dt / 400);
      if (this.lift === 0) this.stage = 'still';
    }
    this.tree.setAngle(Phaser.Math.Linear(REST, RAISED, this.lift));
    if (this.lift >= 1) this.release();
    return this.stage === 'lifting';
  }

  // the tree is up: the fawn is out and away to its mother, and he lets the tree down
  release() {
    const scene = this.scene, knight = scene.player;
    this.stage = 'free';
    this.stay.destroy();
    // she stops where she is, and waits for it
    scene.tweens.killTweensOf(this.doe);
    this.doeMoving = false;
    this.doe.setFlipX(false).play('doe-idle');
    this.fawn.play('fawn-walk').setFlipX(true);
    scene.time.delayedCall(900, () => scene.guide.say('there. go to your mother.', 3200));
    scene.tweens.add({ targets: this.fawn, x: this.doe.x - 46, duration: 1800, ease: 'Sine.inOut',
      onComplete: () => {
        this.fawn.play('fawn-idle');
        this.doe.setFlipX(false).play('doe-nose');                    // her nose to it
        play(scene, 'bleat', { volume: 0.3 });
      } });
    scene.time.delayedCall(700, () => {
      // down it comes again, where nothing is under it now
      scene.tweens.addCounter({ from: this.tree.angle, to: REST + 1.3, duration: 260, ease: 'Quad.in',
        onUpdate: (t) => this.tree.setAngle(t.getValue()),
        onComplete: () => {
          play(scene, scene.thud, { volume: 0.8 });
          scene.cameras.main.shake(160, 0.004);
          scene.puff(this.lowEnd - 10, scene.groundY - 6, 14);
          knight.play('lpc-hjalmar-idle');
          scene.done('fawn');
        } });
    });
    // the two of them look back at him for a moment, then go off up the road
    scene.time.delayedCall(4800, () => {
      this.doe.setFlipX(false).play('doe-idle');
      this.fawn.setFlipX(false).play('fawn-idle');
    });
    scene.time.delayedCall(7400, () => this.goOff());
  }

  // away up the road, the fawn at its mother's side, into the young spruces
  // far ahead: behind them, and gone, with nobody seeing them simply vanish
  goOff() {
    const scene = this.scene;
    [this.doe, this.fawn].forEach((deer, i) => {
      const kind = deer === this.doe ? 'doe' : 'fawn';
      deer.setFlipX(true).play(`${kind}-walk`);
      // the doe is tall: only the tallest of the spruces, a little left of the
      // middle, hides all of her, ears and all. The fawn's hidden anywhere in there
      const to = this.cover.x + (i ? 4 : -12);
      scene.tweens.add({ targets: deer, x: to, duration: (to - deer.x) * 7, delay: i * 260,
        onComplete: () => deer.setVisible(false) });
    });
  }
}
