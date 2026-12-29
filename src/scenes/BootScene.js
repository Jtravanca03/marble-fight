import Phaser from 'phaser';
import { COUNTRIES } from '../config/countries.js';
import { TextureGenerator } from '../utils/TextureGenerator.js';
import { SoundManager } from '../utils/SoundManager.js';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload() {
    // 32 marbles países já recortados (esfera centrada, fundo transparente, sem sombra)
    COUNTRIES.forEach((country) => {
      this.load.image(`marble_${country.id}`, `assets/marbles/${country.id}.png?v=2`);
    });
    this.load.image('weapon_ak47', 'assets/weapon_ak47.png');
    this.load.image('bullet_ak47', 'assets/bullet_ak47.png');
    // Sniper: rifle (cano para a direita) e projétil (ponta para a direita)
    this.load.image('weapon_sniper', 'assets/weapon_sniper.webp?v=1');
    this.load.image('bullet_sniper', 'assets/bullet_sniper.webp?v=1');
    // RPG: lançador (boca para a direita) e rocket (ponta para a direita)
    this.load.image('weapon_rpg', 'assets/weapon_rpg.webp?v=1');
    this.load.image('rocket_rpg', 'assets/rocket_rpg.webp?v=1');
    // Coração vermelho sem "+": usado no HUD de corações e no pickup de cura
    this.load.image('heart', 'assets/heart.png?v=2');
    this.load.image('shield_blue', 'assets/shield_blue.png');
    this.load.image('grenade', 'assets/grenade.png');
    this.load.image('explosion', 'assets/explosion.png');
    // Fundo único de todas as cenas: arena circular com multidão, holofotes, estandartes e chão em estrela
    this.load.image('arena_bg', 'assets/bg/arena_bg.webp?v=1');
    // Emblema do menu inicial e botões ilustrados (START, BACK, PLAY, PAUSE)
    this.load.image('menu_logo', 'assets/menu/marble_fight_logo.webp?v=2');
    this.load.image('btn_start', 'assets/ui/btn_start.webp?v=1');
    this.load.image('btn_back', 'assets/ui/btn_back.webp?v=1');
    this.load.image('btn_play', 'assets/ui/btn_play.webp?v=1');
    this.load.image('btn_pause', 'assets/ui/btn_pause.webp?v=1');
    // Assets de UI: moeda dourada com estrela (HUD, loja e recompensas), troféu (World Cup)
    // e botões ilustrados UPGRADE / NEXT MATCH
    this.load.image('coin', 'assets/ui/coin.png?v=1');
    this.load.image('trophy', 'assets/ui/trophy.png?v=2');
    // Menu inicial cel-shaded: cápsula escura 9-slice, botões de som ON/OFF,
    // painéis de modo (azul/dourado/cinzento), ícones (espadas/coroa) e medalhão metálico
    this.load.image('ui_pill_dark', 'assets/ui/pill_dark.png?v=1');
    this.load.image('ui_sound_on', 'assets/ui/sound_on.png?v=1');
    this.load.image('ui_sound_off', 'assets/ui/sound_off.png?v=1');
    this.load.image('ui_panel_blue', 'assets/ui/panel_mode_blue.png?v=1');
    this.load.image('ui_panel_gold', 'assets/ui/panel_mode_gold.png?v=1');
    this.load.image('ui_panel_slate', 'assets/ui/panel_mode_slate.png?v=1');
    this.load.image('ui_icon_swords', 'assets/ui/icon_swords.png?v=1');
    this.load.image('ui_icon_crown', 'assets/ui/icon_crown.png?v=1');
    this.load.image('ui_icon_crown_locked', 'assets/ui/icon_crown_locked.png?v=1');
    this.load.image('ui_medallion', 'assets/ui/medallion_ring.png?v=1');
    this.load.image('ui_medallion_locked', 'assets/ui/medallion_ring_locked.png?v=1');
    this.load.image('btn_upgrade', 'assets/ui/btn_upgrade.png?v=1');
    this.load.image('btn_next_match', 'assets/ui/btn_next_match.png?v=1');
    // Botões ilustrados: FIGHT (verde) e 100 FREE COINS / DOUBLE COINS (laranja-dourado com ícone de anúncio)
    this.load.image('btn_fight', 'assets/ui/btn_fight.png?v=1');
    this.load.image('btn_free_coins', 'assets/ui/btn_free_coins.png?v=2');
    this.load.image('btn_double_coins', 'assets/ui/btn_double_coins.png?v=2');
    // Fonte bitmap 3D: atlas de 44 glifos + metadados proporcionais (caixa, linha de base, espaçamento)
    this.load.image('font_atlas', 'assets/ui/font_atlas.png?v=1');
    this.load.json('font_atlas_data', 'assets/ui/font_atlas.json?v=1');
  }

  create() {
    if (window.PokiSDK) {
      window.PokiSDK.init().then(() => {
        window.PokiSDK.gameLoadingFinished();
      }).catch(() => {});
    }
    this.registry.set('soundManager', new SoundManager());
    TextureGenerator.generateAll(this);
    this.scene.start('MenuScene');
  }
}
