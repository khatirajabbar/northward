import Phaser from 'phaser';
import { loadLpcCharacter, createLpcAnims } from '../characters/lpc.js';
import { loadAnimals, createAnimalAnims } from '../characters/animals.js';
import { loadKnight, KNIGHT, KNIGHT_ARMED, createKnightAnims } from '../characters/knight.js';
import { encodeProgress } from '../services/progress.js';
import { auth } from '../services/auth.js';

export default class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload() {
    const { width, height } = this.scale;

    // while everything loads: the game's own lettering, which the page brings
    // as a font file (the drawn letters aren't loaded yet — they're in the queue below)
    const waiting = [
      this.add.text(width / 2, height / 2 - 30, 'northward', { fontFamily: 'northward, monospace', fontSize: '60px', color: '#f7efd9' }),
      this.add.text(width / 2, height / 2 + 34, 'loading the forest...', { fontFamily: 'northward, monospace', fontSize: '20px', color: '#8a9aa0' })
    ];
    waiting.forEach((text) => text.setOrigin(0.5));
    // if the font file arrives after the words were first drawn, draw them again
    if (document.fonts) document.fonts.load('20px northward').then(() => waiting.forEach((text) => { if (text.active) text.updateText(); }));

    // how far along it is: a thin line that fills under the words (the first
    // visit on a slow phone has a couple of megabytes of pictures to fetch)
    const barW = 240, barY = height / 2 + 70;
    this.add.rectangle(width / 2, barY, barW, 2, 0xf7efd9, 0.15);
    const bar = this.add.rectangle(width / 2 - barW / 2, barY, barW, 2, 0xf7efd9, 0.8).setOrigin(0, 0.5).setScale(0, 1);
    this.load.on('progress', (done) => bar.setScale(done, 1));

    loadLpcCharacter(this, 'lpc-khatira');
    loadLpcCharacter(this, 'lpc-oliver');
    loadKnight(this);


    // the invisible tiles the forest's ground and the bridge's boards are made of
    this.load.image('grass', 'assets/tiles/grass.png');

    // The morning cabin — drawn by tools/cabin-art.mjs: the far distance, the
    // clearing with the whole house, and the pieces the scene moves, swaps or layers
    ['backdrop', 'scene', 'quilt', 'quilt-lump', 'sleeper-khatira', 'sleeper-oliver', 'window-front',
      'curtain-shut', 'curtain-open', 'bird', 'sofa', 'mug', 'bowl', 'bowl-cereal', 'bowl-milk',
      'fridge', 'fridge-open', 'fridge-plant', 'bag', 'door-shut', 'door-open',
      'glow', 'sunlight', 'puff', 'steam', 'note', 'sparkle', 'zzz'
    ].forEach((name) => this.load.image(`home-${name}`, `assets/home/${name}.png`));

    // The forest — drawn by tools/forest-art.mjs: sky, the tree lines behind
    // the road, the ground, and every prop along the way
    ['sky', 'cloud-a', 'cloud-b', 'cloud-c', 'cloud-d', 'far', 'mid', 'near', 'ground', 'fringe',
      'spruce-a', 'spruce-b', 'spruce-c', 'pine-a', 'birch-a', 'birch-b', 'oak-a', 'bush-a', 'bush-b',
      'tuft-a', 'tuft-b', 'tuft-c', 'flower-white', 'flower-yellow', 'flower-pink', 'fern', 'pebble', 'stump',
      'carrot', 'mound-a', 'mound-b', 'pond',
      'fox-log', 'fox-cub', 'fox-cub-sit', 'fox-eyes', 'bread',
      'icon-bread', 'icon-carrot', 'icon-water', 'icon-rope',
      'tallgrass-a', 'tallgrass-b', 'tallgrass-c', 'tallgrass-low-a', 'tallgrass-low-b', 'bramble-a', 'bramble-b', 'bramble-c', 'bramble-low',
      'stone-a', 'stone-b', 'stone-c', 'water', 'torch', 'mud', 'dish',
      'acorn', 'icon-acorn', 'oak-old', 'snag', 'fallen-log', 'windfall', 'trunk-long', 'thicket', 'puddle', 'owl-tree', 'handcart', 'cart-wheel', 'wedge-stone', 'ledge-1', 'ledge-2', 'ledge-3', 'ledge-4', 'bog', 'bog-post', 'plank-rotten', 'plank', 'trestle', 'daisy-tall', 'daisy-tall-yellow',
      'hill', 'mushroom', 'boulder', 'daisy-white', 'daisy-yellow', 'daisy-white-small', 'daisy-yellow-small',
      'dusk-cold', 'dusk-warm', 'moon', 'sun', 'dusk-cloud-a', 'dusk-cloud-b', 'oak-b', 'bare-a', 'bare-b',
      'snow-spruces-a', 'snow-spruces-b', 'snow-tree',        // (Hjalmar's road: tools/winter-art.mjs)
      'nest-bough', 'nest', 'bird-fallen', 'grave-mound', 'fire-pit', 'fire-logs', 'stick'
    ].forEach((name) => this.load.image(`woods-${name}`, `assets/woods/${name}.png`));
    loadAnimals(this);

    // The guide — drawn by tools/ui-art.mjs: the note, the task tag, the keys,
    // and the game's own pixel font (plain for paper, edged for over the world)
    ['title', 'bin', 'sign', 'sign-8', 'sign-9', 'rope', 'note', 'note-tall', 'note-long', 'note-longer', 'tag', 'marker', 'checkbox', 'tick',
      'key-e', 'key-i', 'key-f', 'key-x', 'key-s', 'key-left', 'key-right', 'key-up', 'key-down', 'key-shift', 'key-esc']
      .forEach((name) => this.load.image(`ui-${name}`, `assets/ui/${name}.png`));
    this.load.bitmapFont('px', 'assets/ui/font.png', 'assets/ui/font.xml');
    this.load.bitmapFont('px-edged', 'assets/ui/font-edged.png', 'assets/ui/font-edged.xml');
  }

  create() {
    createLpcAnims(this, 'lpc-khatira');
    createLpcAnims(this, 'lpc-oliver');
    createLpcAnims(this, KNIGHT);
    createLpcAnims(this, KNIGHT_ARMED);
    createKnightAnims(this);
    createAnimalAnims(this);

    this.scene.launch('LarderScene');         // the music and the sounds, fetched from here on
    this.time.delayedCall(150, () => {
      if (this.knightTrial()) return;
      this.scene.start('LoginScene');
    });
  }

  // In development only: ?play=hjalmar starts Hjalmar's road (KnightScene),
  // without an account. &from=torch-15 walks him down the forest road instead,
  // from that torch (nothing is saved). Not in the published game: there he's
  // unlocked by walking the forest road to its end.
  knightTrial() {
    if (!import.meta.env.DEV) return false;
    const asked = new URLSearchParams(window.location.search);
    if (asked.get('play') !== 'hjalmar') return false;
    auth.guest = true;
    this.registry.set('playAs', KNIGHT);
    this.registry.set('kindness', 0);
    this.registry.set('inventory', { bread: 1, water: 1, rope: 1 });
    const from = asked.get('from');
    if (!from) { this.scene.start('KnightScene'); return true; }
    this.registry.set('checkpoint', encodeProgress({ place: from, carrots: 0, field: 0, meadow: 0, flags: 0 }));
    this.scene.start('ForestScene');
    return true;
  }
}
