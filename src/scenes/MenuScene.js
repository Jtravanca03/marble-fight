import Phaser from 'phaser';
import { COUNTRY_BY_ID } from '../config/countries.js';
import { StorageManager } from '../utils/StorageManager.js';
import { UI_THEME, UiHelper } from '../utils/UiHelper.js';

// Layout do menu inicial (coordenadas lógicas 800x600).
// Painéis 3:4 (228x304): 3 cartões = 684px + intervalos, sem scrollbars em 800x600.
const CARD_W = 228;
const CARD_H = 304;
const CARD_Y = 340;
const GOLD_CARD_SCALE = 1.04; // destaque permanente do cartão WORLD CUP
const MEDALLION_Y = -70;
const MEDALLION_SIZE = 92;
const PLAY_GLOW_SCALE = 1.07;

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('MenuScene');
  }

  create(data = {}) {
    UiHelper.initNavigation(this);
    this.save = StorageManager.load();
    this.createMenuBackground();

    // Barra superior: cápsula escura 9-slice + ícones ilustrados + fonte bitmap
    UiHelper.createIconPill(this, 24, 30, 'trophy', `World Cups: ${this.save.worldCupsWon}`, {
      width: 162,
      originX: 0,
      iconSize: 22,
      labelFontSize: 12
    });
    const coinPill = UiHelper.createCoinPill(this, 728, 30, `${this.save.coins}`, {
      width: 116,
      originX: 1
    });
    if (data?.coinGain > 0) {
      UiHelper.popCoin(coinPill.coinIcon, { delay: 150, repeat: 1, lift: 2 });
      UiHelper.floatCoinGain(this, 590, 30, data.coinGain, 21);
    }
    UiHelper.createSoundToggle(this, 756, 30);

    this.createMenuLogo();

    this.createCasualCard(154, CARD_Y);

    this.createWorldCupCard(400, CARD_Y);

    this.createBattleRoyaleCard(646, CARD_Y);

    this.add.text(400, 570, 'Select World Cup to choose your country and enter the tournament', UiHelper.textStyle({
      fontSize: '13px',
      color: UI_THEME.text.secondary,
      stroke: '#0b1120',
      strokeThickness: 4
    })).setOrigin(0.5);
  }

  createMenuBackground() {
    // Arena circular em modo cover + véu escuro para manter a legibilidade dos cartões e textos
    UiHelper.createArenaBackground(this, { veilAlpha: 0.42 });
  }

  createMenuLogo() {
    // Emblema entre a barra superior (termina em y=47) e os cartões (topo em y~182)
    const baseY = 116;
    const logo = this.add.image(400, baseY, 'menu_logo').setDepth(2);
    const targetScale = 228 / logo.width;

    // Entrada subtil (fade + escala) seguida de flutuação suave em idle
    logo.setAlpha(0);
    logo.setScale(targetScale * 0.86);
    logo.y = baseY - 8;
    this.tweens.add({
      targets: logo,
      alpha: 1,
      scale: targetScale,
      y: baseY,
      duration: 420,
      delay: 40,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.tweens.add({
          targets: logo,
          y: baseY - 3.5,
          duration: 1900,
          ease: 'Sine.easeInOut',
          yoyo: true,
          repeat: -1
        });
      }
    });
  }

  // Cria o botão PLAY ilustrado (asset btn_play) com brilho aditivo para o estado hover
  createPlayCta(width) {
    const ctaContainer = this.add.container(0, 0);
    const ctaImage = this.add.image(0, 0, 'btn_play');
    const ctaScale = width / ctaImage.width;
    ctaImage.setScale(ctaScale);
    const ctaGlow = this.add.image(0, 0, 'btn_play')
      .setScale(ctaScale * PLAY_GLOW_SCALE)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0);
    ctaContainer.add([ctaGlow, ctaImage]);
    return { ctaContainer, ctaGlow };
  }

  // Microinteração tátil do botão PLAY: hover amplia + brilha; pressed comprime + desce
  syncPlayCta(ctaContainer, ctaGlow, baseY, state) {
    if (state === 'pressed') {
      ctaContainer.setScale(0.95);
      ctaContainer.y = baseY + 2;
      ctaGlow.setAlpha(0.35);
    } else if (state === 'hover') {
      ctaContainer.setScale(1.06);
      ctaContainer.y = baseY;
      ctaGlow.setAlpha(0.65);
    } else {
      ctaContainer.setScale(1);
      ctaContainer.y = baseY;
      ctaGlow.setAlpha(0);
    }
  }

  createWorldCupCard(x, y) {
    const selectedCountry = COUNTRY_BY_ID[this.save.selectedCountryId] || Object.values(COUNTRY_BY_ID)[0];
    const container = this.add.container(x, y);
    const visualContainer = this.add.container(0, 0);

    let isHovered = false;
    let isPressed = false;

    // Painel dourado (destaque): sombra recortada + halo quente + painel 3:4
    const shadow = this.add.image(0, 8, 'ui_panel_gold')
      .setDisplaySize(CARD_W, CARD_H)
      .setTint(0x000000)
      .setAlpha(0.4);
    const halo = this.add.image(0, 0, 'ui_panel_gold')
      .setDisplaySize(CARD_W + 10, CARD_H + 10)
      .setTint(0xffb21e)
      .setAlpha(0.3)
      .setBlendMode(Phaser.BlendModes.ADD);
    const panel = this.add.image(0, 0, 'ui_panel_gold').setDisplaySize(CARD_W, CARD_H);

    // Medalhão metálico com o berlinde do país selecionado (Argentina por defeito), centrado
    const medallion = UiHelper.createMedallion(this, 0, MEDALLION_Y, { size: MEDALLION_SIZE });
    const marblePreview = this.add.sprite(0, 0, `marble_${selectedCountry.id}`).setDisplaySize(52, 52);
    medallion.add(marblePreview);

    const countryTag = this.add.text(0, -14, selectedCountry.name, UiHelper.textStyle({
      fontSize: '11px',
      fontStyle: 'bold',
      color: UI_THEME.text.gold
    })).setOrigin(0.5);

    const title = this.add.text(0, 6, 'WORLD CUP', UiHelper.textStyle({
      fontSize: '23px',
      fontStyle: 'bold',
      color: UI_THEME.text.primary
    })).setOrigin(0.5);

    const description = this.add.text(0, 36, '32-country tournament\n5 rounds to the cup', UiHelper.textStyle({
      fontSize: '13px',
      color: UI_THEME.text.secondary,
      align: 'center'
    })).setOrigin(0.5);

    // Botão principal PLAY (asset btn_play), dentro da área escura interior do painel
    const CTA_Y = 86;
    const { ctaContainer, ctaGlow } = this.createPlayCta(140);
    ctaContainer.y = CTA_Y;

    // Área de clique fixa (acompanha a escala de destaque do cartão)
    const hitSize = GOLD_CARD_SCALE;
    const hitArea = this.add.rectangle(0, 0, CARD_W * hitSize, CARD_H * hitSize, 0x000000, 0)
      .setInteractive({ useHandCursor: true });

    visualContainer.add([shadow, halo, panel, medallion, countryTag, title, description, ctaContainer]);
    container.add([visualContainer, hitArea]);

    const syncVisual = () => {
      // Destaque permanente (1.04) + microinteração: hover 1.04*1.03, pressed 1.04*0.96
      const cardScale = isPressed
        ? GOLD_CARD_SCALE * 0.96
        : isHovered
          ? GOLD_CARD_SCALE * 1.03
          : GOLD_CARD_SCALE;
      visualContainer.setScale(cardScale);
      visualContainer.y = isPressed ? 2 : 0;
      this.syncPlayCta(ctaContainer, ctaGlow, CTA_Y, isPressed ? 'pressed' : isHovered ? 'hover' : 'idle');
    };

    const resetState = () => {
      isHovered = false;
      isPressed = false;
      syncVisual();
    };

    syncVisual();

    hitArea.on('pointerover', () => {
      isHovered = true;
      syncVisual();
    });

    hitArea.on('pointerout', () => {
      resetState();
    });

    hitArea.on('pointerdown', () => {
      if (this._isTransitioning) return;
      isPressed = true;
      syncVisual();
    });

    hitArea.on('pointerup', (pointer) => {
      if (this._isTransitioning || !isPressed) {
        resetState();
        return;
      }
      isPressed = false;
      if (pointer && pointer.wasTouch) isHovered = false;
      syncVisual();
      UiHelper.navigateTo(this, 'CountrySelectScene');
    });

    hitArea.on('pointerupoutside', () => {
      resetState();
    });

    const onGameOut = () => resetState();
    this.input.on('gameout', onGameOut);
    container.once('destroy', () => {
      this.input.off('gameout', onGameOut);
    });
  }

  createCasualCard(x, y) {
    const container = this.add.container(x, y);
    const visualContainer = this.add.container(0, 0);
    let isHovered = false;
    let isPressed = false;

    // Painel azul (modo ativo): sombra recortada + painel 3:4
    const shadow = this.add.image(0, 8, 'ui_panel_blue')
      .setDisplaySize(CARD_W, CARD_H)
      .setTint(0x000000)
      .setAlpha(0.38);
    const panel = this.add.image(0, 0, 'ui_panel_blue').setDisplaySize(CARD_W, CARD_H);

    // Medalhão metálico + espadas cruzadas centradas (~59% do diâmetro)
    const medallion = UiHelper.createMedallion(this, 0, MEDALLION_Y, { size: MEDALLION_SIZE });
    const swords = this.add.image(0, 0, 'ui_icon_swords').setDisplaySize(54, 54);
    medallion.add(swords);

    const title = this.add.text(0, 0, '1v1', UiHelper.textStyle({
      fontSize: '23px',
      fontStyle: 'bold',
      color: UI_THEME.text.primary
    })).setOrigin(0.5);

    const description = this.add.text(0, 34, 'Quick duel\n1 or 2 players', UiHelper.textStyle({
      fontSize: '13px',
      color: UI_THEME.text.secondary,
      align: 'center'
    })).setOrigin(0.5);

    // Botão PLAY ilustrado (asset btn_play) com hover/press
    const CTA_Y = 84;
    const { ctaContainer, ctaGlow } = this.createPlayCta(118);
    ctaContainer.y = CTA_Y;

    const hitArea = this.add.rectangle(0, 0, CARD_W, CARD_H, 0x000000, 0)
      .setInteractive({ useHandCursor: true });

    visualContainer.add([shadow, panel, medallion, title, description, ctaContainer]);
    container.add([visualContainer, hitArea]);

    const sync = () => {
      visualContainer.setScale(isPressed ? 0.95 : isHovered ? 1.04 : 1);
      visualContainer.y = isPressed ? 2 : 0;
      this.syncPlayCta(ctaContainer, ctaGlow, CTA_Y, isPressed ? 'pressed' : isHovered ? 'hover' : 'idle');
    };

    hitArea.on('pointerover', () => { isHovered = true; sync(); });
    hitArea.on('pointerout', () => { isHovered = false; isPressed = false; sync(); });
    hitArea.on('pointerdown', () => {
      if (this._isTransitioning) return;
      isPressed = true;
      sync();
    });
    hitArea.on('pointerup', (pointer) => {
      if (!isPressed || this._isTransitioning) {
        isHovered = false;
        isPressed = false;
        sync();
        return;
      }
      isPressed = false;
      if (pointer && pointer.wasTouch) isHovered = false;
      sync();
      UiHelper.navigateTo(this, 'CasualModeScene');
    });
    hitArea.on('pointerupoutside', () => { isHovered = false; isPressed = false; sync(); });

    const onGameOut = () => {
      isHovered = false;
      isPressed = false;
      sync();
    };
    this.input.on('gameout', onGameOut);
    container.once('destroy', () => {
      this.input.off('gameout', onGameOut);
    });
  }

  createBattleRoyaleCard(x, y) {
    const container = this.add.container(x, y);
    const visualContainer = this.add.container(0, 0);
    let isHovered = false;
    let isPressed = false;

    // Painel cinzento-ardósia: sombra recortada + painel 3:4
    const shadow = this.add.image(0, 8, 'ui_panel_slate')
      .setDisplaySize(CARD_W, CARD_H)
      .setTint(0x000000)
      .setAlpha(0.35);
    const panel = this.add.image(0, 0, 'ui_panel_slate').setDisplaySize(CARD_W, CARD_H);

    // Medalhão metálico (aro normal) + coroa a cores
    const medallion = UiHelper.createMedallion(this, 0, MEDALLION_Y, { size: MEDALLION_SIZE });
    const crown = this.add.image(0, 0, 'ui_icon_crown').setDisplaySize(56, 56);
    medallion.add(crown);

    const title = this.add.text(0, 2, 'BATTLE ROYALE', UiHelper.textStyle({
      fontSize: '17px',
      fontStyle: 'bold',
      color: UI_THEME.text.primary
    })).setOrigin(0.5);

    const description = this.add.text(0, 32, 'Chaotic arena\nfree-for-all', UiHelper.textStyle({
      fontSize: '13px',
      color: UI_THEME.text.secondary,
      align: 'center'
    })).setOrigin(0.5);

    // Botão PLAY ilustrado (asset btn_play) com hover/press
    const CTA_Y = 84;
    const { ctaContainer, ctaGlow } = this.createPlayCta(118);
    ctaContainer.y = CTA_Y;

    const hitArea = this.add.rectangle(0, 0, CARD_W, CARD_H, 0x000000, 0)
      .setInteractive({ useHandCursor: true });

    visualContainer.add([shadow, panel, medallion, title, description, ctaContainer]);
    container.add([visualContainer, hitArea]);

    const sync = () => {
      visualContainer.setScale(isPressed ? 0.95 : isHovered ? 1.04 : 1);
      visualContainer.y = isPressed ? 2 : 0;
      this.syncPlayCta(ctaContainer, ctaGlow, CTA_Y, isPressed ? 'pressed' : isHovered ? 'hover' : 'idle');
    };

    hitArea.on('pointerover', () => { isHovered = true; sync(); });
    hitArea.on('pointerout', () => { isHovered = false; isPressed = false; sync(); });
    hitArea.on('pointerdown', () => {
      if (this._isTransitioning) return;
      isPressed = true;
      sync();
    });
    hitArea.on('pointerup', (pointer) => {
      if (!isPressed || this._isTransitioning) {
        isHovered = false;
        isPressed = false;
        sync();
        return;
      }
      isPressed = false;
      if (pointer && pointer.wasTouch) isHovered = false;
      sync();
      UiHelper.navigateTo(this, 'CasualModeScene');
    });
    hitArea.on('pointerupoutside', () => { isHovered = false; isPressed = false; sync(); });

    const onGameOut = () => {
      isHovered = false;
      isPressed = false;
      sync();
    };
    this.input.on('gameout', onGameOut);
    container.once('destroy', () => {
      this.input.off('gameout', onGameOut);
    });
  }
}
