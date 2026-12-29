import Phaser from 'phaser';
import { COUNTRIES, COUNTRIES_ALPHABETICAL, COUNTRY_BY_ID } from '../config/countries.js';
import { StorageManager } from '../utils/StorageManager.js';
import { UI_THEME, UiHelper } from '../utils/UiHelper.js';

// Quadro central único (800x600) para a escolha do jogador no Mundial
const FRAME_CENTER_X = 400;
const FRAME_CENTER_Y = 252;
const FRAME_WIDTH = 420;
const FRAME_HEIGHT = 312;
// Conteúdo interno do quadro (coordenadas locais, centradas no quadro)
const LABEL_Y = -104;
const LABEL_WIDTH = 160;
const LABEL_HEIGHT = 28;
const SHOWCASE_Y = -14;
const SHOWCASE_RADIUS = 64;
const MARBLE_SCALE = 0.48;
const NAME_Y = 76;
const COUNTER_Y = 107;
const ARROW_OFFSET_X = 160;
const ARROW_WIDTH = 46;
const ARROW_HEIGHT = 68;

const FRAME_STYLE = {
  color: UI_THEME.colors.gold,
  hover: UI_THEME.colors.amberHover,
  pressed: UI_THEME.colors.amberPressed,
  border: 0xfde68a,
  text: UI_THEME.text.gold
};

export class CountrySelectScene extends Phaser.Scene {
  constructor() {
    super('CountrySelectScene');
  }

  create() {
    UiHelper.initNavigation(this);
    this.save = StorageManager.load();

    const tournament = this.save.tournament;
    const hasOngoingTournament = Boolean(
      tournament &&
      Number.isInteger(tournament.round) &&
      tournament.round >= 0 &&
      Array.isArray(tournament.opponents) &&
      tournament.round < tournament.opponents.length &&
      COUNTRY_BY_ID[tournament.opponents[tournament.round]]
    );

    // Sem torneio em curso: começa no primeiro país por ordem alfabética.
    // Com torneio em curso: mostra o país guardado nesse torneio.
    let initialId = COUNTRIES_ALPHABETICAL[0].id;
    if (hasOngoingTournament && COUNTRY_BY_ID[tournament.playerId]) {
      initialId = tournament.playerId;
    }
    this.currentIndex = Math.max(0, COUNTRIES_ALPHABETICAL.findIndex((country) => country.id === initialId));

    UiHelper.createArenaBackground(this, { veilAlpha: 0.6 });

    const headerBg = this.add.graphics();
    headerBg.fillStyle(UI_THEME.colors.bgInset, 0.95);
    headerBg.fillRect(0, 0, 800, 66);
    headerBg.lineStyle(1.5, UI_THEME.colors.borderSubtle, 0.9);
    headerBg.lineBetween(0, 66, 800, 66);

    const goBack = () => UiHelper.navigateTo(this, 'MenuScene');
    UiHelper.createBackButton(this, goBack);
    UiHelper.bindBackKey(this, goBack);

    this.add.text(400, 34, 'CHOOSE COUNTRY', UiHelper.textStyle({
      fontSize: '24px',
      fontStyle: 'bold',
      color: UI_THEME.text.primary,
      stroke: '#1e3a8a',
      strokeThickness: 4
    })).setOrigin(0.5);

    UiHelper.createIconPill(this, 602, 34, 'trophy', `${this.save.worldCupsWon}`, {
      width: 76,
      originX: 1,
      iconSize: 20
    });
    UiHelper.createCoinPill(this, 728, 34, `${this.save.coins}`, {
      width: 116,
      originX: 1
    });
    UiHelper.createSoundToggle(this, 756, 34);

    this.createCountryFrame();
    this.createArrowButton(FRAME_CENTER_X - ARROW_OFFSET_X, FRAME_CENTER_Y + SHOWCASE_Y, '<', -1);
    this.createArrowButton(FRAME_CENTER_X + ARROW_OFFSET_X, FRAME_CENTER_Y + SHOWCASE_Y, '>', 1);

    this.add.text(400, 438, 'Use the < and > arrows to choose a country.', UiHelper.textStyle({
      fontSize: '13px',
      color: UI_THEME.text.muted
    })).setOrigin(0.5);

    if (hasOngoingTournament) {
      const roundLabel = tournament.roundNames?.[tournament.round] || 'TOURNAMENT';
      UiHelper.createButton(this, 255, 538, 'NEW WORLD CUP', UI_THEME.colors.primary, () => this.startNewTournament(), {
        width: 244,
        fontSize: '17px'
      });
      UiHelper.createButton(this, 545, 538, `CONTINUE (${roundLabel})`, UI_THEME.colors.secondary, () => {
        if (this._isTransitioning) return;
        if (COUNTRY_BY_ID[tournament.playerId]) {
          this.save.selectedCountryId = tournament.playerId;
          StorageManager.save(this.save);
        }
        UiHelper.navigateTo(this, 'BracketScene');
      }, {
        width: 268,
        fontSize: '16px'
      });
    } else {
      UiHelper.createImageButton(this, 400, 536, 'btn_start', () => this.startNewTournament(), {
        width: 214,
        depth: 10
      });
    }

    this.updateCountry();
  }

  getCurrentCountry() {
    const total = COUNTRIES_ALPHABETICAL.length;
    this.currentIndex = ((this.currentIndex % total) + total) % total;
    return COUNTRIES_ALPHABETICAL[this.currentIndex];
  }

  createCountryFrame() {
    const container = this.add.container(FRAME_CENTER_X, FRAME_CENTER_Y).setDepth(5);
    const halfW = FRAME_WIDTH / 2;
    const halfH = FRAME_HEIGHT / 2;
    const bg = this.add.graphics();

    // Painel com sombra, moldura dourada e círculo de destaque do marble
    bg.fillStyle(0x020617, 0.45);
    bg.fillRoundedRect(-halfW, -halfH + 5, FRAME_WIDTH, FRAME_HEIGHT, 16);
    bg.fillStyle(UI_THEME.colors.bgPanel, 1);
    bg.fillRoundedRect(-halfW, -halfH, FRAME_WIDTH, FRAME_HEIGHT, 16);
    bg.lineStyle(2, FRAME_STYLE.color, 0.65);
    bg.strokeRoundedRect(-halfW, -halfH, FRAME_WIDTH, FRAME_HEIGHT, 16);

    bg.fillStyle(UI_THEME.colors.bgInset, 0.95);
    bg.fillCircle(0, SHOWCASE_Y, SHOWCASE_RADIUS);
    bg.lineStyle(1.5, UI_THEME.colors.borderSubtle, 1);
    bg.strokeCircle(0, SHOWCASE_Y, SHOWCASE_RADIUS);

    // Etiqueta do quadro
    bg.fillStyle(FRAME_STYLE.color, 0.16);
    bg.fillRoundedRect(-LABEL_WIDTH / 2, LABEL_Y - LABEL_HEIGHT / 2, LABEL_WIDTH, LABEL_HEIGHT, 14);
    bg.lineStyle(1.5, FRAME_STYLE.color, 0.9);
    bg.strokeRoundedRect(-LABEL_WIDTH / 2, LABEL_Y - LABEL_HEIGHT / 2, LABEL_WIDTH, LABEL_HEIGHT, 14);

    const labelText = this.add.text(0, LABEL_Y, 'PLAYER', UiHelper.textStyle({
      fontSize: '13px',
      fontStyle: 'bold',
      color: FRAME_STYLE.text
    })).setOrigin(0.5);

    const preview = this.add.sprite(0, SHOWCASE_Y, `marble_${COUNTRIES_ALPHABETICAL[0].id}`).setScale(MARBLE_SCALE);

    const nameText = this.add.text(0, NAME_Y, '', UiHelper.textStyle({
      fontSize: '23px',
      fontStyle: 'bold',
      color: UI_THEME.text.primary
    })).setOrigin(0.5);

    const counterText = this.add.text(0, COUNTER_Y, '', UiHelper.textStyle({
      fontSize: '12px',
      color: UI_THEME.text.muted
    })).setOrigin(0.5);

    container.add([bg, preview, labelText, nameText, counterText]);
    this.preview = preview;
    this.nameText = nameText;
    this.counterText = counterText;
  }

  createArrowButton(x, y, symbol, delta) {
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
        ? FRAME_STYLE.pressed
        : isHovered
          ? 0x24365a
          : UI_THEME.colors.bgPanelElevated;
      const border = isPressed ? 0xffffff : isHovered ? FRAME_STYLE.border : UI_THEME.colors.borderMuted;

      gfx.fillStyle(fill, 1);
      gfx.fillRoundedRect(-halfW, -halfH, ARROW_WIDTH, ARROW_HEIGHT, 12);
      gfx.lineStyle(2, border, isHovered || isPressed ? 0.95 : 0.9);
      gfx.strokeRoundedRect(-halfW, -halfH, ARROW_WIDTH, ARROW_HEIGHT, 12);

      arrowText.setColor(isPressed ? '#ffffff' : isHovered ? FRAME_STYLE.text : UI_THEME.text.primary);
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
      if (this._isTransitioning) return;
      isPressed = true;
      syncVisual();
    });

    // Cicla apenas no pointerup: um clique = um passo, sem disparos duplicados
    hitArea.on('pointerup', (pointer) => {
      if (this._isTransitioning || !isPressed) {
        resetState();
        return;
      }
      isPressed = false;
      if (pointer && pointer.wasTouch) isHovered = false;
      syncVisual();
      this.cycleCountry(delta);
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

  cycleCountry(delta) {
    if (this._isTransitioning) return;
    const total = COUNTRIES_ALPHABETICAL.length;
    // Ciclo circular: último -> primeiro e primeiro -> último
    this.currentIndex = ((this.currentIndex + delta) % total + total) % total;
    this.updateCountry(true);
    this.persistSelection();
  }

  updateCountry(animate = false) {
    const total = COUNTRIES_ALPHABETICAL.length;
    const country = this.getCurrentCountry();

    this.preview.setTexture(`marble_${country.id}`);
    this.nameText.setText(country.name);
    this.counterText.setText(`${this.currentIndex + 1} / ${total}`);

    if (animate) {
      this.tweens.killTweensOf(this.preview);
      this.preview.setScale(MARBLE_SCALE * 0.86);
      this.tweens.add({
        targets: this.preview,
        scale: MARBLE_SCALE,
        duration: 150,
        ease: 'Back.easeOut'
      });
    } else {
      this.preview.setScale(MARBLE_SCALE);
    }
  }

  persistSelection() {
    const country = this.getCurrentCountry();
    if (this.save.selectedCountryId !== country.id) {
      this.save.selectedCountryId = country.id;
      StorageManager.save(this.save);
    }
  }

  startNewTournament() {
    if (this._isTransitioning) return;
    const country = this.getCurrentCountry();
    this.save.selectedCountryId = country.id;
    this.save.tournament = StorageManager.createTournament(country.id, COUNTRIES);
    StorageManager.save(this.save);
    UiHelper.navigateTo(this, 'BracketScene');
  }
}
