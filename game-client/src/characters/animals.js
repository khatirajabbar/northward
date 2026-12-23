// The forest's animals are sprite sheets drawn by tools/animals.mjs. This is
// the list of sheets to load and the animations cut from them — the sizes and
// frame numbers mirror FRAMES at the bottom of that file. (The torch and
// campfire flames are drawn the same way, so they live here too.)

const SHEETS = [
  ['horse', 62, 42], ['horse-grey', 62, 42], ['horse-dark', 62, 42], ['foal', 42, 32],
  ['cat', 28, 20], ['rabbit', 22, 17], ['bird', 18, 15], ['doe', 50, 39], ['fawn', 34, 28], ['doe-far', 30, 23], ['fox', 46, 26], ['badger', 42, 22], ['bullfinch', 12, 11], ['bullfinch-hen', 12, 11], ['stag', 68, 38], ['moose', 86, 60], ['squirrel', 30, 20], ['duck', 26, 18], ['duckling', 14, 12], ['turtle', 26, 16], ['fish', 22, 15], ['owlet', 14, 15], ['tawny', 24, 24], ['bee', 13, 11],
  ['bee-pet', 120, 80],
  ['tit', 18, 15], ['butterfly-a', 9, 8], ['butterfly-b', 9, 8], ['butterfly-c', 9, 8], ['frog', 18, 11],
  ['flame', 11, 16], ['campfire', 18, 24]
];

// art pixels from the horse's hooves up to its back — where a rider sits
export const HORSE_BACK = 28;

export function loadAnimals(scene) {
  SHEETS.forEach(([name, frameWidth, frameHeight]) => {
    scene.load.spritesheet(`woods-${name}`, `assets/woods/${name}.png`, { frameWidth, frameHeight });
  });
}

export function createAnimalAnims(scene) {
  const add = (key, sheet, frames, frameRate, repeat = -1) => {
    scene.anims.create({ key, frames: frames.map((frame) => ({ key: `woods-${sheet}`, frame })), frameRate, repeat });
  };

  // every horse has the same moves, whatever its coat
  ['horse', 'horse-grey', 'horse-dark', 'foal'].forEach((h) => {
    add(`${h}-idle`, h, [0, 0, 2, 0, 0, 1, 0, 3, 0, 2], 2.5);     // a breath, a swish of the tail, an ear
    add(`${h}-walk`, h, [4, 5, 6, 7, 8, 9, 10, 11], 10);
    add(`${h}-graze`, h, [12, 13, 12, 13, 12, 12, 13, 12], 2.5);
    add(`${h}-eat`, h, [14, 15, 14, 15, 14, 15, 14, 15], 6, 0);   // a carrot from your hand
  });

  add('cat-stand', 'cat', [0], 1);
  add('cat-walk', 'cat', [0, 1, 2, 3], 8);
  add('cat-sit', 'cat', [4, 4, 4, 4, 5, 4, 4, 5], 3);              // the tip of its tail flicks
  add('cat-scared', 'cat', [6], 1);
  add('cat-held', 'cat', [7], 1);

  add('rabbit-sit', 'rabbit', [0, 0, 0, 1, 0, 0, 1, 0], 4);        // an ear drops and lifts
  add('rabbit-hop', 'rabbit', [2, 3, 4, 5], 12, 0);                // one hop: gather, spring, stretch, land

  ['doe', 'fawn'].forEach((d) => {
    add(`${d}-idle`, d, [0, 0, 0, 1, 0, 0, 1, 1], 2.5);           // an ear turning, listening
    add(`${d}-walk`, d, [2, 3, 4, 5, 6, 7], 10);
    add(`${d}-leap`, d, [8], 1);
    add(`${d}-nose`, d, [9], 1);
    add(`${d}-frightened`, d, [10, 0, 10, 1], 9);
  });

  // the fawn down under the tree on Hjalmar's road: fighting to get out, or quiet
  add('fawn-struggle', 'fawn', [11, 12, 11, 12, 12, 12], 7);
  add('fawn-down', 'fawn', [13, 13, 13, 14, 13, 13, 14, 14], 2.5);
  // and the doe a long way off between the trees (world/life.js)
  add('doe-far-idle', 'doe-far', [0, 0, 0, 1, 0, 0, 1, 1], 2.5);
  add('doe-far-walk', 'doe-far', [2, 3, 4, 5, 6, 7], 8);
  add('doe-far-nose', 'doe-far', [9], 1);

  // the fox in the ice on Hjalmar's road: paddling slowly as it tires, or
  // thrashing when it's frightened; then out, a shake, and away
  add('fox-idle', 'fox', [0, 0, 0, 1, 0, 0, 1, 1], 2.5);
  add('fox-walk', 'fox', [2, 3, 4, 5, 6, 7], 9);
  add('fox-run', 'fox', [2, 3, 4, 5, 6, 7], 16);
  add('fox-leap', 'fox', [8], 1);
  add('fox-shake', 'fox', [9, 10], 14);
  add('fox-swim', 'fox', [11, 12], 3);
  add('fox-struggle', 'fox', [11, 12], 9);
  add('fox-haul', 'fox', [16, 17], 4);
  // and at dawn, lying down in the snow at his back: watching, an ear turning, its head down on its paws
  add('fox-lie', 'fox', [13, 13, 13, 13, 14, 13, 13, 13, 13, 13, 14, 14], 2.5);
  add('fox-rest', 'fox', [15], 1);

  // the old badger on Hjalmar's road, blind: standing with its nose up to
  // listen, shuffling along, nose down in the snow, hunched and frightened,
  // and asleep at dawn, breathing
  add('badger-idle', 'badger', [0, 0, 0, 1, 1, 1, 0, 0], 2.5);
  add('badger-walk', 'badger', [2, 3, 4, 5, 6, 7], 8);
  add('badger-sniff', 'badger', [8, 9, 8, 9, 8, 0], 5);
  add('badger-afraid', 'badger', [10], 1);
  add('badger-asleep', 'badger', [11, 11, 12, 12], 1.6);

  // the bullfinches down in the snow in Hjalmar's storm: a ball of feathers
  // shivering in the wind, or still where it's out of it; up on their legs,
  // hopping, trying their wings; shaking the snow off, and away
  ['bullfinch', 'bullfinch-hen'].forEach((b) => {
    add(`${b}-cold`, b, [0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0], 14);
    add(`${b}-snug`, b, [0], 1);
    add(`${b}-sleek`, b, [2, 2, 2, 2, 2, 0], 3);
    add(`${b}-hop`, b, [3], 1);
    add(`${b}-flutter`, b, [4, 5], 16);
    add(`${b}-shake`, b, [6, 0, 6, 0, 6, 0], 14, 0);
    add(`${b}-fly`, b, [7, 8, 9, 8], 16);
  });

  // the old stag never gets up: what moves is his breathing, and an ear now and then
  add('stag-watching', 'stag', [0, 0, 0, 2, 2, 2, 0, 1, 0, 2, 2, 2], 2);
  add('stag-drinking', 'stag', [3], 1);
  add('stag-tired', 'stag', [4, 4, 4, 5, 5, 5], 2);
  add('stag-asleep', 'stag', [6, 6, 6, 6, 7, 7, 7, 7], 2);

  // the moose by the road: eating, an ear turning, its head coming up, looking about
  add('moose-graze', 'moose', [0, 1, 0, 1, 0, 0, 1, 0], 3);
  add('moose-listen', 'moose', [2], 1);
  add('moose-rise', 'moose', [3], 1);
  add('moose-look', 'moose', [4, 4, 5, 4, 6, 4], 3);
  add('moose-stamp', 'moose', [7, 4, 7, 4], 7);
  add('moose-walk', 'moose', [8, 9, 10, 11, 12, 13, 14, 15], 12);

  add('squirrel-sit', 'squirrel', [0, 0, 0, 1, 0, 0, 1, 0], 4);   // nose down, the tail twitching
  add('squirrel-alert', 'squirrel', [2], 1);
  add('squirrel-run', 'squirrel', [3, 4, 5, 6], 14);
  add('squirrel-holding', 'squirrel', [7], 1);
  add('squirrel-peek', 'squirrel', [8], 1);

  add('duck-stand', 'duck', [0, 0, 0, 1, 1, 0], 2);              // looking about
  add('duck-call', 'duck', [2], 1);
  add('duck-walk', 'duck', [3, 4], 7);
  add('duck-swim', 'duck', [5, 5, 5, 6, 6, 5], 2);
  add('duckling-stand', 'duckling', [0], 1);
  add('duckling-peep', 'duckling', [0, 1, 0, 1, 0, 0, 0], 6);
  add('duckling-walk', 'duckling', [2, 3], 10);
  add('duckling-hop', 'duckling', [4], 1);
  add('duckling-swim', 'duckling', [5], 1);
  add('duckling-held', 'duckling', [6, 6, 6, 7, 6, 6, 6, 6, 7, 6], 5);   // in your hands, peeping now and then

  add('turtle-back', 'turtle', [0, 1], 6);                       // feet going and going
  add('turtle-shy', 'turtle', [2], 1);
  add('turtle-walk', 'turtle', [3, 4], 3);

  // the trout left in a puddle: gasping on its side, flapping, wriggling in your hands
  add('fish-gasp', 'fish', [0, 0, 1, 0, 0, 0], 4);
  add('fish-flap', 'fish', [2, 3, 2, 0], 9);
  add('fish-held', 'fish', [4, 2, 4, 3], 6);

  // the owl chick fallen out of its nest, and its mother watching from above
  add('owlet-sit', 'owlet', [0, 0, 0, 0, 1, 0, 3, 0, 4, 0], 4);
  add('owlet-call', 'owlet', [2], 1);
  add('tawny-watch', 'tawny', [0, 0, 0, 1, 0, 0, 0, 2, 2, 2, 0, 0], 2);
  add('tawny-fly', 'tawny', [3, 0, 3], 8);

  add('bee-feed', 'bee', [0, 0, 1, 1, 0, 0, 0], 3);               // busy on a flower, a step now and then
  add('bee-fly', 'bee', [2, 3], 18);
  // the close-up of your fingertip on its fur
  add('bee-pet', 'bee-pet', [0, 1, 2, 1], 3);

  // who else is about on the road (world/life.js)
  add('tit-peck', 'tit', [0, 1, 0, 1, 1, 0, 0, 0], 5);
  add('tit-stand', 'tit', [0], 1);
  add('tit-fly', 'tit', [2, 3, 4, 5], 16);
  ['a', 'b', 'c'].forEach((b) => add(`butterfly-${b}`, `butterfly-${b}`, [0, 1, 2, 1], 11));
  add('frog-sit', 'frog', [0, 0, 1, 0, 0, 0, 1, 0], 4);
  add('frog-leap', 'frog', [2], 1);

  add('bird-perch', 'bird', [0], 1);
  add('bird-struggle', 'bird', [0, 1, 2, 1], 10);
  add('bird-fly', 'bird', [3, 4, 5, 6], 14);

  add('flame-burn', 'flame', [0, 1, 2, 3], 8);
  add('campfire-burn', 'campfire', [0, 1, 2, 3], 7);
}
