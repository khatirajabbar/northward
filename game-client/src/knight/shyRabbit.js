// The first thing Hjalmar meets on his road: a hare in the snow, which sees
// him coming and runs for the young spruces. Walk up gently or not, it makes
// no difference: it runs, the way they all do, from a great red shape in
// armour with a sword on its back.
import { play } from '../audio/sound.js';
import { wintry } from './winter.js';

const ART = 2;
const SEES = 440;         // it runs as soon as it sees him: this near, however he comes
const HEARS = 600;        // (or hears him: walking or jumping, a little sooner)
const HIDES = 420;        // how far on the young spruces are that it runs for
const TINT = 0xc8d2de;    // the moonlight on its fur

export default class ShyRabbit {
  constructor(scene, x) {
    this.scene = scene;
    this.floor = scene.groundY + 2;
    this.rabbit = scene.add.sprite(x, this.floor, 'woods-rabbit').setOrigin(0.5, 1).setScale(ART)
      .setDepth(8).setTint(TINT).play('rabbit-sit');          // facing the way he'll come (the art faces left)
    // where it goes to ground: in among young spruces up the road
    this.cover = scene.add.image(x + HIDES, scene.groundY + 6, wintry(scene, 'woods-thicket')).setOrigin(0.5, 1)
      .setScale(ART).setDepth(9.4);
    this.gone = false;
  }

  update(px) {
    if (this.gone) return;
    const near = Math.abs(this.rabbit.x - px);
    if (near < SEES || (near < HEARS && this.scene.loud)) this.bolt();
  }

  // away up the road in long hops, in under the spruces, and not seen again
  bolt() {
    const scene = this.scene, rabbit = this.rabbit;
    this.gone = true;
    play(scene, 'rustle', { volume: 0.5 });
    rabbit.setFlipX(true);
    const hop = () => {
      if (rabbit.x >= this.cover.x - 6) { rabbit.setVisible(false); return; }   // behind them now
      rabbit.play('rabbit-hop');
      const to = Math.min(this.cover.x, rabbit.x + 74);
      scene.tweens.add({ targets: rabbit, x: to, duration: 260 });
      scene.tweens.add({ targets: rabbit, y: this.floor - 18, duration: 130, yoyo: true, ease: 'Quad.out',
        onComplete: () => scene.time.delayedCall(40, hop) });
    };
    hop();
    scene.time.delayedCall(1300, () => scene.guide.say('they always run.', 3200));
  }
}
