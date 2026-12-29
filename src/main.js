import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene.js';
import { MenuScene } from './scenes/MenuScene.js';
import { CasualModeScene } from './scenes/CasualModeScene.js';
import { CasualTeamSelectScene } from './scenes/CasualTeamSelectScene.js';
import { CountrySelectScene } from './scenes/CountrySelectScene.js';
import { BracketScene } from './scenes/BracketScene.js';
import { TournamentScene } from './scenes/TournamentScene.js';
import { ArenaScene } from './scenes/ArenaScene.js';
import { initDisplayScale } from './utils/DisplayScale.js';

const config = {
  type: Phaser.AUTO,
  width: 800,
  height: 600,
  parent: 'app',
  backgroundColor: '#0b1120',
  antialias: true,
  roundPixels: true,
  render: {
    antialias: true,
    antialiasGL: true,
    roundPixels: true,
    // Mipmaps para texturas potência de dois (marbles, ícones) ficarem nítidas ao reduzir
    mipmapFilter: 'LINEAR_MIPMAP_LINEAR'
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    autoRound: true
  },
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { y: 0 },
      debug: false
    }
  },
  scene: [BootScene, MenuScene, CasualModeScene, CasualTeamSelectScene, CountrySelectScene, BracketScene, TournamentScene, ArenaScene]
};

const game = new Phaser.Game(config);
initDisplayScale(game);
