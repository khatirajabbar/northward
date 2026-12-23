import Phaser from 'phaser';
import { game } from '../services/game.js';
import { auth, titleScene } from '../services/auth.js';
import { clock, withCurrentTime } from '../services/progress.js';
import Board from '../ui/board.js';
import { isOn, setOn } from '../audio/sound.js';
import { stopSpeaking } from '../audio/voice.js';
import { fullscreenWorks, standalone } from '../ui/touch.js';

// in the forest, once you've lit a torch: back to it, instead of all the way back to the start
const TORCH = 'back to the last torch';
const MENU_ITEMS = ['resume', TORCH, 'restart journey', 'full screen', 'music', 'sounds', 'save & quit', 'quit to title'];
// walking without an account there's nothing to save to: the same place in the
// menu offers to sign in and keep the journey instead
const KEEP = 'keep this journey';
const STORY_SCENES = ['MorningScene', 'ForestScene', 'EndingScene', 'KnightScene'];
// Hjalmar's road is short and kept nowhere: nothing to save from it, and starting again is starting his road again
const KNIGHTS_ROAD = 'KnightScene';

// The game, stopped: a board let down over it with what you can do from here.
export default class PauseScene extends Phaser.Scene {
  constructor() {
    super('PauseScene');
  }

  init(data) {
    this.caller = data.caller;
  }

  create() {
    const { width, height } = this.scale;

    this.add.rectangle(0, 0, width, height, 0x0a0e12, 0.6).setOrigin(0, 0);
    stopSpeaking();                                                     // the voice stops with everything else
    const torchLit = this.caller === 'ForestScene' && !!this.scene.get('ForestScene').currentCheckpoint;
    this.items = MENU_ITEMS.map((item) => (item === 'save & quit' && !auth.isAuthenticated() ? KEEP : item))
      .filter((item) => !(item === TORCH && !torchLit))
      .filter((item) => !(item === 'full screen' && standalone))           // (from a phone's home screen it's full screen already)
      .filter((item) => !(this.caller === KNIGHTS_ROAD && (item === 'save & quit' || item === KEEP)));
    // one choice to a plank, under the one with the heading: with all eight, a board of nine, hung a little higher to fit
    const planks = this.items.length + 1 > 8 ? 9 : 8;
    this.board = new Board(this, { x: Math.round(width / 2 - 241), y: planks === 9 ? 40 : 64, planks }).drop();
    this.board.heading('paused');
    this.board.menu(this.items.map((label) => ({ label: this.labelFor(label), item: label })), (item) => this.confirm(item.item));
    // M works in here too: keep the lines on the board saying which they are
    const relabel = () => ['music', 'sounds'].forEach((item) => this.board.setRow(this.items.indexOf(item), this.labelFor(item)));
    this.game.events.on('sound-toggled', relabel);
    this.events.once('shutdown', () => this.game.events.off('sound-toggled', relabel));
    this.board.keys([[['up', 'down'], 'choose'], [['e'], 'do it'], [['esc'], 'resume']]);
    // the traveler's line of thought would sit under the keys at the foot of the board: put it away till you're back
    const line = this.scene.get(this.caller)?.guide?.line;
    if (line) {
      line.setVisible(false);
      this.events.once('shutdown', () => line.setVisible(true));
    }

    this.input.keyboard.on('keydown-UP', () => this.board.move(-1));
    this.input.keyboard.on('keydown-W', () => this.board.move(-1));
    this.input.keyboard.on('keydown-DOWN', () => this.board.move(1));
    this.input.keyboard.on('keydown-S', () => this.board.move(1));
    this.input.keyboard.on('keydown-ENTER', () => this.board.pick());
    this.input.keyboard.on('keydown-E', () => this.board.pick());
    this.input.keyboard.on('keydown-P', () => this.resumeCaller());
    this.input.keyboard.on('keydown-ESC', () => this.resumeCaller());
  }

  confirm(item) {
    if (item === 'resume') { this.resumeCaller(); return; }
    if (item === TORCH) { this.backToTorch(); return; }
    if (item === 'restart journey') { this.restartJourney(); return; }
    if (item === 'full screen') {
      if (fullscreenWorks) { this.scale.toggleFullscreen(); return; }
      // an iPhone can't: say how to have the whole screen instead, for a moment
      const row = this.items.indexOf('full screen');
      this.board.setRow(row, 'add to home screen');
      this.time.delayedCall(4000, () => this.board.setRow(row));
      return;
    }
    if (item === 'music' || item === 'sounds') { setOn(this.game, item, !isOn(item)); return; }
    if (item === 'save & quit') { this.saveAndQuit(); return; }
    if (item === KEEP) { this.keepJourney(); return; }
    if (item === 'quit to title') this.quitToTitle();
  }

  labelFor(item) {
    if (item === 'music' || item === 'sounds') return `${item}: ${isOn(item) ? 'on' : 'off'}`;
    return item;
  }

  resumeCaller() {
    this.scene.resume(this.caller);
    this.scene.stop();
  }

  // back to the last torch you lit, as if you'd saved the journey there and come back to it:
  // what you've done stays done (and counted), what you were in the middle of starts
  // again, and the clock carries on (the time since the torch isn't taken off)
  backToTorch() {
    this.scene.get('ForestScene').saveProgress();      // how things stand now: what the forest is built back from
    STORY_SCENES.forEach((key) => this.scene.stop(key));
    this.scene.start('ForestScene');
  }

  restartJourney() {
    if (this.caller === KNIGHTS_ROAD) {
      STORY_SCENES.forEach((key) => this.scene.stop(key));
      this.scene.start(KNIGHTS_ROAD);
      return;
    }
    this.registry.set('kindness', 0);
    this.registry.set('inventory', {});
    this.registry.remove('checkpoint');
    clock.seconds = 0;
    // saved straight away as back at the start, so closing the game now doesn't
    // leave the old journey's progress waiting to be continued
    game.saveProgress(this.registry.get('sessionId'), 'MorningScene', 0, withCurrentTime(null));
    STORY_SCENES.forEach((key) => this.scene.stop(key));
    this.scene.start('MorningScene');
  }

  // remember where this journey has got to (if there's somewhere to keep it)
  save() {
    const sessionId = this.registry.get('sessionId');
    if (!sessionId) return;
    // the forest knows its own state; the other scenes just carry the last
    // saved state forward (none yet in the morning) with the play time so far
    let checkpoint;
    if (this.caller === 'ForestScene') checkpoint = this.scene.get('ForestScene').snapshot();
    else checkpoint = withCurrentTime(this.caller === 'MorningScene' ? null : this.registry.get('checkpoint'));
    game.saveProgress(sessionId, this.caller, this.registry.get('kindness') || 0, checkpoint);
  }

  saveAndQuit() {
    // (the journeys board this goes to waits for the save before it lists anything)
    this.save();
    this.quitToTitle();
  }

  // walking without an account: the board comes down to sign in or make one.
  // once you have, this journey becomes one of yours, saved as it stands
  keepJourney() {
    this.game.events.emit('door-open', {
      purpose: 'keep',
      kept: async () => {
        try {
          const session = await game.startJourney(this.registry.get('playAs') || 'lpc-khatira', auth.user.username);
          this.registry.set('sessionId', session.id);
          this.registry.set('sessionStartedAt', session.startedAt);
          this.save();
          return null;
        } catch (err) {
          console.warn('could not keep the journey:', err.message);
          return "couldn't keep it: that account's four journeys may be full";
        }
      },
      // signed in: the menu is the usual one now, with save & quit in it
      closed: (signedIn) => { if (signedIn) this.scene.restart({ caller: this.caller }); }
    });
  }

  quitToTitle() {
    STORY_SCENES.forEach((key) => this.scene.stop(key));
    this.scene.start(titleScene());
  }
}
