// A little way on from where he's left his sword: a fox, trotting out of the
// young spruces ahead, and a doe in the open beyond them, nosing in the snow
// for something to eat. The fox sees him and stops dead, and runs, back the
// way it came; and the doe's head comes up and she's gone too, in long bounds
// up the road. It wasn't the sword.
import { play } from '../audio/sound.js';
import { wintry } from './winter.js';

const ART = 2;
const TINT = 0xc8d2de;    // the moonlight on their coats
const SEES = 220;         // he's this far short of where the fox comes out to, and out it comes

export default class TheyRun {
  constructor(scene, x) {
    this.scene = scene;
    const g = scene.groundY;
    this.x = x;                        // where the fox trots out to, before it sees him
    this.coverX = x + 230;             // the young spruces it comes out of, and goes back into
    this.farX = x + 1100;              // where the doe goes off into the trees
    this.stage = 'waiting';            // waiting → seen → gone
    this.floor = g + 4;
    this.fox = scene.add.sprite(this.coverX + 10, g + 4, 'woods-fox').setOrigin(0.5, 1).setScale(ART).setDepth(8)
      .setTint(TINT).setVisible(false);
    // (the art faces left: toward him)
    this.doe = scene.add.sprite(x + 340, this.floor, 'woods-doe').setOrigin(0.5, 1).setScale(ART).setDepth(8)
      .setTint(TINT).play('doe-nose');
    scene.add.image(this.coverX, g + 6, wintry(scene, 'woods-thicket')).setOrigin(0.5, 1).setScale(ART).setDepth(9.4);
    scene.add.image(this.farX, g + 6, wintry(scene, 'woods-thicket')).setOrigin(0.5, 1).setScale(ART).setDepth(9.4);
  }

  update(px) {
    if (this.stage === 'waiting' && this.scene.sword.planted && px > this.x - SEES) this.foxOut();
  }

  // out of the spruces at a trot; it sees him, and stops dead
  foxOut() {
    const scene = this.scene, fox = this.fox;
    this.stage = 'seen';
    fox.setVisible(true).play('fox-walk');
    scene.tweens.add({ targets: fox, x: this.x + 110, duration: 1000, ease: 'Sine.out', onComplete: () => {
      fox.play('fox-idle');
      this.doe.play('doe-idle');                                      // (and she lifts her head)
      scene.time.delayedCall(700, () => this.allRun());
    } });
  }

  // and away, the two of them
  allRun() {
    const scene = this.scene, fox = this.fox;
    this.stage = 'gone';
    play(scene, 'rustle', { volume: 0.45 });
    fox.setFlipX(true).play('fox-run');
    scene.tweens.add({ targets: fox, x: this.coverX + 6, duration: 380, onComplete: () => fox.setVisible(false) });
    this.doe.play('doe-frightened');
    scene.time.delayedCall(320, () => { this.doe.setFlipX(true); this.bound(); });
    scene.time.delayedCall(1800, () => scene.guide.say("it isn't the sword.", 3600));
  }

  // long bounds up the road, into the trees far ahead
  bound() {
    const scene = this.scene, doe = this.doe;
    if (doe.x >= this.farX - 10) { doe.setVisible(false); return; }
    doe.play('doe-leap');
    scene.tweens.add({ targets: doe, x: Math.min(this.farX, doe.x + 130), duration: 440 });
    scene.tweens.add({ targets: doe, y: this.floor - 26, duration: 220, yoyo: true, ease: 'Quad.out',
      onComplete: () => { doe.play('doe-walk'); scene.time.delayedCall(60, () => this.bound()); } });
  }
}
