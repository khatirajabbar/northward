import Phaser from 'phaser';
import Guide from '../ui/guide.js';
import Jump from '../characters/jump.js';
import { FEET, setTravelerBody, worldScale, jumpSnap } from '../characters/lpc.js';
import { KNIGHT, KNIGHT_ARMED, knightEyes } from '../characters/knight.js';
import { bed, fade, steps, play, made } from '../audio/sound.js';
import { titleScene } from '../services/auth.js';
import { wintry, snowTextures } from '../knight/winter.js';
import ShyRabbit from '../knight/shyRabbit.js';
import SwordInTheSnow from '../knight/swordInTheSnow.js';
import TheyRun from '../knight/theyRun.js';
import OldBadger from '../knight/oldBadger.js';
import TrappedFawn from '../knight/trappedFawn.js';
import FoxInTheIce, { BROOK, RUNS_TO, BRANCH_BACK } from '../knight/foxInTheIce.js';
import Storm from '../knight/storm.js';
import BirdsInTheStorm from '../knight/birdsInTheStorm.js';
import Dawn, { PALE, nightSky, glowTexture } from '../knight/dawn.js';
import AtDawn from '../knight/atDawn.js';
import Windblown from '../knight/windblown.js';

// Hjalmar's road: the chapter you can play once the forest road has been
// walked to its end. A winter night, deep snow under a full moon, and a knight
// every animal runs from, because a great red shape in armour is all they can
// see. He leaves his sword standing in the snow, and they still run; till an
// old badger that can't see him lets him near, and then the rest, one by one.
// What he can do that nobody else could (dig out a buried door, lift a tree,
// stand in a storm) is only any use once they let him near. He says very
// little, and mostly to them.
//
// The forest's own art, under snow (knight/winter.js), shown at 2x like the
// rest; a little dark over the world that only his eyes shine through
// (characters/knight.js); and the snow keeping a record of where he's been.
const ART = 2;
const ROAD = 12300;                // how far the road goes
const WALK = 220;
const GENTLE = 90;                 // holding shift
const RABBIT_AT = 800;
const SWORD_AT = 1560;             // where he leaves his sword
const RUN_AT = 2250;               // where the fox comes out, sees him, and runs (and the doe with it)
const BADGER_AT = 3900;            // the old badger's sett
const FAWN_AT = 5200;
const BROOK_AT = 7400;             // the frozen brook's near bank
const STORM_FROM = 8500;           // past the fox's spruces, the wind starts to get up…
const STORM_FULL = 9050;           // …and it's a storm by here
const BIRDS_AT = 9500;             // the bullfinches, down in the snow in it
const DAWN_FROM = 10100;           // past them, the night starts to go…
const SIT_AT = 11600;              // …and here he sits down to watch the sun come up

export default class KnightScene extends Phaser.Scene {
  constructor() {
    super('KnightScene');
  }

  create() {
    const { width, height } = this.scale;
    this.W = width;
    this.H = height;
    this.groundY = height - 60;
    this.characterId = KNIGHT;
    this.size = worldScale(KNIGHT);
    this.standY = this.groundY - FEET * this.size - 4;
    // (a scene is kept and reused: start every walk afresh)
    this.loud = false;
    this.moving = false;
    this.sitting = false;
    this.busy = false;
    this.ended = false;
    this.canLeave = false;             // (at the very end: back to the title when you're ready)
    this.leaving = false;
    this.look = KNIGHT_ARMED;          // his sword on his back, till he leaves it in the snow (then KNIGHT)
    this.scrambleUntil = 0;            // thrown back off the ice: no say in where he goes till then
    this.pushVX = 0;
    this.stillFor = 0;                 // how long he's been standing still
    this.snowfall = 1;                 // how much of the snow is still coming down (none, once the sky clears at dawn)
    // the sounds of snow, once they've been made (tools/audio.mjs); till then the forest's
    this.thud = made('thud-snow') ? 'thud-snow' : 'logs';
    this.surface = made('step-snow') ? 'snow' : 'grass';

    snowTextures(this);
    this.drawNight(width, height);
    this.drawGround();
    this.dressRoad();

    // ── Hjalmar ──
    this.player = this.physics.add.sprite(170, this.standY, `${KNIGHT_ARMED}-idle-sheet`, 39);
    this.player.setCollideWorldBounds(true).setDragX(800).setScale(this.size).setDepth(10);
    setTravelerBody(this.player);
    this.snap = jumpSnap(KNIGHT);
    this.player.body.setGravityY(this.physics.world.gravity.y * (this.snap ** 2 - 1));
    this.player.setMaxVelocity(WALK, 700 * this.snap);
    this.physics.add.collider(this.player, this.platforms);
    this.player.play(`${KNIGHT_ARMED}-idle`);
    this.eyes = knightEyes(this, this.player);
    this.lastPrint = this.player.x;
    this.printSide = 1;
    this.wasOnGround = true;
    // his breath, clouding at his visor in the cold
    this.time.addEvent({ delay: 2300, loop: true, callback: () => this.breathe() });

    this.jumping = new Jump();

    // ── who he meets ──
    this.rabbit = new ShyRabbit(this, RABBIT_AT);
    this.sword = new SwordInTheSnow(this, SWORD_AT);
    this.theyRun = new TheyRun(this, RUN_AT);
    this.badger = new OldBadger(this, BADGER_AT);
    this.fawn = new TrappedFawn(this, FAWN_AT);
    this.fox = new FoxInTheIce(this, BROOK_AT);
    this.storm = new Storm(this);
    this.birds = new BirdsInTheStorm(this, BIRDS_AT);
    this.dawn = new Dawn(this);
    this.atDawn = new AtDawn(this, SIT_AT);
    this.blown = new Windblown(this, this.player);       // his feather and his cape, in the wind

    this.physics.world.setBounds(0, 0, ROAD, height + 400);
    this.cameras.main.setBounds(0, 0, ROAD, height);
    this.cameras.main.startFollow(this.player, true, 0.1, 0.1);
    this.cameras.main.fadeIn(2200, 0, 0, 0);

    // ── input ──
    this.cursors = this.input.keyboard.createCursorKeys();
    this.wasd = this.input.keyboard.addKeys('W,A,S,D');
    this.keyE = this.input.keyboard.addKey('E');
    this.keyEnter = this.input.keyboard.addKey('ENTER');
    this.keyShift = this.input.keyboard.addKey('SHIFT');
    const openPause = () => { if (this.ended) return; this.scene.pause(); this.scene.launch('PauseScene', { caller: this.scene.key }); };
    this.input.keyboard.on('keydown-P', openPause);
    this.input.keyboard.on('keydown-ESC', openPause);

    // ── what to do: the same tag and marker as on the forest road; and what he
    // thinks, along the bottom, in his own voice (the few things he says) ──
    this.guide = new Guide(this);
    this.guide.line.setY(height - 6);           // (lower than in the forest: here the ground is where things happen)
    const fawnSpot = () => (this.busy ? null : [this.fawn.x, this.groundY - 64]);
    this.guide.setTasks([
      { id: 'road', text: 'walk on, through the snow', where: () => null },
      { id: 'sword', text: 'leave the sword here', where: () => this.sword.spot() },
      { id: 'past-sword', text: 'walk on', where: () => null },
      { id: 'badger-near', text: 'go to the badger gently', where: () => this.badger.spot() },
      { id: 'badger-dig', text: 'dig out its door', where: () => this.badger.doorSpot() },
      { id: 'badger-home', text: 'sit down, and keep still', where: () => null },
      { id: 'past-badger', text: 'walk on', where: () => null },
      { id: 'fawn-near', text: 'go to the fawn gently', where: fawnSpot },
      { id: 'fawn-calm', text: 'sit near it, and wait', where: fawnSpot },
      { id: 'fawn', text: 'lift the tree', where: () => this.fawn.liftSpot() },
      { id: 'past-fawn', text: 'walk on', where: () => null },
      { id: 'fox-near', text: 'go to the fox', where: () => this.fox.holeSpot() },
      { id: 'fox-branch', text: 'find something long', where: () => this.fox.branchSpot() },
      { id: 'fox-lay', text: 'slide it out to the fox', where: () => this.fox.bankSpot() },
      { id: 'fox-back', text: 'step back, and keep still', where: () => this.fox.backSpot() },
      { id: 'on', text: 'walk on', where: () => null },
      { id: 'birds-near', text: 'go to the birds gently', where: () => this.birds.spot() },
      { id: 'birds-shelter', text: 'sit between them and the wind', where: () => this.birds.shelterSpot() },
      { id: 'birds-cape', text: 'sit by them, and spread his cape over them', where: () => null },
      { id: 'birds-wait', text: 'keep still, and let the storm go over', where: () => null },
      { id: 'past-birds', text: 'walk on', where: () => null },
      { id: 'dawn', text: 'sit down, and watch the sun come up', where: () => this.atDawn.spot() }
    ], { counted: false });

    // the cold wind, and the night's music
    bed(this, { 'amb-night': 1, 'music-night': 0.7 });

    // his name, once, in the dark
    const name = this.add.bitmapText(width / 2, height * 0.3, 'px-edged', 'hjalmar.').setOrigin(0.5).setScale(6)
      .setScrollFactor(0).setDepth(95).setAlpha(0);
    this.tweens.add({ targets: name, alpha: 1, duration: 1600, delay: 1400, hold: 2600, yoyo: true, onComplete: () => name.destroy() });
  }

  // ── a moonlit winter night: the moon in a ring of light, the stars, and the
  // tree lines under snow, paler the further off they are ──
  drawNight(width, height) {
    this.cameras.main.setBackgroundColor('#0f1626');
    nightSky(this);
    this.add.image(0, 0, 'knight-night-sky').setOrigin(0, 0).setScale(ART).setScrollFactor(0).setDepth(-40);
    const stars = this.add.container(0, 0).setScrollFactor(0.03).setDepth(-38);
    this.stars = stars;
    this.skyLights = [[stars, 1]];         // (what the storm puts out, and the dawn: knight/storm.js, knight/dawn.js)
    for (let i = 0; i < 52; i++) {
      const size = Math.random() < 0.18 ? 4 : 2;
      const s = this.add.rectangle(Math.round(Math.random() * width * 0.8) * 2, Math.round(Math.random() * height * 0.27) * 2,
        size, size, 0xe8f0f8, 0.5 + Math.random() * 0.5);
      this.tweens.add({ targets: s, alpha: 0.2 + Math.random() * 0.3, duration: 900 + Math.random() * 1600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      stars.add(s);
    }
    const moonX = width * 0.72, moonY = 110;
    this.moonLights = [
      this.add.image(moonX, moonY, glowTexture(this, 'knight-moon-glow', 84, [207, 224, 242], 1.5)).setScrollFactor(0.05).setDepth(-37.5).setScale(ART).setAlpha(0.3),
      this.add.image(moonX, moonY, 'woods-moon').setScrollFactor(0.05).setDepth(-37).setScale(ART)];
    this.moonLights.forEach((light) => this.skyLights.push([light, light.alpha]));
    this.clouds = [];
    [{ x: 260, y: 96, key: 'dusk-cloud-a', d: 110000 }, { x: 760, y: 150, key: 'dusk-cloud-b', d: 140000, f: true }].forEach((c) => {
      const cloud = this.add.image(c.x, c.y, `woods-${c.key}`).setScrollFactor(0.08).setDepth(-36).setScale(ART)
        .setAlpha(0.55).setFlipX(!!c.f).setTint(0x9fb0c6);
      this.tweens.add({ targets: cloud, x: c.x + 420, duration: c.d, repeat: -1, yoyo: true, ease: 'Sine.inOut' });
      this.skyLights.push([cloud, 0.55]);
      this.clouds.push(cloud);
    });
    this.bgLayers = [];
    [['woods-far', 0.12, -24, [168, 184, 208], 0.62], ['woods-mid', 0.25, -23, [118, 136, 166], 0.48], ['woods-near', 0.45, -22, [62, 80, 110], 0.32]]
      .forEach(([key, factor, depth, toward, amount]) => {
        const ts = this.add.tileSprite(0, 0, width, height, wintry(this, key, { toward, amount })).setOrigin(0, 0).setScrollFactor(0)
          .setTileScale(ART, ART).setDepth(depth);
        ts.parallaxFactor = factor;
        this.bgLayers.push(ts);
      });

    // a little dark over the world, that only his eyes shine through
    this.mist = this.add.rectangle(0, 0, width, height, 0x0c1830).setOrigin(0, 0).setScrollFactor(0).setDepth(30).setAlpha(0.16);

    // and snow, all the time: small and slow far off, bigger in front of him
    // (blown sideways and fast in the storm, coming in from up the road)
    const fall = (depth, every, small, slow) => this.time.addEvent({ delay: every, loop: true, callback: () => {
      if (Math.random() > this.snowfall) return;
      const blow = this.storm ? this.storm.level : 0;
      const fx = this.cameras.main.scrollX + Math.random() * (this.W + 240) - 120 + blow * 700;
      const size = small ? 2 : (Math.random() < 0.35 ? 4 : 2);
      const flake = this.add.rectangle(fx, -12, size, size, 0xe6eef6, (small ? 0.35 : 0.55) + Math.random() * 0.35).setDepth(depth);
      this.tweens.add({ targets: flake, y: this.groundY - (small ? 60 : 2), x: fx - 50 - Math.random() * 70 - blow * (900 + Math.random() * 500),
        duration: (3400 + Math.random() * 2400) * slow * (1 - 0.6 * blow), ease: 'Sine.in',
        onComplete: () => this.tweens.add({ targets: flake, alpha: 0, duration: 500, onComplete: () => flake.destroy() }) });
    } });
    fall(-21, 90, true, 1.6);
    fall(35, 75, false, 1);
  }

  // ── the ground: deep snow, his feet sinking into the top of it ──
  drawGround() {
    this.platforms = this.physics.add.staticGroup();
    for (let x = 0; x < ROAD; x += 16) {
      this.platforms.create(x, this.groundY, 'grass').setOrigin(0, 0).refreshBody().setVisible(false);
    }
    // the snow, either side of the frozen brook (knight/foxInTheIce.js draws the brook in the gap). (the
    // far side's tiles start where the near side's would have got to, so the two line up as one blanket)
    const brook = [BROOK_AT, BROOK_AT + BROOK];
    [[0, brook[0]], [brook[1], ROAD]].forEach(([from, to]) => {
      this.add.tileSprite(from, this.groundY - 4, to - from, this.H - this.groundY + 4, 'knight-snowfield').setOrigin(0, 0)
        .setTileScale(ART, ART).setTilePosition(from / ART, 0).setDepth(2);
      this.add.tileSprite(from, this.groundY - 8, to - from, 10, 'knight-snow').setOrigin(0, 0).setTileScale(ART, ART)
        .setTilePosition(from / ART, 0).setDepth(5.6);
    });
    // dry grass standing up out of the snow here and there
    const tufts = [wintry(this, 'woods-tuft-a'), wintry(this, 'woods-tuft-b'), wintry(this, 'woods-tuft-c')];
    for (let x = 90; x < ROAD; x += 70 + ((x * 29) % 110)) {
      if (x > brook[0] - 30 && x < brook[1] + 30) continue;
      if (Math.abs(x - SWORD_AT) < 110) continue;                  // (nothing growing by his sword: it's the last thing you see)
      this.add.image(x, this.groundY - 2, tufts[x % 3]).setOrigin(0.5, 1).setScale(ART).setDepth(5.7).setFlipX(x % 2 === 0);
    }
  }

  // ── the trees along the road, snow on every branch, drifts heaped at their feet ──
  dressRoad() {
    const g = this.groundY;
    const kinds = ['spruce-a', 'bare-a', 'spruce-b', 'bare-b', 'spruce-c', 'pine-a', 'spruce-b', 'bare-a'];   // (no birches: their leaves are summer's)
    // (clear of the tree and of the young spruces the animals go off into)
    const keep = [[RABBIT_AT + 320, RABBIT_AT + 520], [SWORD_AT - 220, SWORD_AT + 240], [RUN_AT + 100, RUN_AT + 460],
      [RUN_AT + 1000, RUN_AT + 1200], [BADGER_AT - 520, BADGER_AT + 180],
      [FAWN_AT - 420, FAWN_AT + 60], [FAWN_AT + 1050, FAWN_AT + 1250],
      [BROOK_AT - BRANCH_BACK - 120, BROOK_AT + BROOK + 70], [BROOK_AT + BROOK + RUNS_TO - 100, BROOK_AT + BROOK + RUNS_TO + 100],
      [BIRDS_AT - 320, BIRDS_AT + 420], [SIT_AT - 460, ROAD]];
    let i = 0;
    for (let x = 60; x < ROAD; x += 140 + ((x * 37) % 120)) {
      if (keep.some(([a, b]) => x > a && x < b)) continue;
      const key = kinds[i++ % kinds.length];
      this.add.image(x, g - 2, wintry(this, `woods-${key}`)).setOrigin(0.5, 1).setScale(ART).setDepth(3).setFlipX(i % 2 === 0);
      this.add.image(x + ((x * 7) % 30) - 15, g + 2, 'knight-drift').setOrigin(0.5, 1).setScale(ART).setDepth(6).setFlipX(x % 2 === 0);
    }
  }

  // one of the tasks is done: tick it off and bring on the next
  done(id) {
    this.guide.complete(id);
  }

  // snow thrown up: where a tree comes down, where he lands
  puff(x, y, count = 12) {
    for (let i = 0; i < count; i++) {
      const flake = this.add.rectangle(x + (Math.random() - 0.5) * 40, y, 2 + Math.round(Math.random()) * 2, 2, 0xeef3f8, 0.9).setDepth(12);
      this.tweens.add({ targets: flake, x: flake.x + (Math.random() - 0.5) * 50, y: y - 10 - Math.random() * 24,
        alpha: 0, duration: 500 + Math.random() * 400, ease: 'Quad.out', onComplete: () => flake.destroy() });
    }
  }

  // the ice giving under him: thrown back off it, a hop and a stagger, the way
  // `vx` says, and no say in where he goes for `ms`
  push(vx, ms, vy = -220) {
    this.pushVX = vx;
    this.scrambleUntil = this.time.now + ms;
    this.sitting = false;
    this.player.setVelocity(vx, vy);
  }

  // a breath clouding out of his visor and drifting off
  breathe() {
    if (this.ended || !this.player.visible) return;
    const k = this.player, way = k.flipX ? -1 : 1;
    // (his visor is a little above the middle of his frame, and lower when he's sitting)
    const low = k.anims.currentAnim?.key.endsWith('sit-out') ? 11 : 0;
    const x = k.x + way * 9 * this.size, y = k.y - (3 - low) * this.size;
    const blown = this.storm.level * 60;              // (the storm takes it, down the road)
    const warm = this.dawn.level > 0.45;              // (and the sun's in it, in the morning)
    for (let i = 0; i < 3; i++) {
      const cloud = this.add.circle(x, y, 2 + i, warm ? 0xffe6cf : 0xe6eef6, (0.32 - i * 0.07) * (warm ? 0.6 : 1)).setDepth(31);
      this.tweens.add({ targets: cloud, x: x + way * (10 + i * 7) - blown, y: y - 7 - i * 4, scale: 2.2, alpha: 0,
        duration: 1300 + i * 220, delay: i * 90, onComplete: () => cloud.destroy() });
    }
  }

  update(time, delta) {
    const dt = Math.min(50, delta);
    const body = this.player.body, px = this.player.x;
    // (while he's doing something he's on the ground, and being put where he needs to stand for it)
    const onGround = body.blocked.down || this.busy;

    // ── moving: gently with shift; ↓ and he sits down in the snow ──
    const left = this.cursors.left.isDown || this.wasd.A.isDown;
    const right = this.cursors.right.isDown || this.wasd.D.isDown;
    const down = this.cursors.down.isDown || this.wasd.S.isDown;
    const gentle = this.keyShift.isDown;
    const jump = Phaser.Input.Keyboard.JustDown(this.cursors.up) || Phaser.Input.Keyboard.JustDown(this.wasd.W) ||
                 Phaser.Input.Keyboard.JustDown(this.cursors.space);
    const scrambling = this.time.now < this.scrambleUntil;
    const wasSitting = this.sitting;
    this.sitting = onGround && down && !this.busy && !scrambling;
    // (walking into the storm, he's slower: the wind's in his face)
    const into = right && !left ? 1 - (gentle ? 0.12 : 0.38) * this.storm.level : 1;
    const speed = (gentle ? GENTLE : WALK) * into;
    this.player.anims.timeScale = 1;
    // (with or without his sword on his back)
    const anim = (key) => { const k = `${this.look}-${key}`; if (this.player.anims.currentAnim?.key !== k) this.player.play(k); };

    if (scrambling) {
      this.player.setVelocityX(this.pushVX);        // thrown back off the ice, and nothing he can do about it till he's down
    } else if (this.busy || this.ended) {
      this.player.setVelocityX(0);
    } else if (this.sitting) {
      this.player.setVelocityX(0);
      // down in the snow, legs out in front of him, low and still; by the badger (or the fawn, or the fox), facing it
      if (!wasSitting && this.badger.near(px)) this.player.setFlipX(this.badger.animal.x < px);
      else if (!wasSitting && !this.fawn.free && Math.abs(this.fawn.x - px) < 300) this.player.setFlipX(this.fawn.x < px);
      else if (!wasSitting && this.fox.watching()) this.player.setFlipX(this.fox.b0 < px);
      else if (!wasSitting && this.birds.near(px)) this.player.setFlipX(this.birds.centre() < px);
      anim('sit-out');
    } else if ((this.badger.turningBack || this.fawn.turningBack || this.birds.turningBack) && right) {
      this.player.setVelocityX(0).setFlipX(true);   // he won't go on and leave them: he turns back to them
      anim('idle');
    } else if (left) {
      this.player.setVelocityX(-speed).setFlipX(true);
      if (onGround) anim('walk');
    } else if (right) {
      this.player.setVelocityX(speed).setFlipX(false);
      if (onGround) anim('walk');
      this.player.anims.timeScale = into;
    } else if (onGround) {
      anim('idle');
      // stood back from the brook while the fox comes out: after a moment he turns to watch it
      if (this.stillFor > 600 && this.fox.watching()) this.player.setFlipX(this.fox.b0 < px);
    }
    this.stillFor = onGround && !left && !right && !scrambling && !this.busy && !this.sitting ? this.stillFor + dt : 0;
    if (!onGround) anim('jump');
    const upNow = this.jumping.ask(this.time.now, jump, onGround, body.velocity.y);
    if (upNow && !this.sitting && !this.busy && !this.ended && !scrambling) this.player.setVelocityY(-340 * this.snap);

    // how he sounds to an animal: walking in all that armour, or jumping, is
    // loud; going gently, or standing still, isn't
    const vx = Math.abs(body.velocity.x);
    this.moving = vx > 20 || !onGround;
    this.loud = !onGround || vx > GENTLE + 20;
    steps(this, onGround && vx > 20, { surface: this.surface, slow: gentle });

    // ── the snow keeps where he's been: footprints, and a spray where he lands ──
    const onIce = px > this.fox.b0 - 4 && px < this.fox.b1 + 4;     // (ice keeps no prints)
    if (onGround && !onIce && Math.abs(px - this.lastPrint) > 26) {
      this.lastPrint = px;
      this.printSide = -this.printSide;
      const print = this.add.image(px, this.groundY + 3 + this.printSide * 3, 'knight-print').setScale(ART).setDepth(5.75).setFlipX(this.player.flipX);
      this.tweens.add({ targets: print, alpha: 0, delay: 12000, duration: 3000, onComplete: () => print.destroy() });
    }
    if (onGround && !this.wasOnGround && !onIce) {
      this.puff(px, this.groundY - 6, 10);
      this.lastPrint = px - 30;                // and a print where he came down
    }
    this.wasOnGround = onGround;

    // ── the road ──
    this.rabbit.update(px);
    this.theyRun.update(px);
    this.badger.update(px, dt);
    this.fawn.update(px, dt);
    this.fox.update(px, dt, onGround);
    // the storm gets up as he goes on, and doesn't go down again till it's blown itself out over the birds
    if (!this.birds.sheltered) this.storm.toward(Math.max(this.storm.target, (px - STORM_FROM) / (STORM_FULL - STORM_FROM)));
    this.storm.update(dt);
    this.birds.update(px, dt);
    const badger = this.badger;
    if (this.guide.is('road') && this.rabbit.gone && px > SWORD_AT - 520) this.done('road');
    if (this.guide.is('sword') && this.sword.planted) this.done('sword');
    if (this.guide.is('past-sword') && px > badger.leftmost - 420) this.done('past-sword');
    if (this.guide.is('badger-near') && badger.knows) this.done('badger-near');
    if (this.guide.is('badger-dig') && badger.open) this.done('badger-dig');
    if (this.guide.is('badger-home') && badger.home) this.done('badger-home');
    if (this.guide.is('past-badger') && px > this.fawn.x - 820) this.done('past-badger');
    if (this.guide.is('fawn-near') && Math.abs(px - this.fawn.x) < 240) this.done('fawn-near');
    if (this.guide.is('fawn-calm') && this.fawn.stage === 'still') this.done('fawn-calm');
    const fox = this.fox;
    if (this.guide.is('past-fawn') && px > fox.b0 - 760) this.done('past-fawn');
    if (this.guide.is('fox-near') && fox.cracked) this.done('fox-near');
    if (this.guide.is('fox-branch') && fox.branch !== 'lying') this.done('fox-branch');
    if (this.guide.is('fox-lay') && fox.branch === 'laid') this.done('fox-lay');
    if (this.guide.is('fox-back') && fox.free) this.done('fox-back');
    const birds = this.birds;
    if (this.guide.is('on') && px > STORM_FULL - 200) this.done('on');
    if (this.guide.is('birds-near') && Math.abs(px - birds.centre()) < 260) this.done('birds-near');
    if (this.guide.is('birds-shelter') && (birds.stage === 'by' || birds.sheltered)) this.done('birds-shelter');
    // past them, the night starts to go, the further he walks the more; till he sits down to watch the sun come up
    this.dawn.toward(PALE * Phaser.Math.Clamp((px - DAWN_FROM) / (SIT_AT - DAWN_FROM), 0, 1));
    this.dawn.update(dt);
    this.atDawn.update(px);
    if (this.guide.is('past-birds') && px > SIT_AT - 650) this.done('past-birds');

    // ── what E would do, and the keys he's being asked for ──
    const offer = this.ended || scrambling ? null : (this.sword.offer(px, onGround) || badger.offer(px, onGround) ||
      this.fawn.offer(px, onGround) || fox.offer(px, onGround) || birds.offer(px, onGround) || this.atDawn.offer(px, onGround));
    // (lifting the tree and digging out the door are held: E down, and he keeps at it)
    const lifting = offer?.action === 'lift' || this.fawn.stage === 'lifting';
    const digging = !lifting && (offer?.action === 'dig' || badger.digging);
    // (the rest are a press of E, and he does it. a press anywhere else counts
    // for nothing, rather than waiting till there's something to do)
    const pressedE = Phaser.Input.Keyboard.JustDown(this.keyE);
    if (this.canLeave && (pressedE || Phaser.Input.Keyboard.JustDown(this.keyEnter))) this.leave();
    if (offer?.action && !lifting && !digging && !this.busy && pressedE) (offer.by || fox).act(offer.action);
    this.busy = lifting ? this.fawn.hold(this.keyE.isDown, dt)
      : digging ? badger.hold(this.keyE.isDown, dt)
      : (this.fawn.heaving || this.sword.busy || fox.busy || birds.busy || this.atDawn.busy);
    const over = [this.player.x, this.player.y - 82];
    if (offer && !this.busy) this.guide.prompt(offer.keys, offer.label, ...over);
    else this.guide.hidePrompt();

    // ── parallax ──
    const camX = this.cameras.main.scrollX;
    this.bgLayers.forEach((l) => { l.tilePositionX = camX * l.parallaxFactor / l.tileScaleX; });
    this.guide.update();
  }

  // the sun coming up: the night's music goes, and the ending's comes in
  sunrise() {
    fade(this, 'music-night', 0, 5000);
    fade(this, 'amb-night', 0.35, 6000);
    this.time.delayedCall(1200, () => fade(this, 'music-ending', 0.9, 8000));
  }

  // the end of his road: his name once more, over his sword in the snow; and
  // whenever you're ready, back to the start
  roadsEnd() {
    // (the view's close in on his sword by now: the words stay the size they were)
    const zoom = this.cameras.main.zoom, at = (y) => this.H / 2 + (y - this.H / 2) / zoom;
    const name = this.add.bitmapText(this.W / 2, at(this.H * 0.24), 'px-edged', 'hjalmar.').setOrigin(0.5).setScale(6 / zoom)
      .setScrollFactor(0).setDepth(95).setAlpha(0);
    this.tweens.add({ targets: name, alpha: 1, duration: 1800 });
    this.time.delayedCall(4200, () => {
      // (under his name, over the sky: down on the sunlit snow it would hardly show)
      const { parts, width } = this.guide.keyRow(['e'], 'back to the title', 2);
      const back = this.add.container(Math.round(this.W / 2 - width / 2 / zoom), Math.round(at(this.H * 0.24 + 74)), parts)
        .setScale(1 / zoom).setScrollFactor(0).setDepth(95).setAlpha(0);
      this.tweens.chain({ targets: back, tweens: [
        { alpha: 1, duration: 900 },
        { alpha: 0.45, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' }
      ] });
      this.input.once('pointerdown', () => this.leave());
      this.canLeave = true;
    });
  }

  leave() {
    if (this.leaving) return;
    this.leaving = true;
    bed(this, {}, 2600);
    this.cameras.main.fadeOut(2600, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start(titleScene()));
  }
}
