// The clouds, drifting over on their own time, whatever you do down on the
// road: so slowly you only notice when you've stopped. They lie in the day's
// sky, under the evening's (world/evening.js), which covers them as it falls.

const ART = 2;
const FAR = 0.02;             // how little they shift as you walk: they're a long way up

// where each starts (screen px), and how fast it goes (px a second)
const SKY = [
  { key: 'cloud-a', x: 240, y: 92, pace: 4 },
  { key: 'cloud-b', x: 840, y: 60, pace: 3 },
  { key: 'cloud-c', x: 1080, y: 184, pace: 6 },
  { key: 'cloud-d', x: 520, y: 220, pace: 5 },
  { key: 'cloud-b', x: 1420, y: 128, pace: 4.5, flip: true }
];

// kept outside any one scene, so the sky carries on from one to the next
let blown = 0;                // seconds of wind so far

export default class Clouds {
  constructor(scene, depth = -29.95) {
    this.scene = scene;
    this.list = SKY.map((c) => {
      const cloud = scene.add.image(0, c.y, `woods-${c.key}`).setScale(ART).setScrollFactor(0).setDepth(depth).setFlipX(!!c.flip);
      cloud.sky = c;
      return cloud;
    });
    this.place(0);
  }

  place(scrollX) {
    const round = this.scene.scale.width + 420;      // off one side, and back in at the other
    this.list.forEach((cloud) => {
      const x = cloud.sky.x + blown * cloud.sky.pace - scrollX * FAR;
      cloud.x = Math.round(((x % round) + round) % round) - 210;
    });
  }

  update(scrollX, delta) {
    blown += Math.min(delta, 100) / 1000;
    this.place(scrollX);
  }
}
