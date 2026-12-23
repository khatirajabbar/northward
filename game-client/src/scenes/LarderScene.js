import Phaser from 'phaser';
import { loadSounds } from '../audio/sound.js';

// Never seen. It runs behind the others for the whole visit, and fetches what
// the game can open without: the music and the sounds (audio/sound.js). A scene
// of its own, because a scene that's stopped stops its downloads with it.
export default class LarderScene extends Phaser.Scene {
  constructor() {
    super('LarderScene');
  }

  create() {
    this.load.maxParallelDownloads = 4;        // leave room for the voices
    loadSounds(this);
    this.load.start();
  }
}
