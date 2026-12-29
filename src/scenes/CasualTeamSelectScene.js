import Phaser from 'phaser';
import { COUNTRIES_ALPHABETICAL } from '../config/countries.js';
import { UI_THEME, UiHelper } from '../utils/UiHelper.js';

// Dois quadros lado a lado (800x600): Jogador 1 à esquerda, adversário (IA/Jogador 2) à direita
const FRAME_WIDTH = 334;
const FRAME_HEIGHT = 312;
const FRAME_Y = 252;
const FRAME_CENTERS = [207, 593];
// Conteúdo interno do quadro (coordenadas locais, centradas no quadro)
const LABEL_Y = -104;
const LABEL_WIDTH = 140;
const LABEL_HEIGHT = 28;
const SHOWCASE_Y = -14;
const SHOWCASE_RADIUS = 64;
const MARBLE_SCALE = 0.48;
const NAME_Y = 76;
const COUNTER_Y = 107;
const ARROW_OFFSET_X = 122;
const ARROW_WIDTH = 46;
const ARROW_HEIGHT = 68;

const SLOT_STYLES = {
  playerOne: {
    color: UI_THEME.colors.primary,
    hover: UI_THEME.colors.primaryHover,
    pressed: UI_THEME.colors.primaryPressed,
    border: 0xa7f3d0,
    text: UI_THEME.text.emerald
  },
  playerTwo: {
    color: UI_THEME.colors.danger,
    hover: 0xf87171,
    pressed: 0xb91c1c,
    border: 0xfecaca,
    text: UI_THEME.text.danger
  }
};

export class CasualTeamSelectScene extends Phaser.Scene {
  constructor() {
    super('CasualTeamSelectScene');
  }

  init(data) {
    this.mode = data?.mode === 'two' ? 'two' : 'single';
  }

  create() {
    UiHelper.initNavigation(this);
    this.matchStarting = false;

    // Cada quadro começa no primeiro país da lista ordenada (índice 0, sempre válido)
    this.slotState = {
      playerOne: { index: 0 },
      playerTwo: { index: 0 }
    };
    this.refreshSelectedIds();

    UiHelper.createArenaBackground(this, { veilAlpha: 0.6 });
    const goBack = () => UiHelper.navigateTo(this, 'CasualModeScene');
    UiHelper.createBackButton(this, goBack);
    UiHelper.bindBackKey(this, goBack);

    this.add.text(400, 30, 'CHOOSE YOUR TEAMS', UiHelper.textStyle({
      fontSize: '21px',
      fontStyle: 'bold',
      color: UI_THEME.text.primary
    })).setOrigin(0.5);
    this.add.text(400, 56, this.mode === 'two'
      ? '2 PLAYERS · PLAYER 1 VS PLAYER 2'
      : '1 PLAYER · PLAYER 1 VS AI', UiHelper.textStyle({
      fontSize: '12px',
      fontStyle: 'bold',
      color: UI_THEME.text.secondary
    })).setOrigin(0.5);

    this.createSlotFrame('playerOne', FRAME_CENTERS[0], 'PLAYER 1', SLOT_STYLES.playerOne);
    this.createSlotFrame('playerTwo', FRAME_CENTERS[1], this.mode === 'two' ? 'PLAYER 2' : 'AI', SLOT_STYLES.playerTwo);
    this.createVsBadge(400, FRAME_Y + SHOWCASE_Y);

    this.add.text(400, 438, 'Use the < and > arrows to choose a country.', UiHelper.textStyle({
      fontSize: '13px',
      color: UI_THEME.text.muted
    })).setOrigin(0.5);

    UiHelper.createImageButton(this, 400, 534, 'btn_start', () => this.startMatch(), {
      width: 196,
      depth: 10
    });

    this.updateSlot('playerOne');
    this.updateSlot('playerTwo');
  }

  getCountry(slot) {
    const total = COUNTRIES_ALPHABETICAL.length;
    const state = this.slotState[slot];
    state.index = ((state.index % total) + total) % total;
    return COUNTRIES_ALPHABETICAL[state.index];
  }

  refreshSelectedIds() {
    this.playerOneId = this.getCountry('playerOne').id;
    this.playerTwoId = this.getCountry('playerTwo').id;
  }

  createSlotFrame(slot, centerX, label, style) {
    const container = this.add.container(centerX, FRAME_Y).setDepth(5);
    const halfW = FRAME_WIDTH / 2;
    const halfH = FRAME_HEIGHT / 2;
    const bg = this.add.graphics();

    // Painel com sombra, moldura colorida e círculo de destaque do marble
    bg.fillStyle(0x020617, 0.45);
    bg.fillRoundedRect(-halfW, -halfH + 5, FRAME_WIDTH, FRAME_HEIGHT, 16);
    bg.fillStyle(UI_THEME.colors.bgPanel, 1);
    bg.fillRoundedRect(-halfW, -halfH, FRAME_WIDTH, FRAME_HEIGHT, 16);
    bg.lineStyle(2, style.color, 0.65);
    bg.strokeRoundedRect(-halfW, -halfH, FRAME_WIDTH, FRAME_HEIGHT, 16);

    bg.fillStyle(UI_THEME.colors.bgInset, 0.95);
    bg.fillCircle(0, SHOWCASE_Y, SHOWCASE_RADIUS);
    bg.lineStyle(1.5, UI_THEME.colors.borderSubtle, 1);
    bg.strokeCircle(0, SHOWCASE_Y, SHOWCASE_RADIUS);

    // Etiqueta do slot (JOGADOR 1 / IA / JOGADOR 2)
    bg.fillStyle(style.color, 0.16);
    bg.fillRoundedRect(-LABEL_WIDTH / 2, LABEL_Y - LABEL_HEIGHT / 2, LABEL_WIDTH, LABEL_HEIGHT, 14);
    bg.lineStyle(1.5, style.color, 0.9);
    bg.strokeRoundedRect(-LABEL_WIDTH / 2, LABEL_Y - LABEL_HEIGHT / 2, LABEL_WIDTH, LABEL_HEIGHT, 14);

    const labelText = this.add.text(0, LABEL_Y, label, UiHelper.textStyle({
      fontSize: '13px',
      fontStyle: 'bold',
      color: style.text
    })).setOrigin(0.5);

    const preview = this.add.sprite(0, SHOWCASE_Y, `marble_${COUNTRIES_ALPHABETICAL[0].id}`).setScale(MARBLE_SCALE);

    const nameText = this.add.text(0, NAME_Y, '', UiHelper.textStyle({
      fontSize: '22px',
      fontStyle: 'bold',
      color: UI_THEME.text.primary
    })).setOrigin(0.5);

    const counterText = this.add.text(0, COUNTER_Y, '', UiHelper.textStyle({
      fontSize: '12px',
      color: UI_THEME.text.muted
    })).setOrigin(0.5);

    container.add([bg, preview, labelText, nameText, counterText]);
    Object.assign(this.slotState[slot], { preview, nameText, counterText });

    this.createArrowButton(centerX - ARROW_OFFSET_X, FRAME_Y + SHOWCASE_Y, '<', -1, slot, style);
    this.createArrowButton(centerX + ARROW_OFFSET_X, FRAME_Y + SHOWCASE_Y, '>', 1, slot, style);
  }

  createVsBadge(x, y) {
    const badge = this.add.container(x, y).setDepth(8);
    const gfx = this.add.graphics();
    gfx.fillStyle(0x020617, 0.5);
    gfx.fillCircle(0, 2, 21);
    gfx.fillStyle(UI_THEME.colors.bgInset, 1);
    gfx.fillCircle(0, 0, 20);
    gfx.lineStyle(1.5, UI_THEME.colors.borderMuted, 1);
    gfx.strokeCircle(0, 0, 20);
    const text = this.add.text(0, 0, 'VS', UiHelper.textStyle({
      fontSize: '13px',
      fontStyle: 'bold',
      color: UI_THEME.text.secondary
    })).setOrigin(0.5);
    badge.add([gfx, text]);
  }

  createArrowButton(x, y, symbol, delta, slot, style) {
    const container = this.add.container(x, y).setDepth(12);
    // Container visual separado: escalar no hover/press não move a área de clique
    const visual = this.add.container(0, 0);
    const gfx = this.add.graphics();
    const arrowText = this.add.text(0, -1, symbol, UiHelper.textStyle({
      fontSize: '30px',
      fontStyle: 'bold',
      color: UI_THEME.text.primary
    })).setOrigin(0.5);
    visual.add([gfx, arrowText]);

    const hitArea = this.add.rectangle(0, 0, ARROW_WIDTH, ARROW_HEIGHT, 0x000000, 0);
    container.add([visual, hitArea]);

    let isHovered = false;
    let isPressed = false;

    const redraw = () => {
      const halfW = ARROW_WIDTH / 2;
      const halfH = ARROW_HEIGHT / 2;
      gfx.clear();

      if (!isPressed) {
        gfx.fillStyle(0x020617, 0.45);
        gfx.fillRoundedRect(-halfW, -halfH + 4, ARROW_WIDTH, ARROW_HEIGHT, 12);
      }

      const fill = isPressed
        ? style.pressed
        : isHovered
          ? 0x24365a
          : UI_THEME.colors.bgPanelElevated;
      const border = isPressed ? 0xffffff : isHovered ? style.border : UI_THEME.colors.borderMuted;

      gfx.fillStyle(fill, 1);
      gfx.fillRoundedRect(-halfW, -halfH, ARROW_WIDTH, ARROW_HEIGHT, 12);
      gfx.lineStyle(2, border, isHovered || isPressed ? 0.95 : 0.9);
      gfx.strokeRoundedRect(-halfW, -halfH, ARROW_WIDTH, ARROW_HEIGHT, 12);

      arrowText.setColor(isPressed ? '#ffffff' : isHovered ? style.text : UI_THEME.text.primary);
    };

    const syncVisual = () => {
      if (isPressed) {
        visual.setScale(0.94);
        visual.y = 2;
      } else if (isHovered) {
        visual.setScale(1.06);
        visual.y = 0;
      } else {
        visual.setScale(1);
        visual.y = 0;
      }
      redraw();
    };

    const resetState = () => {
      isHovered = false;
      isPressed = false;
      syncVisual();
    };

    hitArea.setInteractive({ useHandCursor: true });

    hitArea.on('pointerover', () => {
      isHovered = true;
      syncVisual();
    });

    hitArea.on('pointerout', () => {
      resetState();
    });

    hitArea.on('pointerdown', () => {
      if (this._isTransitioning || this.matchStarting) return;
      isPressed = true;
      syncVisual();
    });

    // Cicla apenas no pointerup: um clique = um passo, sem disparos duplicados
    hitArea.on('pointerup', (pointer) => {
      if (this._isTransitioning || this.matchStarting || !isPressed) {
        resetState();
        return;
      }
      isPressed = false;
      if (pointer && pointer.wasTouch) isHovered = false;
      syncVisual();
      this.cycleSlot(slot, delta);
    });

    hitArea.on('pointerupoutside', () => resetState());

    const onGameOut = () => resetState();
    this.input.on('gameout', onGameOut);
    container.once('destroy', () => {
      this.input.off('gameout', onGameOut);
    });

    syncVisual();
    return container;
  }

  cycleSlot(slot, delta) {
    if (this.matchStarting || this._isTransitioning) return;
    const total = COUNTRIES_ALPHABETICAL.length;
    const state = this.slotState[slot];
    // Ciclo circular: último -> primeiro e primeiro -> último
    state.index = ((state.index + delta) % total + total) % total;
    this.updateSlot(slot, true);
  }

  updateSlot(slot, animate = false) {
    const state = this.slotState[slot];
    const total = COUNTRIES_ALPHABETICAL.length;
    const country = this.getCountry(slot);

    state.preview.setTexture(`marble_${country.id}`);
    state.nameText.setText(country.name);
    state.counterText.setText(`${state.index + 1} / ${total}`);
    this.refreshSelectedIds();

    if (animate) {
      this.tweens.killTweensOf(state.preview);
      state.preview.setScale(MARBLE_SCALE * 0.86);
      this.tweens.add({
        targets: state.preview,
        scale: MARBLE_SCALE,
        duration: 150,
        ease: 'Back.easeOut'
      });
    }
  }

  startMatch() {
    if (this.matchStarting || this._isTransitioning) return;
    this.matchStarting = true;
    this.refreshSelectedIds();
    const config = {
      mode: '1v1',
      isCasual: true,
      playerCount: this.mode === 'two' ? 2 : 1,
      playerOneId: this.playerOneId,
      playerTwoId: this.playerTwoId
    };
    UiHelper.navigateTo(this, 'ArenaScene', config);
  }
}
