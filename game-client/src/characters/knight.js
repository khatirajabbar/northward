// Hjalmar, the red knight: the traveler you can be once the road has been
// walked. His sheets are laid out like a traveler's (drawn from LPC parts;
// who made them is in assets/characters/lpc-hjalmar/credits), so he walks,
// jumps and sits like Khatira and Oliver. What's his own is here.
import { loadLpcCharacter } from './lpc.js';

export const KNIGHT = 'lpc-hjalmar';
// (his everyday sheets are without a sword: standard/. With the greatsword on
// his back, for when he takes it up, they're in armed/, the same frames, and
// they're loaded as a look of their own: KNIGHT_ARMED-walk and so on)
export const KNIGHT_ARMED = 'lpc-hjalmar-armed';

const SHEETS = ['idle', 'walk', 'sit', 'jump', 'hurt', 'watering', 'slash', 'spellcast'];
const OVER_THE_NIGHT = 53;      // over the evening's shade (world/evening.js), with the torches' flames

export function loadKnight(scene) {
  loadLpcCharacter(scene, KNIGHT);
  loadLpcCharacter(scene, KNIGHT_ARMED, `${KNIGHT}/armed`);
  // his eyes on their own, frame for frame, so they can be drawn over the dark
  SHEETS.forEach((name) => {
    scene.load.spritesheet(`${KNIGHT}-glow-${name}-sheet`, `assets/characters/${KNIGHT}/glow/${name}.png`, {
      frameWidth: 64,
      frameHeight: 64
    });
  });
}

// What only he does, cut from the same sheets as everything else
// (characters/lpc.js), with his sword on his back or without: digging, down on
// bent knees and then flinging it back; lifting something heavy up onto his
// shoulders, a step at a time (LIFT); and reaching, a hand up in front of him.
export const LIFT = 4;
export function createKnightAnims(scene) {
  [KNIGHT, KNIGHT_ARMED].forEach((who) => {
    const add = (key, frames, frameRate, repeat = -1) => {
      if (scene.anims.exists(`${who}-${key}`)) return;
      scene.anims.create({ key: `${who}-${key}`, frames: frames.map(([sheet, frame]) => ({ key: `${who}-${sheet}-sheet`, frame })), frameRate, repeat });
    };
    add('dig', [['jump', 40], ['jump', 40], ['slash', 40], ['spellcast', 43], ['spellcast', 44], ['spellcast', 43]], 6 / 0.64);
    [['jump', 40], ['slash', 40], ['spellcast', 42], ['spellcast', 44]].forEach((frame, i) => add(`lift-${i}`, [frame], 1));
    add('reach', [['spellcast', 44]], 1);        // a hand up in front of him, at his shoulder
    add('back', [['spellcast', 43]], 1);         // reaching back over his shoulder
    add('stoop', [['jump', 40]], 1);             // knees bent, down to something
    add('hold', [['watering', 43]], 1);          // both hands on something at his waist
  });
}

// His eyes glow in the dark of his helm. On his own sheets they'd go dark
// with everything else as the evening falls, so they're also drawn on a
// sprite of their own over the night's shade, kept on whatever frame he's
// showing, wherever he is (after the physics has moved him, each frame).
export function knightEyes(scene, knight) {
  const eyes = scene.add.sprite(knight.x, knight.y, `${KNIGHT}-glow-idle-sheet`, 39).setDepth(OVER_THE_NIGHT);
  eyes.glow = 1;          // how brightly they shine (in daylight, hardly at all)
  const follow = () => {
    if (!knight.active) { eyes.setVisible(false); return; }
    const frame = knight.frame;
    const name = /-([a-z]+)-sheet$/.exec(frame.texture.key)?.[1];
    const key = `${KNIGHT}-glow-${name}-sheet`;
    if (!name || !scene.textures.exists(key)) { eyes.setVisible(false); return; }
    eyes.setTexture(key, frame.name)
      .setPosition(knight.x, knight.y)
      .setScale(knight.scaleX, knight.scaleY)
      .setFlip(knight.flipX, knight.flipY)
      .setOrigin(knight.originX, knight.originY)
      .setAngle(knight.angle)
      .setAlpha(knight.alpha * eyes.glow)
      .setVisible(knight.visible);
  };
  scene.events.on('postupdate', follow);
  scene.events.once('shutdown', () => scene.events.off('postupdate', follow));
  return eyes;
}
