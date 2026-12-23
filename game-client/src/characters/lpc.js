// How big the traveler is drawn. LPC frames are 64px with the feet at y=60.
// Out in the world the forest's art is shown at 2x and indoors the cabin's at
// 2.5x, so these two keep the traveler the same size against both.
export const FOREST_SCALE = 1.25;  // out in the world (forest, ending)
export const CABIN_SCALE = 1.5;    // indoors, against the cabin furniture
export const FEET = 28;            // frame pixels from the sprite's centre down to the feet

// how big each traveler is drawn out in the world: Hjalmar, the knight
// (characters/knight.js), stands a head taller than the other two
const WORLD_SCALE = { 'lpc-hjalmar': 1.5 };
export function worldScale(characterId) {
  return WORLD_SCALE[characterId] || FOREST_SCALE;
}

// how much quicker a traveler's jumps are, to the same height: the same jump
// on someone a head taller looks slow and floaty, so the knight's is quicker
// (it goes up this much faster and comes down as much faster again, so every
// jump on the road still reaches exactly as high)
const JUMP_SNAP = { 'lpc-hjalmar': 1.3 };
export function jumpSnap(characterId) {
  return JUMP_SNAP[characterId] || 1;
}

// The traveler's physics body out in the world: 20x34 on screen, standing on
// the sprite's feet, whatever size the sprite is drawn — so the drawing can
// grow without changing how the jumps, stones and mushrooms play. `lift`
// raises the drawing above the body (sitting on the horse's back).
export function setTravelerBody(sprite, lift = 0) {
  const s = sprite.scaleY;
  sprite.body.setSize(20 / s, 34 / s);
  sprite.body.setOffset(32 - 10 / s, 60 - (34 - lift) / s);
}

// `folder`: where the sheets are, if not the character's own standard ones
// (the knight with his sword on his back is the same knight, from another folder)
export function loadLpcCharacter(scene, characterId, folder = `${characterId}/standard`) {
  // hurt.png is a single 13-frame row (832x64), not the usual 4-direction sheet
  const sheets = ['idle', 'walk', 'sit', 'jump', 'hurt', 'watering', 'slash', 'spellcast'];
  sheets.forEach((name) => {
    scene.load.spritesheet(`${characterId}-${name}-sheet`, `assets/characters/${folder}/${name}.png`, {
      frameWidth: 64,
      frameHeight: 64
    });
  });
}

export function createLpcAnims(scene, characterId) {
  scene.anims.create({
    key: `${characterId}-idle`,
    frames: scene.anims.generateFrameNumbers(`${characterId}-idle-sheet`, { start: 39, end: 40 }),
    frameRate: 2,
    repeat: -1
  });

  // standing facing you — for the board where you choose who sets out
  scene.anims.create({
    key: `${characterId}-front`,
    frames: scene.anims.generateFrameNumbers(`${characterId}-idle-sheet`, { start: 26, end: 27 }),
    frameRate: 2,
    repeat: -1
  });

  scene.anims.create({
    key: `${characterId}-walk`,
    frames: scene.anims.generateFrameNumbers(`${characterId}-walk-sheet`, { start: 40, end: 47 }),
    frameRate: 10,
    repeat: -1
  });

  scene.anims.create({
    key: `${characterId}-sit`,
    frames: [{ key: `${characterId}-sit-sheet`, frame: 41 }],
    frameRate: 1,
    repeat: -1
  });

  scene.anims.create({
    key: `${characterId}-jump`,
    frames: scene.anims.generateFrameNumbers(`${characterId}-jump-sheet`, { start: 41, end: 43 }),
    frameRate: 8,
    repeat: 0
  });

  scene.anims.create({
    key: `${characterId}-lie`,
    frames: [{ key: `${characterId}-hurt-sheet`, frame: 5 }],
    frameRate: 1,
    repeat: -1
  });

  scene.anims.create({
    key: `${characterId}-rest`,
    frames: [{ key: `${characterId}-sit-sheet`, frame: 40 }],
    frameRate: 1,
    repeat: -1
  });

  // sat down on the ground with his legs out in front of him (the knight, in the snow)
  scene.anims.create({
    key: `${characterId}-sit-out`,
    frames: [{ key: `${characterId}-sit-sheet`, frame: 39 }],
    frameRate: 1,
    repeat: -1
  });

  // seen from behind, at the window: both arms out to draw the curtains apart
  scene.anims.create({
    key: `${characterId}-part-curtains`,
    frames: [1, 2, 3, 4, 4, 4, 4, 3].map((frame) => ({ key: `${characterId}-spellcast-sheet`, frame })),
    frameRate: 8,
    repeat: 0
  });

  // seen from behind, at the mirror: an elbow working back and forth
  scene.anims.create({
    key: `${characterId}-brush`,
    frames: [3, 4, 5, 4].map((frame) => ({ key: `${characterId}-watering-sheet`, frame })),
    frameRate: 9,
    repeat: -1
  });

  // a handful of earth: crouch to gather it, then a throw from the shoulder
  scene.anims.create({
    key: `${characterId}-toss`,
    frames: [
      { key: `${characterId}-jump-sheet`, frame: 40 }, { key: `${characterId}-jump-sheet`, frame: 40 },
      { key: `${characterId}-slash-sheet`, frame: 40 }, { key: `${characterId}-slash-sheet`, frame: 42 },
      { key: `${characterId}-slash-sheet`, frame: 43 }, { key: `${characterId}-slash-sheet`, frame: 44 },
      { key: `${characterId}-idle-sheet`, frame: 39 }
    ],
    frameRate: 10,
    repeat: 0
  });

  // one frame at frameRate 4 = a 250ms bend-down beat
  scene.anims.create({
    key: `${characterId}-crouch`,
    frames: [{ key: `${characterId}-jump-sheet`, frame: 41 }],
    frameRate: 4,
    repeat: 0
  });

  // hauling on a rope, hand over hand: reach out, take hold, draw it in to the hip
  scene.anims.create({
    key: `${characterId}-haul`,
    frames: [43, 44, 44, 43, 42, 41, 41].map((frame) => ({ key: `${characterId}-watering-sheet`, frame })),
    frameRate: 10,
    repeat: -1
  });
}
