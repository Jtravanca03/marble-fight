import Phaser from 'phaser';
import { COUNTRIES, COUNTRY_BY_ID } from '../config/countries.js';
import { BracketManager } from '../utils/BracketManager.js';
import { StorageManager } from '../utils/StorageManager.js';
import { UI_THEME, UiHelper } from '../utils/UiHelper.js';
import { drawBitmapText } from '../utils/BitmapFont.js';
import { getMaxHearts, roundToHalf, formatHearts } from '../config/hearts.js';

const PLAYER_BASE_MAX_SPEED = 260;
const PLAYER_MAX_SPEED_PER_UPGRADE = 5;
// HP em corações (estilo Minecraft): base 5 corações para ambos os lados no 1v1 casual;
// cada nível de Vida Máx dá +1 coração (nível 1 = 5; nível 10 = 14). Dano e cura usam meios corações.
// Dano corpo a corpo do jogador: 1 coração no nível 1; +0.5 por nível de Dano (máx. 5.5)
const PLAYER_BASE_DAMAGE_HEARTS = 1;
const PLAYER_DAMAGE_PER_UPGRADE_HEARTS = 0.5;
// Escudo: janela base de 4s (+0.4s por nível de Duração Arma)
const SHIELD_BASE_DURATION_MS = 4000;
const WEAPON_DURATION_PER_UPGRADE_MS = 400;
// +HP (coração): cura 30% dos corações máximos, arredondada a meio coração (mín. 0.5)
const HEART_HEAL_PERCENT = 0.3;
const MARBLE_BOUNCE = 0.15;
const KNOCKBACK_FORCE = 105;
const KNOCKBACK_DURATION_MS = 90;
const JOYSTICK_DEADZONE = 4;
const JOYSTICK_DRAG_LIMIT = 14;
const JOYSTICK_MAX_RADIUS = 55;
const AK47_BURST_COUNT = 5;
const AK47_FIRE_INTERVAL_MS = 110;
// Velocidade da bala = 1.8 x 1.30 x 1.30 = 3.042x a velocidade máxima do marble disparador
const AK47_BULLET_SPEED_MULTIPLIER = 1.8 * 1.3 * 1.3;
// Dano de cada bala = 0.5 coração; rajada completa (5 balas) = 2.5 corações
const AK47_BULLET_DAMAGE_HEARTS = 0.5;
// Sniper: 3 tiros de precisão com cadência lenta (650ms entre tiros), bala muito rápida
// (3.2 x 1.15 = 3.68x a velocidade máxima do disparador) e 1.5 corações por tiro
const SNIPER_SHOT_COUNT = 3;
const SNIPER_FIRE_INTERVAL_MS = 650;
const SNIPER_BULLET_SPEED_MULTIPLIER = 3.2 * 1.15;
const SNIPER_BULLET_DAMAGE_HEARTS = 1.5;
const SNIPER_BULLET_HIT_RADIUS = 9;
const SNIPER_WEAPON_WIDTH = 82;
const SNIPER_BULLET_WIDTH = 44;
const SNIPER_MUZZLE_DIST = 46;
// Granada: 2 corações num raio de 130px, com knockback controlado e detonação a 1.1s
// Velocidade de lançamento = 1.2 x 1.40 x 2.00 = 3.36x a velocidade máxima do lançador
const GRENADE_SPEED_MULTIPLIER = 1.2 * 1.4 * 2;
const GRENADE_DAMAGE_HEARTS = 2;
const GRENADE_BLAST_RADIUS = 130;
const GRENADE_KNOCKBACK_FORCE = 210;
const GRENADE_KNOCKBACK_DURATION_MS = 140;
const GRENADE_FUSE_MS = 1100;
// RPG: 1 único tiro por pickup; o rocket viaja a 1.7 x 7 = 11.9x a velocidade máxima do
// disparador e explode num raio de 110px (5 corações + knockback 190)
const RPG_SHOT_COUNT = 1;
const RPG_ROCKET_SPEED_MULTIPLIER = 1.7 * 7;
const RPG_DAMAGE_HEARTS = 5;
const RPG_BLAST_RADIUS = 110;
const RPG_KNOCKBACK_FORCE = 190;
const RPG_ROCKET_HIT_RADIUS = 9;
const RPG_WEAPON_WIDTH = 88;
const RPG_ROCKET_WIDTH = 46;
const RPG_MUZZLE_DIST = 48;
// Escudo reflete 50% do dano bloqueado, arredondado a meio coração (mín. 0.5)
const SHIELD_REFLECT_RATIO = 0.5;
const MIN_DAMAGE_HEARTS = 0.5;
const reflectHearts = (damage) => Math.max(MIN_DAMAGE_HEARTS, roundToHalf(damage * SHIELD_REFLECT_RATIO));

// Posição t (0..1) do ponto mais próximo no segmento (x1,y1)->(x2,y2) ao círculo (cx,cy,r).
// Devolve -1 se o segmento não atravessar o círculo. Usado para projéteis rápidos (sem tunneling).
const segmentHitsCircle = (x1, y1, x2, y2, cx, cy, r) => {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  const t = lenSq > 0
    ? Math.max(0, Math.min(1, ((cx - x1) * dx + (cy - y1) * dy) / lenSq))
    : 0;
  const px = x1 + dx * t;
  const py = y1 + dy * t;
  return Math.hypot(cx - px, cy - py) <= r ? t : -1;
};

// Adversário: 5 corações na 1.ª ronda (igual ao P1 base) e +2 corações por ronda;
// dano por choque: 0.5 → 0.5 → 1 → 1 → 1.5 corações
const ENEMY_STATS = [
  { maxHp: 5, maxSpeed: 205, baseDamage: 0.5 },
  { maxHp: 7, maxSpeed: 218, baseDamage: 0.5 },
  { maxHp: 9, maxSpeed: 230, baseDamage: 1 },
  { maxHp: 11, maxSpeed: 242, baseDamage: 1 },
  { maxHp: 13, maxSpeed: 255, baseDamage: 1.5 }
];

export class ArenaScene extends Phaser.Scene {
  constructor() {
    super('ArenaScene');
  }

  init(matchConfig) {
    this.matchConfig = matchConfig?.isCasual ? matchConfig : null;
  }

  create() {
    UiHelper.initNavigation(this);
    // Estado seguro até a partida ser validada: se o torneio for inválido, o update
    // não corre e o redireccionamento agendado por scene.start segue no próximo frame.
    this.gameEnded = true;
    this.player = null;
    this.enemy = null;
    this.isAdPending = false;
    this.save = StorageManager.load();
    this.isCasual = Boolean(this.matchConfig);
    this.isTwoPlayerCasual = this.isCasual && this.matchConfig.playerCount === 2;
    this.tournament = this.isCasual
      ? {
          round: 0,
          roundNames: ['1V1'],
          playerId: this.matchConfig.playerOneId,
          opponents: [this.matchConfig.playerTwoId]
        }
      : this.save.tournament;
    if (!this.tournament) {
      this.scene.start('MenuScene');
      return;
    }
    const playerId = this.tournament.playerId || this.save.selectedCountryId;
    const roundIndex = this.tournament.round;
    const enemyId = this.tournament.opponents?.[roundIndex];
    if (!COUNTRY_BY_ID[playerId] || !COUNTRY_BY_ID[enemyId] || !ENEMY_STATS[roundIndex]) {
      this.scene.start('MenuScene');
      return;
    }
    this.playerCountry = COUNTRY_BY_ID[playerId];
    this.enemyCountry = COUNTRY_BY_ID[enemyId];
    this.roundIndex = roundIndex;
    this.soundManager = this.registry.get('soundManager');
    this.gameEnded = false;
    this.isPaused = false;
    this.pauseStartedAt = 0;
    this.pauseOverlay = null;
    this.pauseButton = null;
    this.remainingTime = 45;
    this.touchVector = null;
    this.playerKnockback = { x: 0, y: 0 };
    this.playerKnockbackTimer = 0;
    this.enemyKnockback = { x: 0, y: 0 };
    this.playerStats = this.buildPlayerStats();
    this.enemyStats = ENEMY_STATS[this.roundIndex];

    this.createArena();
    this.createHud();
    this.createMarbles();
    this.createControls();
    this.createPickups();
    this.bullets = this.physics.add.group();
    this.grenades = this.physics.add.group();
    this.rockets = this.physics.add.group();

    // Emissor único reutilizado em impactos/explosões (evita criar um emissor por efeito)
    this.particleFx = this.add.particles(0, 0, 'particle', {
      speed: { min: 80, max: 220 },
      lifespan: 500,
      tint: 0xffffff,
      scale: { start: 1 / 3, end: 0 },
      emitting: false
    }).setDepth(1);

    this.physics.add.collider(this.player, this.enemy, () => this.handleMarbleCollision());
    this.physics.add.overlap(this.player, this.pickups, (_marble, pickup) => this.collectPickup(this.player, pickup));
    this.physics.add.overlap(this.enemy, this.pickups, (_marble, pickup) => this.collectPickup(this.enemy, pickup));
    this.physics.add.overlap(this.player, this.bullets, (_marble, bullet) => this.handleBulletHit(bullet, this.player));
    this.physics.add.overlap(this.enemy, this.bullets, (_marble, bullet) => this.handleBulletHit(bullet, this.enemy));
    this.physics.add.overlap(this.player, this.grenades, (_marble, grenade) => this.handleGrenadeHit(grenade, this.player));
    this.physics.add.overlap(this.enemy, this.grenades, (_marble, grenade) => this.handleGrenadeHit(grenade, this.enemy));
    this.physics.add.overlap(this.player, this.rockets, (_marble, rocket) => this.handleRocketHit(rocket, this.player));
    this.physics.add.overlap(this.enemy, this.rockets, (_marble, rocket) => this.handleRocketHit(rocket, this.enemy));

    this.time.addEvent({
      delay: 120,
      callback: () => {
        if (!this.isTwoPlayerCasual) this.updateAi();
      },
      loop: true
    });
    this.time.addEvent({ delay: 3000, callback: () => this.spawnPickup(), loop: true });
    this.time.addEvent({
      delay: 1000,
      callback: () => {
        if (this.gameEnded) return;
        this.remainingTime -= 1;
        this.timerText.setText(String(this.remainingTime));
        if (this.remainingTime <= 10) {
          this.timerText.setColor('#ef4444');
        }
        if (this.remainingTime <= 0) this.finishByTimer();
      },
      loop: true
    });

    this.events.once('shutdown', () => {
      if (this.onGameBlur) this.game.events.off('blur', this.onGameBlur);
      this.onGameBlur = null;
      // Limpa o estado de pausa para o áudio e o relógio da cena não ficarem suspensos
      this.isPaused = false;
      this.pauseOverlay = null;
      this.time.paused = false;
      if (this.soundManager && this.soundManager.setPaused) this.soundManager.setPaused(false);
      // Limpa teclas e toque para não ficarem presos ao sair ou reiniciar a partida
      this.input.keyboard.resetKeys();
      this.touchVector = null;
      this.clearAk47(this.player);
      this.clearAk47(this.enemy);
      this.clearSniper(this.player);
      this.clearSniper(this.enemy);
      this.clearRpg(this.player);
      this.clearRpg(this.enemy);
      this.clearBullets();
      this.clearGrenades();
      this.clearRockets();
    });

    // Callout de início de partida com a fonte bitmap 3D (apenas visual, não bloqueia a jogabilidade)
    this.showCallout('FIGHT!', { fontSize: 54, y: 330, delay: 120, hold: 260 });
    this.startPokiGameplay();
  }

  createArena() {
    // Fundo: arena circular (cover) com véu escuro para os marbles e pickups se destacarem
    UiHelper.createArenaBackground(this, { veilAlpha: 0.32 });

    // Campo de jogo (50,90 .. 750,570): painel translúcido e moldura néon arredondada, sem grelha
    const arenaFrame = this.add.graphics().setDepth(-10);
    arenaFrame.fillStyle(0x0b1120, 0.26);
    arenaFrame.fillRoundedRect(50, 90, 700, 480, 18);
    arenaFrame.lineStyle(8, 0x3b82f6, 0.22);
    arenaFrame.strokeRoundedRect(45, 85, 710, 490, 21);
    arenaFrame.lineStyle(3, 0x60a5fa, 0.95);
    arenaFrame.strokeRoundedRect(50, 90, 700, 480, 18);

    this.physics.world.setBounds(50, 90, 700, 480);
    this.physics.world.on('worldbounds', (body) => {
      if (body.gameObject === this.enemy) {
        this.soundManager.playBounce();
      } else if (body.gameObject && body.gameObject.getData('isBullet')) {
        this.destroyBullet(body.gameObject);
      } else if (body.gameObject && body.gameObject.getData('isRocket')) {
        this.detonateRocket(body.gameObject);
      }
    });
  }

  createHud() {
    const hudBg = this.add.graphics().setDepth(5);
    hudBg.fillStyle(UI_THEME.colors.bgInset, 0.96);
    hudBg.fillRect(0, 0, 800, 80);
    hudBg.lineStyle(1.5, UI_THEME.colors.borderSubtle, 0.9);
    hudBg.lineBetween(0, 80, 800, 80);

    // Player HUD (left)
    this.add.circle(52, 40, 24, UI_THEME.colors.bgPanelElevated).setStrokeStyle(2, UI_THEME.colors.primary, 0.85).setDepth(6);
    this.add.sprite(52, 40, `marble_${this.playerCountry.id}`).setScale(0.165).setDepth(6);
    drawBitmapText(this, 86, 16, this.playerCountry.name, {
      fontSize: 13,
      originX: 0,
      originY: 0,
      depth: 6,
      color: UI_THEME.text.primary
    });
    // Vida em corações (cheio / meio / vazio), alinhada à esquerda
    this.playerHearts = UiHelper.createHeartRow(this, {
      maxHearts: this.playerStats.maxHp,
      x: 86,
      y: 49,
      width: 228,
      align: 'left',
      depth: 6
    });

    // Center Timer & Round Pill
    UiHelper.drawRoundedPanel(this, 400, 40, 124, 62, {
      fill: UI_THEME.colors.bgPanel,
      stroke: UI_THEME.colors.borderSubtle,
      strokeWidth: 1.5,
      radius: 12,
      shadow: false,
      depth: 6
    });
    // Relógio e nome da ronda com a fonte bitmap 3D
    this.timerText = drawBitmapText(this, 400, 31, String(this.remainingTime), {
      fontSize: 27,
      originX: 0.5,
      originY: 0.5,
      depth: 7,
      color: UI_THEME.text.gold
    });
    drawBitmapText(this, 400, 57, this.tournament.roundNames[this.roundIndex], {
      fontSize: 10,
      originX: 0.5,
      originY: 0.5,
      depth: 7,
      color: UI_THEME.text.secondary
    });

    if (this.isCasual) {
      this.add.text(400, 68, this.isTwoPlayerCasual ? 'P1 · WASD | P2 · ARROWS' : '1 PLAYER · VS AI', UiHelper.textStyle({
        fontSize: '9px',
        fontStyle: 'bold',
        color: UI_THEME.text.dim
      })).setOrigin(0.5).setDepth(7);
    }

    // Enemy HUD (right, mirrored) — shifted left to leave room for the pause button
    this.add.circle(704, 40, 24, UI_THEME.colors.bgPanelElevated).setStrokeStyle(2, UI_THEME.colors.danger, 0.85).setDepth(6);
    this.add.sprite(704, 40, `marble_${this.enemyCountry.id}`).setScale(0.165).setDepth(6);
    drawBitmapText(this, 668, 16, this.enemyCountry.name, {
      fontSize: 13,
      originX: 1,
      originY: 0,
      depth: 6,
      color: UI_THEME.text.primary
    });
    // Vida em corações do adversário, alinhada à direita
    this.enemyHearts = UiHelper.createHeartRow(this, {
      maxHearts: this.enemyStats.maxHp,
      x: 668,
      y: 49,
      width: 200,
      align: 'right',
      depth: 6
    });

    // Pause button (HUD): toggles pause together with ESC / P
    this.pauseButton = UiHelper.createPauseButton(this, 766, 40, () => this.togglePause(), { depth: 8 });
  }

  buildPlayerStats() {
    // 1v1 (casual): estatísticas base fixas, sem upgrades do World Cup.
    // O save do jogador não é alterado; os upgrades ficam guardados para o World Cup.
    const playerLevel = this.isCasual
      ? { maxHp: 1, speed: 1, damage: 1, weaponTime: 1 }
      : this.save.upgrades;
    return {
      maxHp: getMaxHearts(playerLevel.maxHp),
      maxSpeed: PLAYER_BASE_MAX_SPEED + (playerLevel.speed - 1) * PLAYER_MAX_SPEED_PER_UPGRADE,
      baseDamage: PLAYER_BASE_DAMAGE_HEARTS + (playerLevel.damage - 1) * PLAYER_DAMAGE_PER_UPGRADE_HEARTS,
      weaponDuration: SHIELD_BASE_DURATION_MS + (playerLevel.weaponTime - 1) * WEAPON_DURATION_PER_UPGRADE_MS
    };
  }

  createMarbles() {
    this.player = this.createMarble(180, 330, this.playerCountry.id, this.playerStats, true);
    this.enemy = this.createMarble(620, 330, this.enemyCountry.id, this.enemyStats, false);

    this.player.hp = this.playerStats.maxHp;
    this.enemy.hp = this.enemyStats.maxHp;
    this.player.lastDamageAt = 0;
    this.enemy.lastDamageAt = 0;
    this.enemy.knockbackTimer = 0;
    this.player.effects = {};
    this.enemy.effects = {};
    this.updateHealth();
  }

  createMarble(x, y, countryId, stats, isPlayer) {
    const marble = this.physics.add.sprite(x, y, `marble_${countryId}`).setScale(0.25);
    const radius = 120;
    marble.setCircle(radius, 8, 8);
    marble.setCollideWorldBounds(true);
    marble.setDamping(false);
    marble.setDrag(0, 0);
    marble.setFriction(0, 0);

    if (isPlayer) {
      marble.setBounce(0);
      marble.body.setMaxVelocity(1000, 1000);
    } else {
      marble.setBounce(MARBLE_BOUNCE);
      marble.setMaxVelocity(stats.maxSpeed * 1.4);
    }

    marble.setMass(1);
    marble.stats = stats;
    marble.isPlayer = isPlayer;
    marble.setData('hasShield', false);
    return marble;
  }

  createControls() {
    // Setas: P2 no 1v1 (2P) e também P1 no 1P vs IA. WASD: P1 em todos os modos.
    this.cursors = this.input.keyboard.createCursorKeys();
    this.wasd = this.input.keyboard.addKeys('W,A,S,D');
    this.touchIndicator = this.add.graphics().setDepth(9).setVisible(false);

    // Listas fixas de teclas por eixo (evita criar arrays em cada frame).
    // No 1v1 (2P) o P1 usa exclusivamente WASD; as Setas ficam para o P2.
    this.p1AxisKeys = this.isTwoPlayerCasual
      ? { left: [this.wasd.A], right: [this.wasd.D], up: [this.wasd.W], down: [this.wasd.S] }
      : {
          left: [this.cursors.left, this.wasd.A],
          right: [this.cursors.right, this.wasd.D],
          up: [this.cursors.up, this.wasd.W],
          down: [this.cursors.down, this.wasd.S]
        };
    this.p2AxisKeys = {
      left: [this.cursors.left],
      right: [this.cursors.right],
      up: [this.cursors.up],
      down: [this.cursors.down]
    };

    // Evita teclas presas se o jogador mudar de separador/janela
    this.onGameBlur = () => {
      this.input.keyboard.resetKeys();
      this.touchVector = null;
      this.touchIndicator.setVisible(false);
      if (this.player) this.stopPlayer();
      if (this.isTwoPlayerCasual && this.enemy && this.enemy.body) {
        this.enemy.body.setVelocity(0, 0);
      }
    };
    this.game.events.on('blur', this.onGameBlur);

    this.input.on('pointerdown', (pointer) => {
      if (this.isPaused || this.gameEnded) return;
      const worldPoint = pointer.positionToCamera(this.cameras.main);
      this.touchVector = { downX: worldPoint.x, downY: worldPoint.y };
      this.touchIndicator.setVisible(true);
    });

    this.input.on('pointerup', () => {
      if (this.isPaused || this.gameEnded) return;
      this.touchVector = null;
      this.touchIndicator.clear();
      this.touchIndicator.setVisible(false);
      if (!this.hasKeyboardDirection()) this.applyPlayerVelocity(0, 0);
    });

    // Pause toggle: ESC or P (key repeat is ignored so holding the key does not flicker)
    const onPauseKey = (event) => {
      if (event && event.repeat) return;
      this.togglePause();
    };
    this.input.keyboard.on('keydown-ESC', onPauseKey);
    this.input.keyboard.on('keydown-P', onPauseKey);

  }

  hasKeyboardDirection() {
    const wasdDown =
      this.wasd.A.isDown || this.wasd.D.isDown ||
      this.wasd.W.isDown || this.wasd.S.isDown;
    if (wasdDown || this.isTwoPlayerCasual) return wasdDown;
    // No 1P vs IA, as Setas também controlam o P1; no 2P pertencem ao P2.
    return (
      this.cursors.left.isDown || this.cursors.right.isDown ||
      this.cursors.up.isDown || this.cursors.down.isDown
    );
  }

  stopPlayer() {
    if (!this.player) return;
    this.playerKnockback.x = 0;
    this.playerKnockback.y = 0;
    this.playerKnockbackTimer = 0;
    this.player.body.setVelocity(0, 0);
    this.player.setAcceleration(0, 0);
  }

  applyPlayerVelocity(desiredX, desiredY) {
    if (!this.player || !this.player.body) return;
    const hasKnockback = this.playerKnockbackTimer > 0;
    const knockbackX = hasKnockback ? this.playerKnockback.x : 0;
    const knockbackY = hasKnockback ? this.playerKnockback.y : 0;

    if (desiredX === 0 && desiredY === 0 && !hasKnockback) {
      this.player.body.setVelocity(0, 0);
      this.player.setAcceleration(0, 0);
      return;
    }

    this.player.body.setVelocity(desiredX + knockbackX, desiredY + knockbackY);
  }

  applyKnockback(marble, knockbackX, knockbackY, duration) {
    if (!marble) return;
    if (marble === this.player) {
      this.playerKnockback.x = knockbackX;
      this.playerKnockback.y = knockbackY;
      this.playerKnockbackTimer = duration;
    } else {
      this.enemyKnockback.x = knockbackX;
      this.enemyKnockback.y = knockbackY;
      marble.knockbackTimer = duration;
      // Impulso imediato: a IA é suspensa e no 2P o controlo soma este vetor
      marble.setVelocity(knockbackX, knockbackY);
    }
  }

  updateKnockback(delta) {
    if (this.playerKnockbackTimer > 0) {
      this.playerKnockbackTimer = Math.max(0, this.playerKnockbackTimer - delta);
      if (this.playerKnockbackTimer === 0) {
        this.playerKnockback.x = 0;
        this.playerKnockback.y = 0;
      }
    }

    if (this.enemy.knockbackTimer > 0) {
      this.enemy.knockbackTimer = Math.max(0, this.enemy.knockbackTimer - delta);
      if (this.enemy.knockbackTimer === 0) {
        this.enemyKnockback.x = 0;
        this.enemyKnockback.y = 0;
        if (!this.isTwoPlayerCasual && !this.gameEnded) {
          this.updateAi();
        }
      }
    }
  }

  createPickups() {
    this.pickups = this.physics.add.group();
    this.spawnPickup();
    this.spawnPickup();
  }

  spawnPickup() {
    if (this.gameEnded || this.pickups.countActive(true) >= 3) return;
    const roll = Math.random();
    let type;
    if (roll < 0.30) type = 'heart';
    else if (roll < 0.52) type = 'ak47';
    else if (roll < 0.70) type = 'sniper';
    else if (roll < 0.84) type = 'shield';
    else if (roll < 0.97) type = 'grenade';
    else type = 'rpg';

    const point = this.getPickupPosition();
    const pickup = this.pickups.create(point.x, point.y, `pickup_${type}`);
    pickup.setDisplaySize(40, 40);
    pickup.setCircle(20);
    pickup.setImmovable(true);
    pickup.setData('type', type);
    pickup.setData('expiresAt', this.time.now + 8000);
  }

  getPickupPosition() {
    let point;
    let attempts = 0;
    do {
      point = {
        x: Phaser.Math.Between(85, 715),
        y: Phaser.Math.Between(125, 535)
      };
      attempts += 1;
    } while (
      attempts < 20 &&
      (Phaser.Math.Distance.Between(point.x, point.y, this.player.x, this.player.y) < 100 ||
        Phaser.Math.Distance.Between(point.x, point.y, this.enemy.x, this.enemy.y) < 100)
    );
    return point;
  }

  collectPickup(marble, pickup) {
    if (!pickup.active) return;
    const type = pickup.getData('type');
    pickup.disableBody(true, true);
    this.soundManager.playPickup(type);

    if (type === 'heart') {
      const before = marble.hp;
      const healAmount = Math.max(MIN_DAMAGE_HEARTS, roundToHalf(marble.stats.maxHp * HEART_HEAL_PERCENT));
      marble.hp = Math.min(marble.stats.maxHp, roundToHalf(marble.hp + healAmount));
      const healed = roundToHalf(marble.hp - before);
      if (healed > 0) {
        this.createFloatingText(marble.x, marble.y - 35, `+${formatHearts(healed)}`, '#06d6a0', 22);
      } else {
        this.createFloatingText(marble.x, marble.y - 35, 'HP FULL', '#ffd166', 15);
      }
      this.emitParticles(marble.x, marble.y, 0x06d6a0, 12);
    } else if (type === 'ak47') {
      this.equipAk47(marble);
    } else if (type === 'sniper') {
      this.equipSniper(marble);
    } else if (type === 'rpg') {
      this.equipRpg(marble);
    } else if (type === 'shield') {
      this.equipShield(marble);
    } else if (type === 'grenade') {
      this.throwGrenade(marble);
    }
    this.updateHealth();
  }

  equipShield(marble) {
    if (marble.effects.shield) marble.effects.shield.destroy();
    if (marble.effects.shieldTimer) marble.effects.shieldTimer.remove(false);
    const ring = this.add.image(marble.x, marble.y, 'ring_shield').setDisplaySize(84, 84);
    marble.effects.shield = ring;
    marble.setData('hasShield', true);
    const shieldDuration = marble.stats.weaponDuration || SHIELD_BASE_DURATION_MS;
    marble.effects.shieldTimer = this.time.delayedCall(shieldDuration, () => {
      if (!marble.active || marble.effects.shield !== ring) return;
      ring.destroy();
      marble.setData('hasShield', false);
      marble.effects.shield = null;
      marble.effects.shieldTimer = null;
    });
  }

  equipAk47(marble) {
    this.clearAk47(marble);
    this.clearSniper(marble);
    this.clearRpg(marble);

    const sprite = this.add.image(marble.x, marble.y, 'weapon_ak47')
      .setScale(0.24)
      .setDepth(4);

    marble.effects.ak47 = {
      sprite,
      shotsRemaining: AK47_BURST_COUNT,
      fireTimer: null,
      hideTimer: null
    };

    this.updateAk47Transform(marble);
    this.fireAk47Shot(marble);

    if (AK47_BURST_COUNT > 1 && marble.effects.ak47) {
      marble.effects.ak47.fireTimer = this.time.addEvent({
        delay: AK47_FIRE_INTERVAL_MS,
        repeat: AK47_BURST_COUNT - 2,
        callback: () => this.fireAk47Shot(marble)
      });
    }
  }

  updateAk47Transform(marble) {
    const ak = marble && marble.effects ? marble.effects.ak47 : null;
    if (!ak || !ak.sprite || !marble.active) return;

    const target = marble === this.player ? this.enemy : this.player;
    const aimAngle = target && target.active
      ? Phaser.Math.Angle.Between(marble.x, marble.y, target.x, target.y)
      : Math.atan2(marble.body.velocity.y, marble.body.velocity.x);

    const offset = 22;
    ak.sprite.setPosition(
      marble.x + Math.cos(aimAngle) * offset,
      marble.y + Math.sin(aimAngle) * offset
    );
    ak.sprite.setRotation(aimAngle);
    ak.sprite.setFlipY(Math.cos(aimAngle) < 0);
  }

  fireAk47Shot(shooter) {
    if (this.gameEnded || !shooter || !shooter.active || !shooter.effects.ak47) return;
    const ak = shooter.effects.ak47;
    if (ak.shotsRemaining <= 0) return;

    const target = shooter === this.player ? this.enemy : this.player;
    if (!target || !target.active) {
      this.clearAk47(shooter);
      return;
    }

    const aimAngle = Phaser.Math.Angle.Between(shooter.x, shooter.y, target.x, target.y);
    const muzzleDist = 30;
    const spawnX = Phaser.Math.Clamp(shooter.x + Math.cos(aimAngle) * muzzleDist, 58, 742);
    const spawnY = Phaser.Math.Clamp(shooter.y + Math.sin(aimAngle) * muzzleDist, 98, 562);

    // Velocidade da bala = +80% sobre a velocidade máxima do marble disparador
    const bulletSpeed = shooter.stats.maxSpeed * AK47_BULLET_SPEED_MULTIPLIER;

    const bullet = this.bullets.create(spawnX, spawnY, 'bullet_ak47');
    bullet.setScale(0.22);
    bullet.setDepth(4);
    bullet.setRotation(aimAngle);
    bullet.setData('isBullet', true);
    bullet.setData('owner', shooter);
    bullet.setData('prevX', spawnX);
    bullet.setData('prevY', spawnY);
    bullet.body.setCircle(24, 40, 8);
    bullet.body.setAllowGravity(false);
    bullet.setCollideWorldBounds(true);
    bullet.body.onWorldBounds = true;
    bullet.setVelocity(Math.cos(aimAngle) * bulletSpeed, Math.sin(aimAngle) * bulletSpeed);

    this.soundManager.playGunshot();
    this.emitParticles(spawnX, spawnY, 0xfbbf24, 4);

    ak.shotsRemaining -= 1;
    if (ak.shotsRemaining <= 0) {
      ak.hideTimer = this.time.delayedCall(90, () => this.clearAk47(shooter));
    }
  }

  equipSniper(marble) {
    this.clearAk47(marble);
    this.clearSniper(marble);
    this.clearRpg(marble);

    const weaponTex = this.textures.get('weapon_sniper').getSourceImage();
    const sprite = this.add.image(marble.x, marble.y, 'weapon_sniper').setDepth(4);
    sprite.setDisplaySize(SNIPER_WEAPON_WIDTH, SNIPER_WEAPON_WIDTH * (weaponTex.height / weaponTex.width));
    // HUD indicator above the marble while the sniper is equipped
    const label = drawBitmapText(this, marble.x, marble.y - 50, 'SNIPER', {
      fontSize: 10,
      originX: 0.5,
      originY: 0.5,
      depth: 6,
      color: '#f5d0fe'
    });

    marble.effects.sniper = {
      sprite,
      label,
      shotsRemaining: SNIPER_SHOT_COUNT,
      fireTimer: null,
      hideTimer: null
    };

    this.updateSniperTransform(marble);
    this.fireSniperShot(marble);

    if (SNIPER_SHOT_COUNT > 1 && marble.effects.sniper) {
      marble.effects.sniper.fireTimer = this.time.addEvent({
        delay: SNIPER_FIRE_INTERVAL_MS,
        repeat: SNIPER_SHOT_COUNT - 2,
        callback: () => this.fireSniperShot(marble)
      });
    }
  }

  updateSniperTransform(marble) {
    const sniper = marble && marble.effects ? marble.effects.sniper : null;
    if (!sniper || !sniper.sprite || !marble.active) return;

    const target = marble === this.player ? this.enemy : this.player;
    const aimAngle = target && target.active
      ? Phaser.Math.Angle.Between(marble.x, marble.y, target.x, target.y)
      : Math.atan2(marble.body.velocity.y, marble.body.velocity.x);

    const offset = 26;
    sniper.sprite.setPosition(
      marble.x + Math.cos(aimAngle) * offset,
      marble.y + Math.sin(aimAngle) * offset
    );
    sniper.sprite.setRotation(aimAngle);
    sniper.sprite.setFlipY(Math.cos(aimAngle) < 0);
    if (sniper.label) sniper.label.setPosition(marble.x, marble.y - 50);
  }

  fireSniperShot(shooter) {
    if (this.gameEnded || !shooter || !shooter.active || !shooter.effects.sniper) return;
    const sniper = shooter.effects.sniper;
    if (sniper.shotsRemaining <= 0) return;

    const target = shooter === this.player ? this.enemy : this.player;
    if (!target || !target.active) {
      this.clearSniper(shooter);
      return;
    }

    const aimAngle = Phaser.Math.Angle.Between(shooter.x, shooter.y, target.x, target.y);
    const spawnX = Phaser.Math.Clamp(shooter.x + Math.cos(aimAngle) * SNIPER_MUZZLE_DIST, 58, 742);
    const spawnY = Phaser.Math.Clamp(shooter.y + Math.sin(aimAngle) * SNIPER_MUZZLE_DIST, 98, 562);
    const bulletSpeed = shooter.stats.maxSpeed * SNIPER_BULLET_SPEED_MULTIPLIER;

    const bulletTex = this.textures.get('bullet_sniper').getSourceImage();
    const bulletScale = SNIPER_BULLET_WIDTH / bulletTex.width;
    const bullet = this.bullets.create(spawnX, spawnY, 'bullet_sniper');
    bullet.setScale(bulletScale);
    bullet.setDepth(4);
    // Asset points right at rotation 0, so rotation = firing angle
    bullet.setRotation(aimAngle);
    bullet.setData('isBullet', true);
    bullet.setData('owner', shooter);
    bullet.setData('prevX', spawnX);
    bullet.setData('prevY', spawnY);
    bullet.setData('weapon', 'sniper');
    bullet.setData('damage', SNIPER_BULLET_DAMAGE_HEARTS);
    const hitRadius = SNIPER_BULLET_HIT_RADIUS / bulletScale;
    bullet.body.setCircle(hitRadius, bulletTex.width / 2 - hitRadius, bulletTex.height / 2 - hitRadius);
    bullet.body.setAllowGravity(false);
    bullet.setCollideWorldBounds(true);
    bullet.body.onWorldBounds = true;
    bullet.setVelocity(Math.cos(aimAngle) * bulletSpeed, Math.sin(aimAngle) * bulletSpeed);

    this.soundManager.playSniperShot();
    this.emitParticles(spawnX, spawnY, 0xc084fc, 6);

    sniper.shotsRemaining -= 1;
    if (sniper.shotsRemaining <= 0) {
      sniper.hideTimer = this.time.delayedCall(140, () => this.clearSniper(shooter));
    }
  }

  clearSniper(marble) {
    if (!marble || !marble.effects || !marble.effects.sniper) return;
    const sniper = marble.effects.sniper;
    if (sniper.fireTimer) sniper.fireTimer.remove(false);
    if (sniper.hideTimer) sniper.hideTimer.remove(false);
    if (sniper.sprite) sniper.sprite.destroy();
    if (sniper.label) sniper.label.destroy();
    marble.effects.sniper = null;
  }

  handleBulletHit(bullet, target) {
    if (this.gameEnded || !bullet || !bullet.active || !target || !target.active) return;
    const owner = bullet.getData('owner');
    if (owner === target) return;

    const isSniper = bullet.getData('weapon') === 'sniper';
    const damage = bullet.getData('damage') || AK47_BULLET_DAMAGE_HEARTS;
    this.destroyBullet(bullet);

    if (target.getData('hasShield')) {
      // Escudo bloqueia a bala e reflete 50% do dano ao atirador (igual ao corpo a corpo e à granada)
      this.createFloatingText(target.x, target.y - 38, 'BLOCKED', '#ffd166', 18);
      if (owner && owner.active && owner !== target && !this.gameEnded) {
        this.applyDamage(owner, reflectHearts(damage));
      } else {
        this.soundManager.playHit(false);
      }
      return;
    }

    target.hp = Math.max(0, roundToHalf(target.hp - damage));
    this.createFloatingText(target.x, target.y - 30, `-${formatHearts(damage)}`, isSniper ? '#f87171' : '#fb923c', isSniper ? 22 : 18);
    target.setTint(0xff0000);
    this.time.delayedCall(90, () => {
      if (target.active) target.clearTint();
    });
    this.emitParticles(
      target.x,
      target.y,
      target === this.player ? this.playerCountry.primaryColor : this.enemyCountry.primaryColor,
      isSniper ? 10 : 6
    );
    this.soundManager.playHit(false);
    this.updateHealth();

    if (target.hp <= 0) {
      this.finishMatch(target === this.enemy);
    }
  }

  destroyBullet(bullet) {
    if (!bullet || !bullet.active) return;
    bullet.disableBody(true, true);
    bullet.destroy();
  }

  clearAk47(marble) {
    if (!marble || !marble.effects || !marble.effects.ak47) return;
    const ak = marble.effects.ak47;
    if (ak.fireTimer) ak.fireTimer.remove(false);
    if (ak.hideTimer) ak.hideTimer.remove(false);
    if (ak.sprite) ak.sprite.destroy();
    marble.effects.ak47 = null;
  }

  clearBullets() {
    if (!this.bullets || !this.bullets.children || !this.bullets.children.entries) return;
    [...this.bullets.getChildren()].forEach((bullet) => this.destroyBullet(bullet));
  }

  throwGrenade(thrower) {
    if (this.gameEnded || !thrower || !thrower.active) return;
    const target = thrower === this.player ? this.enemy : this.player;
    let aimAngle;
    if (target && target.active) {
      aimAngle = Phaser.Math.Angle.Between(thrower.x, thrower.y, target.x, target.y);
    } else {
      const vx = thrower.body ? thrower.body.velocity.x : 0;
      const vy = thrower.body ? thrower.body.velocity.y : 0;
      if (vx !== 0 || vy !== 0) aimAngle = Math.atan2(vy, vx);
      else aimAngle = thrower === this.player ? 0 : Math.PI;
    }

    const spawnX = Phaser.Math.Clamp(thrower.x + Math.cos(aimAngle) * 34, 62, 738);
    const spawnY = Phaser.Math.Clamp(thrower.y + Math.sin(aimAngle) * 34, 102, 558);
    const speed = thrower.stats.maxSpeed * GRENADE_SPEED_MULTIPLIER;

    const grenade = this.grenades.create(spawnX, spawnY, 'grenade');
    grenade.setScale(0.2);
    grenade.setDepth(4);
    grenade.setRotation(aimAngle);
    grenade.body.setCircle(80, 0, 0);
    grenade.body.setAllowGravity(false);
    grenade.setData('owner', thrower);
    grenade.setVelocity(Math.cos(aimAngle) * speed, Math.sin(aimAngle) * speed);
    grenade.setData('fuseTimer', this.time.delayedCall(GRENADE_FUSE_MS, () => {
      if (grenade.active) this.detonateGrenade(grenade);
    }));

    this.emitParticles(spawnX, spawnY, 0x84cc16, 4);
  }

  handleGrenadeHit(grenade, marble) {
    if (this.gameEnded || !grenade || !grenade.active || !marble || !marble.active) return;
    if (grenade.getData('owner') === marble) return;
    this.detonateGrenade(grenade);
  }

  detonateGrenade(grenade) {
    if (this.gameEnded || !grenade || !grenade.active) return;
    const owner = grenade.getData('owner');
    const blastX = Phaser.Math.Clamp(grenade.x, 50, 750);
    const blastY = Phaser.Math.Clamp(grenade.y, 90, 570);
    this.destroyGrenade(grenade);
    this.applyExplosion(owner, blastX, blastY, GRENADE_DAMAGE_HEARTS, GRENADE_BLAST_RADIUS, GRENADE_KNOCKBACK_FORCE, 0xfb923c);
  }

  // Explosão com dano em área (AoE), knockback e bloqueio/reflexão pelo Escudo.
  // Partilhada pela granada e pelo rocket do RPG.
  applyExplosion(owner, blastX, blastY, damage, blastRadius, knockbackForce, particleColor) {
    this.showExplosion(blastX, blastY);
    this.soundManager.playExplosion();
    this.cameras.main.shake(160, 0.018);
    this.emitParticles(blastX, blastY, particleColor, 18);

    // O adversário do lançador é avaliado primeiro (dano e recuo coerentes com o impacto)
    const targets = owner === this.enemy ? [this.player, this.enemy] : [this.enemy, this.player];
    targets.forEach((target) => {
      if (this.gameEnded || !target || !target.active) return;
      const dx = target.x - blastX;
      const dy = target.y - blastY;
      const distance = Math.hypot(dx, dy);
      if (distance > blastRadius) return;

      if (target.getData('hasShield')) {
        this.createFloatingText(target.x, target.y - 38, 'BLOCKED', '#ffd166', 18);
        if (owner && owner.active && owner !== target) {
          this.applyGrenadeDamage(owner, reflectHearts(damage));
        }
        return;
      }

      this.applyGrenadeDamage(target, damage);
      if (this.gameEnded) return;
      let dirX = 0;
      let dirY = 0;
      if (distance > 0.001) {
        dirX = dx / distance;
        dirY = dy / distance;
      } else {
        // Alvo exatamente sobre o centro da explosão: usa a direção do lançador
        const ox = owner && owner !== target ? target.x - owner.x : 0;
        const oy = owner && owner !== target ? target.y - owner.y : 0;
        const ownerDistance = Math.hypot(ox, oy);
        if (ownerDistance > 0.001) {
          dirX = ox / ownerDistance;
          dirY = oy / ownerDistance;
        } else {
          dirX = target === this.player ? -1 : 1;
        }
      }
      this.applyBlastKnockback(target, dirX, dirY, knockbackForce);
    });
  }

  showExplosion(x, y) {
    const blast = this.add.image(x, y, 'explosion')
      .setDepth(7)
      .setScale(0.45)
      .setAlpha(0.95)
      .setRotation(Phaser.Math.FloatBetween(-0.2, 0.2));
    this.tweens.add({
      targets: blast,
      scale: 1.15,
      alpha: 0,
      duration: 320,
      ease: 'Cubic.easeOut',
      onComplete: () => blast.destroy()
    });
  }

  applyGrenadeDamage(target, damage) {
    if (this.gameEnded || !target || !target.active) return;
    target.hp = Math.max(0, roundToHalf(target.hp - damage));
    this.createFloatingText(target.x, target.y - 34, `-${formatHearts(damage)}`, '#fb923c', 24);
    target.setTint(0xff0000);
    this.time.delayedCall(110, () => {
      if (target.active) target.clearTint();
    });
    this.emitParticles(
      target.x,
      target.y,
      target === this.player ? this.playerCountry.primaryColor : this.enemyCountry.primaryColor,
      12
    );
    this.soundManager.playHit(false);
    this.updateHealth();
    if (target.hp <= 0) this.finishMatch(target === this.enemy);
  }

  applyBlastKnockback(target, dirX, dirY, force) {
    this.applyKnockback(
      target,
      dirX * force,
      dirY * force,
      GRENADE_KNOCKBACK_DURATION_MS
    );
  }

  destroyGrenade(grenade) {
    if (!grenade || !grenade.active) return;
    const fuseTimer = grenade.getData('fuseTimer');
    if (fuseTimer) fuseTimer.remove(false);
    grenade.disableBody(true, true);
    grenade.destroy();
  }

  clearGrenades() {
    if (!this.grenades || !this.grenades.children || !this.grenades.children.entries) return;
    [...this.grenades.getChildren()].forEach((grenade) => this.destroyGrenade(grenade));
  }

  updateGrenades(delta) {
    if (!this.grenades) return;
    const grenades = this.grenades.getChildren();
    for (let i = grenades.length - 1; i >= 0; i -= 1) {
      // detonar pode terminar a partida e limpar todas as granadas
      if (this.gameEnded) return;
      const grenade = grenades[i];
      if (!grenade || !grenade.active) continue;
      // Rotação independente da taxa de frames (~10.8 rad/s)
      grenade.rotation += delta * 0.0108;
      if (grenade.x <= 50 || grenade.x >= 750 || grenade.y <= 90 || grenade.y >= 570) {
        this.detonateGrenade(grenade);
      }
    }
  }

  equipRpg(marble) {
    this.clearAk47(marble);
    this.clearSniper(marble);
    this.clearRpg(marble);

    const weaponTex = this.textures.get('weapon_rpg').getSourceImage();
    const sprite = this.add.image(marble.x, marble.y, 'weapon_rpg').setDepth(4);
    sprite.setDisplaySize(RPG_WEAPON_WIDTH, RPG_WEAPON_WIDTH * (weaponTex.height / weaponTex.width));
    // HUD indicator above the marble while the RPG is equipped
    const label = drawBitmapText(this, marble.x, marble.y - 50, 'RPG', {
      fontSize: 10,
      originX: 0.5,
      originY: 0.5,
      depth: 6,
      color: '#fde68a'
    });

    marble.effects.rpg = {
      sprite,
      label,
      shotsRemaining: RPG_SHOT_COUNT,
      fireTimer: null,
      hideTimer: null
    };

    this.updateRpgTransform(marble);
    // 1 único rocket: dispara e desequipa (clearRpg via hideTimer)
    this.fireRpg(marble);
  }

  updateRpgTransform(marble) {
    const rpg = marble && marble.effects ? marble.effects.rpg : null;
    if (!rpg || !rpg.sprite || !marble.active) return;

    const target = marble === this.player ? this.enemy : this.player;
    const aimAngle = target && target.active
      ? Phaser.Math.Angle.Between(marble.x, marble.y, target.x, target.y)
      : Math.atan2(marble.body.velocity.y, marble.body.velocity.x);

    const offset = 28;
    rpg.sprite.setPosition(
      marble.x + Math.cos(aimAngle) * offset,
      marble.y + Math.sin(aimAngle) * offset
    );
    rpg.sprite.setRotation(aimAngle);
    rpg.sprite.setFlipY(Math.cos(aimAngle) < 0);
    if (rpg.label) rpg.label.setPosition(marble.x, marble.y - 50);
  }

  fireRpg(shooter) {
    if (this.gameEnded || !shooter || !shooter.active || !shooter.effects.rpg) return;
    const rpg = shooter.effects.rpg;
    if (rpg.shotsRemaining <= 0) return;

    const target = shooter === this.player ? this.enemy : this.player;
    if (!target || !target.active) {
      this.clearRpg(shooter);
      return;
    }

    const aimAngle = Phaser.Math.Angle.Between(shooter.x, shooter.y, target.x, target.y);
    const spawnX = Phaser.Math.Clamp(shooter.x + Math.cos(aimAngle) * RPG_MUZZLE_DIST, 58, 742);
    const spawnY = Phaser.Math.Clamp(shooter.y + Math.sin(aimAngle) * RPG_MUZZLE_DIST, 98, 562);
    const rocketSpeed = shooter.stats.maxSpeed * RPG_ROCKET_SPEED_MULTIPLIER;

    const rocketTex = this.textures.get('rocket_rpg').getSourceImage();
    const rocketScale = RPG_ROCKET_WIDTH / rocketTex.width;
    const rocket = this.rockets.create(spawnX, spawnY, 'rocket_rpg');
    rocket.setScale(rocketScale);
    rocket.setDepth(4);
    // Asset points right at rotation 0, so rotation = firing angle
    rocket.setRotation(aimAngle);
    rocket.setData('isRocket', true);
    rocket.setData('owner', shooter);
    rocket.setData('prevX', spawnX);
    rocket.setData('prevY', spawnY);
    const hitRadius = RPG_ROCKET_HIT_RADIUS / rocketScale;
    rocket.body.setCircle(hitRadius, rocketTex.width / 2 - hitRadius, rocketTex.height / 2 - hitRadius);
    rocket.body.setAllowGravity(false);
    rocket.setCollideWorldBounds(true);
    rocket.body.onWorldBounds = true;
    rocket.setVelocity(Math.cos(aimAngle) * rocketSpeed, Math.sin(aimAngle) * rocketSpeed);

    this.soundManager.playRpgShot();
    this.emitParticles(spawnX, spawnY, 0xf59e0b, 6);

    rpg.shotsRemaining -= 1;
    if (rpg.shotsRemaining <= 0) {
      rpg.hideTimer = this.time.delayedCall(140, () => this.clearRpg(shooter));
    }
  }

  clearRpg(marble) {
    if (!marble || !marble.effects || !marble.effects.rpg) return;
    const rpg = marble.effects.rpg;
    if (rpg.fireTimer) rpg.fireTimer.remove(false);
    if (rpg.hideTimer) rpg.hideTimer.remove(false);
    if (rpg.sprite) rpg.sprite.destroy();
    if (rpg.label) rpg.label.destroy();
    marble.effects.rpg = null;
  }

  handleRocketHit(rocket, marble) {
    if (this.gameEnded || !rocket || !rocket.active || !marble || !marble.active) return;
    if (rocket.getData('owner') === marble) return;
    this.detonateRocket(rocket);
  }

  detonateRocket(rocket) {
    if (this.gameEnded || !rocket || !rocket.active) return;
    const owner = rocket.getData('owner');
    const blastX = Phaser.Math.Clamp(rocket.x, 50, 750);
    const blastY = Phaser.Math.Clamp(rocket.y, 90, 570);
    this.destroyRocket(rocket);
    this.applyExplosion(owner, blastX, blastY, RPG_DAMAGE_HEARTS, RPG_BLAST_RADIUS, RPG_KNOCKBACK_FORCE, 0xf59e0b);
  }

  destroyRocket(rocket) {
    if (!rocket || !rocket.active) return;
    rocket.disableBody(true, true);
    rocket.destroy();
  }

  clearRockets() {
    if (!this.rockets || !this.rockets.children || !this.rockets.children.entries) return;
    [...this.rockets.getChildren()].forEach((rocket) => this.destroyRocket(rocket));
  }

  updateRockets() {
    if (!this.rockets) return;
    const rockets = this.rockets.getChildren();
    for (let i = rockets.length - 1; i >= 0; i -= 1) {
      // detonar pode terminar a partida e limpar todos os rockets
      if (this.gameEnded) return;
      const rocket = rockets[i];
      if (!rocket || !rocket.active) continue;
      const prevX = rocket.getData('prevX');
      const prevY = rocket.getData('prevY');
      // Deteção contínua (segmento do frame anterior até à posição atual):
      // impede que o rocket rápido atravesse o alvo sem colidir.
      if (typeof prevX === 'number' && typeof prevY === 'number') {
        const owner = rocket.getData('owner');
        const rocketRadius = (rocket.body ? rocket.body.radius : 0) * rocket.scaleX;
        const targets = owner === this.enemy ? [this.player, this.enemy] : [this.enemy, this.player];
        for (let j = 0; j < targets.length; j += 1) {
          const target = targets[j];
          if (!target || target === owner || !target.active) continue;
          const targetRadius = (target.body ? target.body.radius : 120) * target.scaleX;
          const t = segmentHitsCircle(prevX, prevY, rocket.x, rocket.y, target.x, target.y, targetRadius + rocketRadius);
          if (t >= 0) {
            // Detona no ponto exato de impacto ao longo do segmento
            rocket.setPosition(prevX + (rocket.x - prevX) * t, prevY + (rocket.y - prevY) * t);
            this.detonateRocket(rocket);
            break;
          }
        }
        if (!rocket.active) {
          if (this.gameEnded) return;
          continue;
        }
      }
      if (rocket.x <= 50 || rocket.x >= 750 || rocket.y <= 90 || rocket.y >= 570) {
        this.detonateRocket(rocket);
        continue;
      }
      rocket.setData('prevX', rocket.x);
      rocket.setData('prevY', rocket.y);
    }
  }

  update(time, delta) {
    if (this.isPaused || this.gameEnded || !this.player || !this.enemy) return;
    this.updateKnockback(this.game.loop.delta);
    this.updatePlayerControl();
    if (this.isTwoPlayerCasual) this.updatePlayerTwoControl();
    this.updateEffects();
    this.updatePickups();
    this.updateBullets();
    this.updateGrenades(delta);
    this.updateRockets();
  }

  resolveAxisDirection(negativeKeys, positiveKeys) {
    // Devolve -1/1 para o eixo; se as duas direções estiverem premidas, ganha a última (timeDown).
    let negDown = false;
    let posDown = false;
    let negTime = 0;
    let posTime = 0;
    for (let i = 0; i < negativeKeys.length; i += 1) {
      const key = negativeKeys[i];
      if (!key.isDown) continue;
      negDown = true;
      if (key.timeDown > negTime) negTime = key.timeDown;
    }
    for (let i = 0; i < positiveKeys.length; i += 1) {
      const key = positiveKeys[i];
      if (!key.isDown) continue;
      posDown = true;
      if (key.timeDown > posTime) posTime = key.timeDown;
    }
    if (negDown && posDown) return negTime > posTime ? -1 : 1;
    if (negDown) return -1;
    if (posDown) return 1;
    return 0;
  }

  updatePlayerControl() {
    let desiredX = 0;
    let desiredY = 0;

    // No 1v1 (2P) o P1 usa exclusivamente WASD; as Setas ficam para o P2.
    // No 1P vs IA mantém WASD + Setas, com prioridade ao último eixo pressionado (timeDown).
    const axisKeys = this.p1AxisKeys;
    const dirX = this.resolveAxisDirection(axisKeys.left, axisKeys.right);
    const dirY = this.resolveAxisDirection(axisKeys.up, axisKeys.down);

    const hasKeyboardInput = dirX !== 0 || dirY !== 0;
    const hasPointerInput = this.input.activePointer.isDown && this.touchVector;

    if (hasKeyboardInput) {
      const len = Math.hypot(dirX, dirY);
      desiredX = (dirX / len) * this.playerStats.maxSpeed;
      desiredY = (dirY / len) * this.playerStats.maxSpeed;

      if (this.touchIndicator.visible) {
        this.touchIndicator.clear();
        this.touchIndicator.setVisible(false);
      }
    } else if (hasPointerInput) {
      const pointerWorld = this.input.activePointer.positionToCamera(this.cameras.main);
      const dx = pointerWorld.x - this.touchVector.downX;
      const dy = pointerWorld.y - this.touchVector.downY;
      const distance = Math.hypot(dx, dy);

      if (distance > JOYSTICK_DEADZONE) {
        desiredX = (dx / distance) * this.playerStats.maxSpeed;
        desiredY = (dy / distance) * this.playerStats.maxSpeed;
      }

      // Desenha base e manípulo do joystick
      const knobDist = Math.min(distance, JOYSTICK_DRAG_LIMIT);
      const knobX = distance > 0 ? this.touchVector.downX + (dx / distance) * knobDist : this.touchVector.downX;
      const knobY = distance > 0 ? this.touchVector.downY + (dy / distance) * knobDist : this.touchVector.downY;

      this.touchIndicator.clear();
      this.touchIndicator.lineStyle(2, 0xffffff, 0.35);
      this.touchIndicator.strokeCircle(this.touchVector.downX, this.touchVector.downY, JOYSTICK_MAX_RADIUS);
      this.touchIndicator.fillStyle(0xffffff, 0.55);
      this.touchIndicator.fillCircle(knobX, knobY, 16);
    }

    if (!hasKeyboardInput && !hasPointerInput) {
      this.applyPlayerVelocity(0, 0);
      return;
    }

    this.applyPlayerVelocity(desiredX, desiredY);
  }

  updatePlayerTwoControl() {
    // No 1v1 (2P) o P2 usa exclusivamente as Setas (prioridade ao último eixo pressionado via timeDown).
    const axisKeys = this.p2AxisKeys;
    const dirX = this.resolveAxisDirection(axisKeys.left, axisKeys.right);
    const dirY = this.resolveAxisDirection(axisKeys.up, axisKeys.down);
    let desiredX = 0;
    let desiredY = 0;

    if (dirX !== 0 || dirY !== 0) {
      const len = Math.hypot(dirX, dirY);
      desiredX = (dirX / len) * this.enemyStats.maxSpeed;
      desiredY = (dirY / len) * this.enemyStats.maxSpeed;
    }

    const hasKnockback = this.enemy.knockbackTimer > 0;
    this.enemy.body.setVelocity(
      desiredX + (hasKnockback ? this.enemyKnockback.x : 0),
      desiredY + (hasKnockback ? this.enemyKnockback.y : 0)
    );
  }

  updateAi() {
    if (this.gameEnded || this.enemy.knockbackTimer > 0) return;
    const lowHealth = this.enemy.hp < this.enemyStats.maxHp * 0.5;
    const pickups = this.pickups.getChildren();
    let target = null;
    let bestDistance = 350; // só interessa o pickup útil mais próximo a menos de 350px
    for (let i = 0; i < pickups.length; i += 1) {
      const pickup = pickups[i];
      if (!pickup.active) continue;
      if (lowHealth && pickup.getData('type') !== 'heart') continue;
      const distance = Phaser.Math.Distance.Between(this.enemy.x, this.enemy.y, pickup.x, pickup.y);
      if (distance < bestDistance) {
        bestDistance = distance;
        target = pickup;
      }
    }

    if (!target) {
      const dx = this.player.x - this.enemy.x;
      const dy = this.player.y - this.enemy.y;
      const angle = Math.atan2(dy, dx) + Phaser.Math.FloatBetween(-Math.PI / 8, Math.PI / 8);
      this.setAiVelocity(Math.cos(angle), Math.sin(angle));
      return;
    }

    this.setAiVelocity(target.x - this.enemy.x, target.y - this.enemy.y);
  }

  setAiVelocity(x, y) {
    // Normalização direta, sem alocar um Vector2 por decisão da IA
    const length = Math.hypot(x, y);
    if (length === 0) {
      this.enemy.setVelocity(0, 0);
      return;
    }
    const speed = this.enemyStats.maxSpeed / length;
    this.enemy.setVelocity(x * speed, y * speed);
  }

  updateEffects() {
    if (this.player.effects.shield) this.player.effects.shield.setPosition(this.player.x, this.player.y);
    if (this.enemy.effects.shield) this.enemy.effects.shield.setPosition(this.enemy.x, this.enemy.y);
    this.updateAk47Transform(this.player);
    this.updateAk47Transform(this.enemy);
    this.updateSniperTransform(this.player);
    this.updateSniperTransform(this.enemy);
    this.updateRpgTransform(this.player);
    this.updateRpgTransform(this.enemy);
  }

  updateBullets() {
    if (!this.bullets) return;
    // Iteração inversa sobre a lista viva: destruir remove o elemento sem alocar cópias por frame
    const bullets = this.bullets.getChildren();
    for (let i = bullets.length - 1; i >= 0; i -= 1) {
      if (this.gameEnded) return;
      const bullet = bullets[i];
      if (!bullet || !bullet.active) continue;
      const prevX = bullet.getData('prevX');
      const prevY = bullet.getData('prevY');
      // Deteção contínua (segmento do frame anterior até à posição atual):
      // garante impactos fiáveis mesmo com balas muito rápidas.
      if (typeof prevX === 'number' && typeof prevY === 'number') {
        const owner = bullet.getData('owner');
        const bulletRadius = (bullet.body ? bullet.body.radius : 0) * bullet.scaleX;
        const targets = owner === this.enemy ? [this.player, this.enemy] : [this.enemy, this.player];
        let hit = false;
        for (let j = 0; j < targets.length; j += 1) {
          const target = targets[j];
          if (!target || target === owner || !target.active) continue;
          const targetRadius = (target.body ? target.body.radius : 120) * target.scaleX;
          if (segmentHitsCircle(prevX, prevY, bullet.x, bullet.y, target.x, target.y, targetRadius + bulletRadius) >= 0) {
            this.handleBulletHit(bullet, target);
            hit = true;
            break;
          }
        }
        if (hit) {
          if (this.gameEnded) return;
          continue;
        }
      }
      if (bullet.x < 50 || bullet.x > 750 || bullet.y < 90 || bullet.y > 570) {
        this.destroyBullet(bullet);
        continue;
      }
      bullet.setData('prevX', bullet.x);
      bullet.setData('prevY', bullet.y);
    }
  }

  updatePickups() {
    const pickups = this.pickups.getChildren();
    for (let i = pickups.length - 1; i >= 0; i -= 1) {
      const pickup = pickups[i];
      if (!pickup.active) {
        // Apanhado no passo de física anterior: sai do grupo para não acumular sprites inativos
        pickup.destroy();
        continue;
      }
      const remaining = pickup.getData('expiresAt') - this.time.now;
      if (remaining <= 0) {
        pickup.disableBody(true, true);
        pickup.destroy();
      } else if (remaining < 2000) {
        pickup.setAlpha(Math.floor(this.time.now / 150) % 2 ? 0.35 : 1);
      }
    }
  }

  handleMarbleCollision() {
    if (this.gameEnded) return;
    const now = this.time.now;
    const playerSpeed = Math.hypot(this.player.body.velocity.x, this.player.body.velocity.y);
    const enemySpeed = Math.hypot(this.enemy.body.velocity.x, this.enemy.body.velocity.y);

    if (now - this.player.lastDamageAt >= 350 && playerSpeed >= enemySpeed) {
      this.attack(this.player, this.enemy);
      this.player.lastDamageAt = now;
    }
    if (now - this.enemy.lastDamageAt >= 350 && enemySpeed > playerSpeed) {
      this.attack(this.enemy, this.player);
      this.enemy.lastDamageAt = now;
    }
  }

  attack(attacker, target) {
    const damage = roundToHalf(attacker.stats.baseDamage);

    if (target.getData('hasShield')) {
      const reflected = reflectHearts(damage);
      this.createFloatingText(target.x, target.y - 38, 'BLOCKED', '#ffd166', 18);
      this.applyDamage(attacker, reflected);
      this.soundManager.playHit(false);
      return;
    }

    this.applyDamage(target, damage);
    this.pushApart(attacker, target, KNOCKBACK_FORCE);
  }

  applyDamage(target, damage) {
    target.hp = Math.max(0, roundToHalf(target.hp - damage));
    const x = (target.x + (target === this.player ? this.enemy.x : this.player.x)) / 2;
    const y = target.y - 34;
    this.createFloatingText(x, y, `-${formatHearts(damage)}`, '#ffffff', 20);
    target.setTint(0xff0000);
    this.time.delayedCall(100, () => {
      if (target.active) target.clearTint();
    });
    this.emitParticles(
      target.x,
      target.y,
      target === this.player ? this.playerCountry.primaryColor : this.enemyCountry.primaryColor,
      12
    );
    this.cameras.main.shake(100, 0.012);
    this.soundManager.playHit(false);
    this.updateHealth();
    if (target.hp <= 0) this.finishMatch(target === this.enemy);
  }

  pushApart(attacker, target, force) {
    const dx = target.x - attacker.x;
    const dy = target.y - attacker.y;
    const distance = Math.hypot(dx, dy);
    let dirX = 0;
    let dirY = 0;
    if (distance > 0.001) {
      dirX = dx / distance;
      dirY = dy / distance;
    } else {
      dirX = attacker === this.player ? 1 : -1;
    }
    const knockbackX = dirX * force;
    const knockbackY = dirY * force;

    if (attacker === this.player) {
      this.applyKnockback(this.player, -knockbackX * 0.6, -knockbackY * 0.6, KNOCKBACK_DURATION_MS);
    } else {
      this.applyKnockback(this.enemy, -knockbackX, -knockbackY, KNOCKBACK_DURATION_MS);
    }

    if (target === this.player) {
      this.applyKnockback(this.player, knockbackX, knockbackY, KNOCKBACK_DURATION_MS);
    } else {
      this.applyKnockback(this.enemy, knockbackX, knockbackY, KNOCKBACK_DURATION_MS);
    }
  }

  // Popups flutuantes (+100, -2, BLOCKED, HP FULL) com a fonte bitmap 3D
  createFloatingText(x, y, text, color, size) {
    const safeX = Phaser.Math.Clamp(x, 85, 715);
    const safeY = Phaser.Math.Clamp(y, 115, 540);
    const label = drawBitmapText(this, safeX, safeY, text, {
      fontSize: size,
      color,
      originX: 0.5,
      originY: 0.5,
      depth: 8
    }).setScale(1.18);

    this.tweens.add({
      targets: label,
      y: safeY - 38,
      scale: 1,
      alpha: 0,
      duration: 600,
      ease: 'Cubic.easeOut',
      onComplete: () => label.destroy()
    });
  }

  // Callout de texto com a fonte bitmap 3D (FIGHT!, K.O.); apenas visual, não bloqueia a partida
  showCallout(text, options = {}) {
    const { fontSize = 54, y = 328, depth = 9, hold = 300, fade = 460, delay = 0, color = '#fff3cf' } = options;
    const label = drawBitmapText(this, 400, y, text, {
      fontSize,
      originX: 0.5,
      originY: 0.5,
      depth,
      color
    });
    label.setScale(1.3);
    label.setAlpha(0);
    this.tweens.add({
      targets: label,
      alpha: 1,
      scale: 1,
      duration: 180,
      delay,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.tweens.add({
          targets: label,
          alpha: 0,
          y: y - 18,
          duration: fade,
          delay: hold,
          ease: 'Quad.easeIn',
          onComplete: () => label.destroy()
        });
      }
    });
    return label;
  }

  emitParticles(x, y, color, count) {
    // Reutiliza o emissor da cena: sem criação de emissores nem timers por impacto
    if (!this.particleFx) return;
    this.particleFx.setParticleTint(color);
    this.particleFx.explode(count, x, y);
  }

  updateHealth() {
    this.playerHearts.set(this.player.hp);
    this.enemyHearts.set(this.enemy.hp);
  }

  startPokiGameplay() {
    if (window.PokiSDK && window.PokiSDK.gameplayStart) {
      window.PokiSDK.gameplayStart();
    }
  }

  stopPokiGameplay() {
    if (window.PokiSDK && window.PokiSDK.gameplayStop) {
      window.PokiSDK.gameplayStop();
    }
  }

  togglePause() {
    if (this.gameEnded || this._isTransitioning) return;
    this.setPaused(!this.isPaused);
  }

  setPaused(paused) {
    if (this.gameEnded || this._isTransitioning) return;
    if (paused === this.isPaused) return;
    this.isPaused = paused;

    if (paused) {
      this.pauseStartedAt = this.time.now;
      // Drop held input so nothing stays stuck while paused or after resume
      this.input.keyboard.resetKeys();
      this.touchVector = null;
      if (this.touchIndicator) {
        this.touchIndicator.clear();
        this.touchIndicator.setVisible(false);
      }
      if (this.player && this.player.body) {
        this.player.body.setVelocity(0, 0);
        this.player.setAcceleration(0, 0);
      }
      if (this.enemy && this.enemy.body) this.enemy.body.setVelocity(0, 0);

      // Freeze physics, scene clock (timers/spawners/countdown/weapon timers),
      // tweens, particles, camera shake and gameplay audio
      this.physics.world.pause();
      this.time.paused = true;
      this.tweens.pauseAll();
      if (this.particleFx) this.particleFx.pause();
      this.cameras.main.shakeEffect.reset();
      if (this.soundManager && this.soundManager.setPaused) this.soundManager.setPaused(true);
      this.showPauseOverlay();
      return;
    }

    // Shift pickup expiry by the paused duration so pickups do not vanish on resume
    const pausedDuration = Math.max(0, this.time.now - this.pauseStartedAt);
    if (pausedDuration > 0 && this.pickups) {
      this.pickups.getChildren().forEach((pickup) => {
        if (!pickup.active) return;
        const expiresAt = pickup.getData('expiresAt');
        if (typeof expiresAt === 'number') pickup.setData('expiresAt', expiresAt + pausedDuration);
      });
    }

    this.hidePauseOverlay();
    this.time.paused = false;
    this.physics.world.resume();
    this.tweens.resumeAll();
    if (this.particleFx) this.particleFx.resume();
    if (this.soundManager && this.soundManager.setPaused) this.soundManager.setPaused(false);
    this.input.keyboard.resetKeys();
    this.touchVector = null;
    // Movement restarts only from fresh input
    if (this.player && this.player.body) {
      this.player.body.setVelocity(0, 0);
      this.player.setAcceleration(0, 0);
    }
    if (this.isTwoPlayerCasual && this.enemy && this.enemy.body) this.enemy.body.setVelocity(0, 0);
  }

  showPauseOverlay() {
    if (this.pauseOverlay) return;
    const overlay = this.add.rectangle(400, 300, 800, 600, UI_THEME.colors.overlay, 0.8)
      .setDepth(30)
      .setInteractive();
    const panel = UiHelper.drawRoundedPanel(this, 400, 300, 460, 384, {
      fill: UI_THEME.colors.bgPanel,
      stroke: UI_THEME.colors.primary,
      strokeWidth: 2,
      radius: 18,
      depth: 31
    });
    const title = drawBitmapText(this, 400, 172, 'PAUSED', {
      fontSize: 36,
      originX: 0.5,
      originY: 0.5,
      depth: 32,
      color: UI_THEME.text.gold
    });
    const subtitle = this.add.text(400, 212, 'The match is frozen.', UiHelper.textStyle({
      fontSize: '14px',
      fontStyle: 'bold',
      color: UI_THEME.text.secondary
    })).setOrigin(0.5).setDepth(32);
    const startButton = UiHelper.createImageButton(this, 400, 298, 'btn_start', () => this.setPaused(false), {
      width: 204,
      depth: 32
    });
    const backButton = UiHelper.createImageButton(this, 400, 392, 'btn_back', () => this.returnToMenu(), {
      width: 154,
      depth: 32
    });
    const hint = this.add.text(400, 456, 'Press ESC or P to resume', UiHelper.textStyle({
      fontSize: '12px',
      color: UI_THEME.text.muted
    })).setOrigin(0.5).setDepth(32);
    this.pauseOverlay = [overlay, panel, title, subtitle, startButton, backButton, hint];
  }

  hidePauseOverlay() {
    if (!this.pauseOverlay) return;
    this.pauseOverlay.forEach((item) => {
      if (item && item.destroy) item.destroy();
    });
    this.pauseOverlay = null;
  }

  finishByTimer() {
    if (this.gameEnded) return;
    const playerPercent = this.player.hp / this.playerStats.maxHp;
    const enemyPercent = this.enemy.hp / this.enemyStats.maxHp;
    this.finishMatch(playerPercent >= enemyPercent);
  }

  finishMatch(playerWon) {
    if (this.gameEnded) return;
    this.gameEnded = true;
    if (this.pauseButton) {
      this.pauseButton.setButtonDisabled(true);
      this.pauseButton.setVisible(false);
    }
    this.clearAk47(this.player);
    this.clearAk47(this.enemy);
    this.clearSniper(this.player);
    this.clearSniper(this.enemy);
    this.clearRpg(this.player);
    this.clearRpg(this.enemy);
    this.clearBullets();
    this.clearGrenades();
    this.clearRockets();
    this.physics.world.pause();
    this.stopPokiGameplay();
    // Callout K.O. quando o fim vem de um nocaute (não quando o tempo acaba)
    if (this.player.hp <= 0 || this.enemy.hp <= 0) {
      this.showCallout('K.O.', { fontSize: 60, y: 300, depth: 13, hold: 300, fade: 420 });
    }
    if (this.isCasual) {
      this.showCasualResult(playerWon);
      return;
    }
    if (playerWon) {
      this.showVictory();
    } else {
      this.showDefeat();
    }
  }

  showCasualResult(playerWon) {
    const playerTwoWon = this.isTwoPlayerCasual && !playerWon;
    const winner = playerWon ? this.playerCountry : this.enemyCountry;
    const title = this.isTwoPlayerCasual
      ? `P${playerTwoWon ? '2' : '1'} WON!`
      : playerWon
        ? 'VICTORY!'
        : 'DEFEAT';

    this.soundManager.playWin();
    this.emitParticles(
      playerWon ? this.enemy.x : this.player.x,
      playerWon ? this.enemy.y : this.player.y,
      winner.primaryColor,
      45
    );

    this.add.rectangle(400, 300, 800, 600, UI_THEME.colors.overlay, 0.82).setDepth(10);
    UiHelper.drawRoundedPanel(this, 400, 300, 460, 300, {
      fill: UI_THEME.colors.bgPanel,
      stroke: playerWon ? UI_THEME.colors.gold : UI_THEME.colors.danger,
      strokeWidth: 2,
      radius: 18,
      depth: 11
    });
    drawBitmapText(this, 400, 198, title, {
      fontSize: 34,
      originX: 0.5,
      originY: 0.5,
      depth: 12,
      color: playerWon ? UI_THEME.text.gold : UI_THEME.text.danger
    });
    this.add.text(400, 242, `${winner.name} won · Casual match`, UiHelper.textStyle({
      fontSize: '14px',
      fontStyle: 'bold',
      color: UI_THEME.text.secondary
    })).setOrigin(0.5).setDepth(12);

    UiHelper.createButton(this, 400, 310, 'PLAY AGAIN', UI_THEME.colors.primary, () => {
      if (this._isTransitioning) return;
      UiHelper.navigateTo(this, 'ArenaScene', this.matchConfig);
    }, {
      width: 300,
      height: 48,
      fontSize: '17px',
      depth: 12
    });
    UiHelper.createImageButton(this, 400, 380, 'btn_back', () => {
      this.returnToMenu();
    }, {
      width: 158,
      depth: 12
    });
  }

  showVictory() {
    this.soundManager.playWin();
    this.emitParticles(this.enemy.x, this.enemy.y, this.enemyCountry.primaryColor, 45);
    StorageManager.addCoins(this.save, 50);
    const isFinal = this.roundIndex === 4;
    const roundName = this.tournament.roundNames[this.roundIndex];

    this.add.rectangle(400, 300, 800, 600, UI_THEME.colors.overlay, 0.82).setDepth(10);
    UiHelper.drawRoundedPanel(this, 400, 305, 460, 344, {
      fill: UI_THEME.colors.bgPanel,
      stroke: UI_THEME.colors.gold,
      strokeWidth: 2,
      radius: 18,
      depth: 11
    });

    // Ecrã de campeão: troféu grande (asset 'trophy') acima do título; restantes casos mantêm o layout
    const titleY = isFinal ? 232 : 174;
    const subtitleY = isFinal ? 262 : 214;
    const rewardY = isFinal ? 298 : 258;
    const duplicateY = isFinal ? 360 : 336;
    const nextY = isFinal ? 428 : 402;
    if (isFinal) {
      const trophy = this.add.image(400, 176, 'trophy').setDepth(12);
      trophy.setDisplaySize(96, 96);
      const pulse = 1.06;
      this.tweens.add({
        targets: trophy,
        scaleX: trophy.scaleX * pulse,
        scaleY: trophy.scaleY * pulse,
        duration: 520,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut'
      });
    }

    drawBitmapText(this, 400, titleY, isFinal ? 'WORLD CHAMPION' : 'VICTORY!', {
      fontSize: isFinal ? 26 : 36,
      originX: 0.5,
      originY: 0.5,
      depth: 12,
      color: UI_THEME.text.gold
    });

    this.add.text(400, subtitleY, `${this.playerCountry.name} won (${roundName})`, UiHelper.textStyle({
      fontSize: '14px',
      fontStyle: 'bold',
      color: UI_THEME.text.secondary
    })).setOrigin(0.5).setDepth(12);

    const rewardPill = UiHelper.createCoinPill(
      this,
      400,
      rewardY,
      isFinal ? '+300 Coins Earned' : '+50 Coins Earned',
      { width: 240, height: 36, originX: 0.5, depth: 12, iconSize: 26 }
    );

    UiHelper.popCoin(rewardPill.coinIcon, { delay: 140, repeat: 1, lift: 2 });
    let totalGained = isFinal ? 300 : 50;

    // Regista a vitória na bracket e simula as restantes partidas da ronda atual
    BracketManager.recordPlayerWin(this.tournament);

    if (isFinal) {
      this.save.worldCupsWon += 1;
      StorageManager.addCoins(this.save, 250);
      this.save.tournament = null;
      StorageManager.save(this.save);
      this.spawnConfetti();
    } else {
      this.save.tournament.round += 1;
      StorageManager.save(this.save);
    }

    // Botão ilustrado DOUBLE COINS (asset btn_double_coins), mesma altura dos botões verdes;
    // desativado logo no clique (debounce) e mantido desativado depois de reclamado
    const duplicateBtn = UiHelper.createImageButton(this, 400, duplicateY, 'btn_double_coins', () => {
      if (this._isTransitioning || this.isAdPending) return;
      duplicateBtn.setButtonDisabled(true);
      this.rewardAndDuplicate(() => {
        if (!this.scene.isActive()) return;
        duplicateBtn.setButtonDisabled(true);
        totalGained += 50;
        rewardPill.setCoinLabel(isFinal ? '+350 Coins Earned' : '+100 Coins Earned');
        UiHelper.popCoin(rewardPill.coinIcon, { repeat: 1, lift: 2 });
        UiHelper.floatCoinGain(this, 548, rewardY, 50, 13);
      });
    }, {
      height: 52,
      depth: 12,
      disabledTint: 0x9ca3af,
      disabledAlpha: 0.5
    });

    const nextAction = () => {
      if (this.isAdPending) return;
      if (isFinal) {
        this.returnToMenu(totalGained);
      } else {
        UiHelper.navigateTo(this, 'BracketScene', { coinGain: 50 });
      }
    };
    if (isFinal) {
      UiHelper.createImageButton(this, 400, nextY, 'btn_back', nextAction, {
        width: 170,
        depth: 12,
        onPointerDown: nextAction
      });
    } else {
      // Botão ilustrado NEXT MATCH (asset btn_next_match), mesma altura do botão UPGRADE
      UiHelper.createImageButton(this, 400, nextY, 'btn_next_match', nextAction, {
        height: 64,
        depth: 12
      });
    }
  }

  showDefeat() {
    this.soundManager.playExplosion();
    this.emitParticles(this.player.x, this.player.y, this.playerCountry.primaryColor, 45);
    const roundName = this.tournament.roundNames[this.roundIndex];
    const roundNumber = this.roundIndex + 1;

    // Derrota no Mundial: termina o run e limpa apenas o estado do torneio
    // (moedas, upgrades, país, Mundiais ganhos e definições globais mantêm-se)
    StorageManager.failTournament(this.save);
    this.tournament = null;

    this.add.rectangle(400, 300, 800, 600, UI_THEME.colors.overlay, 0.84).setDepth(10);
    UiHelper.drawRoundedPanel(this, 400, 300, 460, 300, {
      fill: UI_THEME.colors.bgPanel,
      stroke: UI_THEME.colors.danger,
      strokeWidth: 2,
      radius: 18,
      depth: 11
    });

    drawBitmapText(this, 400, 186, 'GAME OVER', {
      fontSize: 34,
      originX: 0.5,
      originY: 0.5,
      depth: 12,
      color: '#ef4444'
    });

    this.add.text(400, 226, `ELIMINATED IN THE ${roundName}`, UiHelper.textStyle({
      fontSize: '14px',
      fontStyle: 'bold',
      color: UI_THEME.text.secondary
    })).setOrigin(0.5).setDepth(12);

    this.add.text(400, 250, `Defeated by ${this.enemyCountry.name} · Round ${roundNumber}/5`, UiHelper.textStyle({
      fontSize: '12px',
      color: UI_THEME.text.muted
    })).setOrigin(0.5).setDepth(12);

    this.add.text(400, 270, 'Your progress in this World Cup was reset.', UiHelper.textStyle({
      fontSize: '12px',
      color: UI_THEME.text.dim
    })).setOrigin(0.5).setDepth(12);

    UiHelper.createButton(this, 400, 322, '🔄 RESTART WORLD CUP', UI_THEME.colors.primary, () => {
      this.restartWorldCup();
    }, {
      width: 340,
      height: 50,
      fontSize: '17px',
      depth: 12
    });

    UiHelper.createImageButton(this, 400, 388, 'btn_back', () => {
      this.returnToMenu();
    }, {
      width: 160,
      depth: 12
    });
  }

  resetSceneForExit() {
    this.isAdPending = false;
    this.gameEnded = true;
    this.isPaused = false;
    this.pauseOverlay = null;
    this.time.paused = false;
    if (this.particleFx) this.particleFx.resume();
    if (this.soundManager && this.soundManager.setPaused) this.soundManager.setPaused(false);
    this.clearAk47(this.player);
    this.clearAk47(this.enemy);
    this.clearSniper(this.player);
    this.clearSniper(this.enemy);
    this.clearRpg(this.player);
    this.clearRpg(this.enemy);
    this.clearBullets();
    this.clearGrenades();
    this.clearRockets();
    this.time.removeAllEvents();
    this.tweens.killAll();
    this.physics.world.resume();
    this.stopPlayer();
    this.matchConfig = null;
    this.isCasual = false;
    this.isTwoPlayerCasual = false;
    this.tournament = null;
  }

  restartWorldCup() {
    if (this._isTransitioning) return;
    this._isTransitioning = true;
    // Novo Mundial do zero para o mesmo país: ronda 0, novos adversários e nova bracket
    const playerId = this.playerCountry ? this.playerCountry.id : this.save.selectedCountryId;
    const freshSave = StorageManager.load();
    freshSave.tournament = StorageManager.createTournament(playerId, COUNTRIES);
    StorageManager.save(freshSave);
    this.save = freshSave;
    this.resetSceneForExit();
    this.scene.start('ArenaScene', { isCasual: false });
  }

  returnToMenu(coinGain = 0) {
    if (this._isTransitioning) return;
    this._isTransitioning = true;
    this.resetSceneForExit();
    this.scene.start('MenuScene', coinGain > 0 ? { coinGain } : undefined);
  }

  spawnConfetti() {
    const colors = [0xfbbf24, 0xef4444, 0x10b981, 0x3b82f6, 0xffffff];
    for (let index = 0; index < 60; index += 1) {
      const confetti = this.add.rectangle(Phaser.Math.Between(40, 760), -20, 8, 14, colors[index % colors.length]).setDepth(13);
      this.tweens.add({
        targets: confetti,
        y: 620,
        x: confetti.x + Phaser.Math.Between(-80, 80),
        angle: Phaser.Math.Between(-360, 360),
        duration: Phaser.Math.Between(1800, 3200),
        delay: Phaser.Math.Between(0, 700),
        onComplete: () => confetti.destroy()
      });
    }
  }

  rewardAndDuplicate(onComplete) {
    this.runAd(() => {
      const latestSave = StorageManager.load();
      StorageManager.addCoins(latestSave, 50);
      this.save = latestSave;
      if (onComplete) onComplete();
    });
  }

  runAd(callback) {
    this.isAdPending = true;
    const wasMuted = this.soundManager.muted;
    this.soundManager.setMuted(true);
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      this.soundManager.setMuted(wasMuted);
      this.isAdPending = false;
      callback();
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
