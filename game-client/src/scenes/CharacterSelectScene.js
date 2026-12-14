import Phaser from 'phaser';
import { game } from '../services/game.js';
import { auth, titleScene } from '../services/auth.js';
import { clock } from '../services/progress.js';
import { hjalmar } from '../services/hjalmar.js';
import { KNIGHT } from '../characters/knight.js';
import { FOREST_SCALE, worldScale } from '../characters/lpc.js';
import Roadside from '../ui/roadside.js';
import Board, { GOLD } from '../ui/board.js';

const TRAVELERS = ['lpc-khatira', 'lpc-oliver'];
const P = 3;                 // the board's art is shown at 3x
// the frames cut into the board, in its own pixels: two side by side, or three
// once Hjalmar is waiting (narrower, and everyone in them drawn a little smaller)
const WELLS = {
  2: { xs: [12, 86], y: 28, w: 58, h: 94, scale: 4 },
  3: { xs: [7, 56, 105], y: 28, w: 44, h: 94, scale: 3.5 }
};

// Who is setting out: the travelers side by side, in frames cut into the
// board, and the one you choose is the one walking the road underneath. Once
// the road has been walked to its end, there are three: Hjalmar, the knight,
// has his own short road (KnightScene) and is never a journey that's kept.
export default class CharacterSelectScene extends Phaser.Scene {
  constructor() {
    super('CharacterSelectScene');
  }

  init(data) {
    this.seamless = !!(data && data.seamless);
    this.meet = !!(data && data.meet);      // just met at the end of the road: he's the one chosen
    this.full = !!(data && data.full);      // all four journeys in use: a new one needs room making first
  }

  create() {
    this.roadside = new Roadside(this);
    const board = this.board = new Board(this).drop();
    const knightHere = hjalmar.has();
    const travelers = knightHere ? [...TRAVELERS, KNIGHT] : TRAVELERS;
    // (the first time he's here, the board says so, and he's the one chosen)
    const fresh = knightHere && !hjalmar.seen();
    board.heading(fresh ? 'a new traveler is waiting' : 'choose your traveler');
    if (knightHere) hjalmar.see();
    const well = WELLS[travelers.length];
    this.flakes = [];

    this.cards = travelers.map((id, i) => {
      const [x, y] = board.at(well.xs[i], well.y);
      const w = well.w * P, h = well.h * P;
      // cut into the wood like the sign-in fields: dark along the top, the lower lip catching the light.
      // (his is a little window onto the winter night his road is in, with the snow coming down)
      const night = id === KNIGHT;
      board.add(this.add.rectangle(x, y + P, w, h, 0xc99a62).setOrigin(0, 0));
      board.add(this.add.rectangle(x, y, w, h, night ? 0x121827 : 0x2a1a10).setOrigin(0, 0));
      board.add(this.add.rectangle(x, y, w, P, night ? 0x090c15 : 0x170d07).setOrigin(0, 0));
      if (night) this.snowIn(x, y, w, h);
      // (Hjalmar stands a head taller, as he does out in the world)
      const scale = well.scale * worldScale(id) / FOREST_SCALE;
      const sprite = board.add(this.add.sprite(x + w / 2, y + h - 2 * P, `${id}-idle-sheet`, 26).setOrigin(0.5, 1).setScale(scale));
      sprite.play(`${id}-front`);
      const ring = board.add(this.add.rectangle(x - P, y - P, w + 2 * P, h + 2 * P).setOrigin(0, 0)
        .setStrokeStyle(P, GOLD).setVisible(false));
      const zone = board.add(this.add.zone(x, y, w, h).setOrigin(0, 0).setInteractive({ useHandCursor: true }));
      zone.on('pointerover', () => this.highlight(i));
      zone.on('pointerdown', () => { this.highlight(i); this.confirm(); });
      return { id, sprite, ring };
    });
    board.keys([[['left', 'right'], 'choose'], [['e'], 'set out'], [['esc'], 'back']]);

    this.confirmed = false;
    const first = this.meet || fresh ? KNIGHT : this.registry.get('playAs');
    this.highlight(Math.max(0, travelers.indexOf(first)));

    this.input.keyboard.on('keydown-LEFT', () => this.move(-1));
    this.input.keyboard.on('keydown-A', () => this.move(-1));
    this.input.keyboard.on('keydown-RIGHT', () => this.move(1));
    this.input.keyboard.on('keydown-D', () => this.move(1));
    this.input.keyboard.on('keydown-ENTER', () => this.confirm());
    this.input.keyboard.on('keydown-E', () => this.confirm());
    this.input.keyboard.on('keydown-ESC', () => this.back());

    if (!this.seamless) this.cameras.main.fadeIn(400, 0, 0, 0);
  }

  // snow coming down behind him in his frame
  snowIn(x, y, w, h) {
    this.snowBox = { left: x + P, right: x + w - 2 * P, top: y + P, bottom: y + h - 2 * P };
    for (let i = 0; i < 18; i++) {
      const flake = this.board.add(this.add.rectangle(0, 0, P, P, 0xe6edf7, 0.45 + Math.random() * 0.45).setOrigin(0, 0));
      flake.fall = 9 + Math.random() * 12;               // board pixels a second
      flake.setPosition(Phaser.Math.Between(this.snowBox.left, this.snowBox.right),
        Phaser.Math.Between(this.snowBox.top, this.snowBox.bottom));
      this.flakes.push(flake);
    }
  }

  update(time, delta) {
    const box = this.snowBox;
    this.flakes.forEach((flake) => {
      flake.y += flake.fall * P * delta / 1000;
      if (flake.y > box.bottom) flake.setPosition(Phaser.Math.Between(box.left, box.right), box.top);
    });
  }

  move(dir) {
    this.highlight(Phaser.Math.Clamp(this.selectedIndex + dir, 0, this.cards.length - 1));
  }

  highlight(index) {
    if (this.confirmed) return;
    this.selectedIndex = index;
    this.cards.forEach((card, i) => {
      card.ring.setVisible(i === index);
      card.sprite.setTint(i === index ? 0xffffff : 0x8f8272);     // the others stand back in the shade
    });
    this.roadside.setTraveler(this.cards[index].id);
  }

  back() {
    if (this.confirmed) return;
    this.confirmed = true;
    this.board.lift(() => this.scene.start(titleScene(), { seamless: true }));
  }

  confirm() {
    if (this.confirmed) return;
    this.confirmed = true;
    const travelerId = this.cards[this.selectedIndex].id;
    if (travelerId === KNIGHT) { this.hisRoad(); return; }
    // all four journeys in use: back to them, to let one go, and then this one sets out
    if (this.full) {
      this.registry.set('playAs', travelerId);
      this.board.lift(() => this.scene.start('SessionSelectScene', { seamless: true, roomFor: travelerId }));
      return;
    }
    this.board.lift();
    setOut(this, travelerId);
  }

  // Hjalmar's road: short, and kept nowhere (no journey, nothing saved)
  hisRoad() {
    this.registry.set('playAs', KNIGHT);
    ['sessionId', 'sessionStartedAt', 'checkpoint'].forEach((key) => this.registry.remove(key));
    this.board.lift();
    this.cameras.main.fadeOut(700, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('KnightScene'));
  }
}

// Setting out on a new journey: from the morning, with nothing carried over
// from the last one (and with an account, a journey kept for it). The journeys
// board sets out this way too, once it's made room for one.
export function setOut(scene, travelerId) {
  clock.seconds = 0;
  scene.registry.set('playAs', travelerId);
  ['sessionId', 'sessionStartedAt', 'checkpoint'].forEach((key) => scene.registry.remove(key));
  scene.registry.set('kindness', 0);
  keepJourney(scene.registry, travelerId);
  scene.cameras.main.fadeOut(500, 0, 0, 0);
  scene.cameras.main.once('camerafadeoutcomplete', () => scene.scene.start('MorningScene'));
}

async function keepJourney(registry, travelerId) {
  if (!auth.isAuthenticated()) return;          // walking without an account: nothing is kept
  try {
    const session = await game.startJourney(travelerId, auth.user.username);
    registry.set('sessionId', session.id);
    registry.set('sessionStartedAt', session.startedAt);
  } catch (err) {
    console.warn('starting journey without a saved session:', err.message);
  }
}
