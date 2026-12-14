// His sword. He sets out with it on his back, the old greatsword, as he
// always has; and when the hare has run from him like all the rest, he takes
// it off and leaves it standing in the snow by the road, thinking that's what
// they're afraid of. (It isn't.) And there it stays all night: it's the last
// thing you see, in the morning, the sun on it.
//
// He won't walk on with it still on his back: a step past the place, and he
// stops. Like the animals, it owns its sprites and its state: the scene asks
// it what's offered here (offer) and hands it E (act).
import { play, made } from '../audio/sound.js';
import { KNIGHT, KNIGHT_ARMED } from '../characters/knight.js';
import { worldScale } from '../characters/lpc.js';
import { swordTextures, SWORD_LENGTH } from './ice.js';

const ART = 2;
const sfx = (id, instead) => (made(id) ? id : instead);

export default class SwordInTheSnow {
  constructor(scene, x) {
    this.scene = scene;
    const g = scene.groundY;
    this.x = x;                                      // where it's left
    this.state = 'carried';                          // carried → planted
    this.busy = false;
    swordTextures(scene);
    this.long = SWORD_LENGTH * worldScale(KNIGHT);
    this.blade = scene.add.image(x, this.standingY(), 'knight-sword').setScale(worldScale(KNIGHT)).setDepth(5.5).setVisible(false);
    // a drift heaped against it (hiding its point in the snow)
    scene.add.image(x + 2, g + 3, 'knight-drift').setOrigin(0.5, 1).setScale(ART).setDepth(5.62);

    // not past here with it on his back
    this.stay = scene.add.rectangle(x + 170, g - 150, 20, 300).setVisible(false);
    scene.physics.add.existing(this.stay, true);
    this.stayHit = scene.physics.add.collider(scene.player, this.stay);
  }

  // where its middle is, stood point down in the snow (its point hidden in it)
  standingY() { return this.scene.groundY + 2 - this.long / 2; }

  get planted() { return this.state === 'planted'; }

  // where the marker goes: the place to leave it
  spot() { return this.state === 'carried' && !this.busy ? [this.x, this.scene.groundY - 84] : null; }

  offer(px, onGround) {
    if (this.state !== 'carried' || this.busy || !onGround || this.scene.sitting) return null;
    if (px > this.x - 110 && px < this.x + 170) return { keys: ['e'], label: 'leave the sword here', action: 'plant', by: this };
    return null;
  }

  act(action) {
    if (action === 'plant') this.plant();
  }

  // off his back, upright in front of him, and down, point first, into the snow
  plant() {
    const scene = this.scene, k = scene.player, g = scene.groundY;
    this.busy = true;
    this.stepTo(this.x - 30, () => {
      k.setFlipX(false).play(`${KNIGHT_ARMED}-haul`);              // reaching back over his shoulder for it
      scene.time.delayedCall(300, () => {
        scene.look = KNIGHT;
        k.play(`${KNIGHT}-haul`);
        this.blade.setVisible(true).setDepth(10.5).setPosition(this.x, this.standingY() - 30);
        scene.tweens.chain({ targets: this.blade, tweens: [
          { y: this.standingY() - 18, duration: 420, ease: 'Sine.out' },
          { y: this.standingY(), duration: 120, ease: 'Quad.in' }
        ], onComplete: () => {
          this.blade.setDepth(5.5);
          play(scene, sfx('sword-snow', 'earth'), { volume: 0.75 });
          scene.puff(this.x, g - 4, 14);
          scene.cameras.main.shake(130, 0.003);
          k.play(`${KNIGHT}-idle`);
          this.state = 'planted';
          this.stayHit.destroy();
          this.stay.destroy();
          // and he stands a moment by it, before he goes on without it
          scene.time.delayedCall(1100, () => { this.busy = false; });
        } });
      });
    });
  }

  // he goes to where he needs to stand for it, then does it
  stepTo(x, then) {
    const scene = this.scene, k = scene.player, from = k.x;
    if (Math.abs(x - from) < 3) { then(); return; }
    k.setFlipX(x < from).play(`${scene.look}-walk`, true);
    scene.tweens.addCounter({ from, to: x, duration: Math.abs(x - from) * 7,
      onUpdate: (t) => k.body.reset(t.getValue(), k.y),
      onComplete: () => then() });
  }
}
