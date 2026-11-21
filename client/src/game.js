import Phaser from 'phaser';
import { FlatScene } from './flat.js';

// The canvas fills the whole window (phones included); the scene picks a zoom.
export function createGame({ map, myId }) {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    backgroundColor: '#120a18',
    pixelArt: true,
    roundPixels: true,
    scale: { mode: Phaser.Scale.RESIZE, parent: 'game' },
    scene: [FlatScene],
  });
  game.registry.set('map', map);
  game.registry.set('myId', myId);
  return game;
}
