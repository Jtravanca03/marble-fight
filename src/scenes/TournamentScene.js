import Phaser from 'phaser';
import { COUNTRY_BY_ID } from '../config/countries.js';
import { getMaxHearts } from '../config/hearts.js';
import { StorageManager } from '../utils/StorageManager.js';
import { UI_THEME, UiHelper } from '../utils/UiHelper.js';
import { drawBitmapText } from '../utils/BitmapFont.js';

export class TournamentScene extends Phaser.Scene {
  constructor() {
    super('TournamentScene');
  }

  create(data = {}) {
    UiHelper.initNavigation(this);
    this.isAdPending = false;
    this.save = StorageManager.load();
    const tournament = this.save.tournament;
    const playerId = tournament?.playerId || this.save.selectedCountryId;
    const enemyId = tournament?.opponents?.[tournament?.round];
    if (!tournament || !COUNTRY_BY_ID[playerId] || !COUNTRY_BY_ID[enemyId]) {
      this.save.tournament = null;
      StorageManager.save(this.save);
      // scene.start (e não navigateTo): durante create() a cena ainda não está RUNNING
      this.scene.start('CountrySelectScene');
      return;
    }

    UiHelper.createArenaBackground(this, { veilAlpha: 0.6 });

    const headerBg = this.add.graphics();
    headerBg.fillStyle(UI_THEME.colors.bgInset, 0.95);
    headerBg.fillRect(0, 0, 800, 66);
    headerBg.lineStyle(1.5, UI_THEME.colors.borderSubtle, 0.9);
    headerBg.lineBetween(0, 66, 800, 66);

    const goBack = () => {
      if (this.isAdPending) return;
      UiHelper.navigateTo(this, 'BracketScene');
    };
    UiHelper.createBackButton(this, goBack);
    UiHelper.bindBackKey(this, goBack);

    // Cabeçalho com a fonte bitmap 3D (largura proporcional usada para centrar o troféu)
    const headerTitle = drawBitmapText(this, 400, 34, 'WORLD CUP', {
      fontSize: 24,
      originX: 0.5,
      originY: 0.5,
      color: UI_THEME.text.primary
    });
    this.add.image(400 - headerTitle.width / 2 - 18, 34, 'trophy').setDisplaySize(30, 30);

    const coinPill = UiHelper.createCoinPill(this, 728, 34, `${this.save.coins}`, {
      width: 116,
      originX: 1
    });
    if (data?.coinGain > 0) {
      UiHelper.popCoin(coinPill.coinIcon, { delay: 150, repeat: 1, lift: 2 });
      UiHelper.floatCoinGain(this, 590, 34, data.coinGain, 21);
    }
    UiHelper.createSoundToggle(this, 756, 34);

    this.drawRoundStepper();
    this.drawMatchupCard();

    const upgrades = [
      ['maxHp', '❤️ Max Hearts'],
      ['speed', '⚡ Speed'],
      ['damage', '⚔️ Damage'],
      ['weaponTime', '⏱️ Weapon Time']
    ];
    upgrades.forEach(([key, label], index) => this.createUpgradeCard(index, key, label));

    // Botão ilustrado 100 FREE COINS (asset btn_free_coins); desativado enquanto o anúncio está pendente
    const freeCoinsButton = UiHelper.createImageButton(this, 220, 536, 'btn_free_coins', () => this.rewardCoins(freeCoinsButton), {
      height: 64,
      depth: 1,
      disabledTint: 0x9ca3af,
      disabledAlpha: 0.5
    });
    this.freeCoinsButton = freeCoinsButton;

    // Botão ilustrado FIGHT (asset btn_fight), mesma altura do botão NEXT MATCH; debounce contra duplo clique
    let lastFightAt = -Infinity;
    const fightButton = UiHelper.createImageButton(this, 580, 536, 'btn_fight', () => {
      // Não sai da loja enquanto o anúncio de moedas estiver pendente (evita perder as +100 moedas)
      if (this.isAdPending) return;
      const now = this.time.now;
      if (now - lastFightAt < 350) return;
      lastFightAt = now;
      UiHelper.navigateTo(this, 'ArenaScene', { isCasual: false });
    }, {
      height: 64,
      depth: 1,
      disabledTint: 0x9ca3af,
      disabledAlpha: 0.5
    });
    this.fightButton = fightButton;
  }

  drawRoundStepper() {
    const rounds = this.save.tournament.roundNames;
    const currentRound = this.save.tournament.round;
    const startX = 112;
    const stepX = 144;
    const y = 94;

    rounds.forEach((round, index) => {
      const x = startX + index * stepX;
      const isDone = index < currentRound;
      const isActive = index === currentRound;

      const fill = isActive ? 0x451a03 : isDone ? 0x064e3b : UI_THEME.colors.bgPanel;
      const stroke = isActive
        ? UI_THEME.colors.gold
        : isDone
          ? UI_THEME.colors.primary
          : UI_THEME.colors.borderSubtle;
      const textColor = isActive
        ? UI_THEME.text.gold
        : isDone
          ? UI_THEME.text.emerald
          : UI_THEME.text.dim;

      const pill = this.add.graphics();
      pill.fillStyle(fill, 1);
      pill.fillRoundedRect(x - 56, y - 14, 112, 28, 8);
      pill.lineStyle(isActive ? 2 : 1.5, stroke, 1);
      pill.strokeRoundedRect(x - 56, y - 14, 112, 28, 8);

      // Etiquetas das rondas com a fonte bitmap 3D (✓ sem glifo cai no fallback sans-serif)
      const labelText = isDone ? `✓ ${round}` : round;
      drawBitmapText(this, x, y, labelText, {
        fontSize: 10,
        originX: 0.5,
        originY: 0.5,
        color: textColor
      });

      if (index < rounds.length - 1) {
        this.add.text(x + stepX / 2, y, '→', UiHelper.textStyle({
          fontSize: '15px',
          fontStyle: 'bold',
          color: isDone ? UI_THEME.text.emerald : UI_THEME.text.dim
        })).setOrigin(0.5);
      }
    });
  }

  drawMatchupCard() {
    const playerId = this.save.tournament.playerId || this.save.selectedCountryId;
    const player = COUNTRY_BY_ID[playerId];
    const enemy = COUNTRY_BY_ID[this.save.tournament.opponents[this.save.tournament.round]];
    const roundName = this.save.tournament.roundNames[this.save.tournament.round];

    UiHelper.drawRoundedPanel(this, 400, 206, 748, 154, {
      fill: UI_THEME.colors.bgPanel,
      stroke: UI_THEME.colors.borderSubtle,
      strokeWidth: 1.5,
      radius: 16
    });

    // Player side
    this.add.circle(190, 198, 52, UI_THEME.colors.primary, 0.1)
      .setStrokeStyle(2, UI_THEME.colors.primary, 0.55);
    this.add.sprite(190, 198, `marble_${player.id}`).setScale(0.36);
    this.add.text(190, 144, 'YOU', UiHelper.textStyle({
      fontSize: '11px',
      fontStyle: 'bold',
      color: UI_THEME.text.emerald
    })).setOrigin(0.5);
    this.add.text(190, 260, player.name, UiHelper.textStyle({
      fontSize: '18px',
      fontStyle: 'bold',
      color: UI_THEME.text.primary
    })).setOrigin(0.5);

    // Center VS badge
    const vsGlow = this.add.circle(400, 198, 36, UI_THEME.colors.gold, 0.12)
      .setStrokeStyle(1.5, UI_THEME.colors.gold, 0.4);
    vsGlow.setDepth(1);
    this.add.text(400, 198, 'VS', UiHelper.textStyle({
      fontSize: '40px',
      fontStyle: 'bold',
      color: UI_THEME.text.gold,
      stroke: '#7c2d12',
      strokeThickness: 4
    })).setOrigin(0.5).setDepth(2);
    this.add.text(400, 254, `ROUND ${this.save.tournament.round + 1}/5 · ${roundName}`, UiHelper.textStyle({
      fontSize: '12px',
      fontStyle: 'bold',
      color: UI_THEME.text.muted
    })).setOrigin(0.5);

    // Enemy side
    this.add.circle(610, 198, 52, UI_THEME.colors.danger, 0.1)
      .setStrokeStyle(2, UI_THEME.colors.danger, 0.55);
    this.add.sprite(610, 198, `marble_${enemy.id}`).setScale(0.36);
    this.add.text(610, 144, 'OPPONENT', UiHelper.textStyle({
      fontSize: '11px',
      fontStyle: 'bold',
      color: UI_THEME.text.danger
    })).setOrigin(0.5);
    this.add.text(610, 260, enemy.name, UiHelper.textStyle({
      fontSize: '18px',
      fontStyle: 'bold',
      color: UI_THEME.text.primary
    })).setOrigin(0.5);
  }

  createUpgradeCard(index, key, label) {
    const centerX = 115 + index * 190;
    const centerY = 390;
    const width = 176;
    const height = 160;
    const level = this.save.upgrades[key];
    const isMax = level >= 10;
    const cost = StorageManager.getUpgradeCost(level);
    const canAfford = this.save.coins >= cost;
    // Botão ilustrado UPGRADE desativado quando não há moedas suficientes ou o nível é máximo
    const isDisabled = isMax || !canAfford;

    UiHelper.drawRoundedPanel(this, centerX, centerY, width, height, {
      fill: UI_THEME.colors.bgPanel,
      stroke: isMax ? UI_THEME.colors.primary : canAfford ? UI_THEME.colors.borderMuted : UI_THEME.colors.borderSubtle,
      strokeWidth: 1.5,
      radius: 14
    });

    this.add.text(centerX, centerY - 60, label, UiHelper.textStyle({
      fontSize: '15px',
      fontStyle: 'bold',
      color: UI_THEME.text.primary
    })).setOrigin(0.5);

    this.add.text(centerX, centerY - 40, `Level ${level}/10`, UiHelper.textStyle({
      fontSize: '13px',
      fontStyle: 'bold',
      color: isMax ? UI_THEME.text.emerald : UI_THEME.text.muted
    })).setOrigin(0.5);

    // Vida Máx: total de corações (5 no nível 1, +1 coração por nível)
    if (key === 'maxHp') {
      const hearts = getMaxHearts(level);
      this.add.text(centerX, centerY - 6, isMax ? `${hearts} hearts (max)` : `${hearts} → ${hearts + 1} hearts`, UiHelper.textStyle({
        fontSize: '10px',
        fontStyle: 'bold',
        color: isMax ? UI_THEME.text.emerald : UI_THEME.text.gold
      })).setOrigin(0.5);
    }

    // Progress bar for upgrade level (1..10)
    const barW = 140;
    const barGfx = this.add.graphics();
    barGfx.fillStyle(UI_THEME.colors.bgInset, 1);
    barGfx.fillRoundedRect(centerX - barW / 2, centerY - 24, barW, 8, 4);
    barGfx.fillStyle(isMax ? UI_THEME.colors.primary : UI_THEME.colors.gold, 1);
    barGfx.fillRoundedRect(centerX - barW / 2, centerY - 24, Math.max(8, (barW * level) / 10), 8, 4);

    // Preço: ícone da moeda (asset 'coin') + custo, ou etiqueta de nível máximo
    const priceY = centerY + 12;
    if (isMax) {
      this.add.text(centerX, priceY, 'MAX LEVEL', UiHelper.textStyle({
        fontSize: '12px',
        fontStyle: 'bold',
        color: UI_THEME.text.emerald
      })).setOrigin(0.5);
    } else {
      const priceIconSize = 18;
      const priceGap = 4;
      const priceText = this.add.text(centerX, priceY, `${cost}`, UiHelper.textStyle({
        fontSize: '15px',
        fontStyle: 'bold',
        color: canAfford ? UI_THEME.text.gold : UI_THEME.text.muted,
        padding: { x: 0, y: 0 }
      })).setOrigin(0, 0.5);
      const priceStartX = centerX - (priceIconSize + priceGap + priceText.width) / 2;
      this.add.image(priceStartX + priceIconSize / 2, priceY, 'coin').setDisplaySize(priceIconSize, priceIconSize);
      priceText.setPosition(priceStartX + priceIconSize + priceGap, priceY);
    }

    // Botão ilustrado UPGRADE (asset btn_upgrade); mantém o mesmo clique de compra
    const buyButton = UiHelper.createImageButton(this, centerX, centerY + 46, 'btn_upgrade', () => {
      if (this._isTransitioning || this.isAdPending) return;
      if (StorageManager.buyUpgrade(this.save, key)) {
        this._isTransitioning = true;
        this.scene.restart();
      }
    }, {
      height: 48,
      depth: 1,
      disabled: isDisabled,
      disabledTint: 0x9ca3af,
      disabledAlpha: 0.5
    });
    buyButton.setData('upgradeKey', key);
  }

  rewardCoins(button) {
    if (this._isTransitioning || this.isAdPending) return;
    this.isAdPending = true;
    // Estado visual desativado (dessaturado + opacidade reduzida) enquanto a moeda é reclamada
    if (button) button.setButtonDisabled(true);
    if (this.fightButton) this.fightButton.setButtonDisabled(true);
    const sound = this.registry.get('soundManager');
    const wasMuted = sound.muted;
    sound.setMuted(true);
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      sound.setMuted(wasMuted);
      const latestSave = StorageManager.load();
      StorageManager.addCoins(latestSave, 100);
      this.save = latestSave;
      this.isAdPending = false;
      if (!this.scene.isActive() || this._isTransitioning) return;
      this._isTransitioning = true;
      this.scene.restart({ coinGain: 100 });
    };
    if (window.PokiSDK && window.PokiSDK.rewardedBreak) {
      try {
        Promise.resolve(window.PokiSDK.rewardedBreak()).then(finish).catch(finish);
      } catch (error) {
        finish();
      }
    } else {
      finish();
    }
  }
}
