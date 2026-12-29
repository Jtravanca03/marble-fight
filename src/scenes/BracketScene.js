import Phaser from 'phaser';
import { COUNTRY_BY_ID } from '../config/countries.js';
import { ROUND_MATCH_COUNTS } from '../utils/BracketManager.js';
import { StorageManager } from '../utils/StorageManager.js';
import { UI_THEME, UiHelper } from '../utils/UiHelper.js';

// ---------------------------------------------------------------------------
// Camada visual da bracket: desenhada em código sobre o fundo único da arena
// (arena_bg). Sem jogo de 3.º/4.º lugar: 16 avos → oitavos → quartos → meias,
// troféu ao centro e final numa única caixa de 2 linhas logo abaixo.
// As caixas de cada partida usam coordenadas-fonte de uma grelha 1344x756,
// convertidas para o ecrã lógico 800x600 (S = 800 / 1344).
// A lógica do torneio (rondas, vencedores, avanço) fica em BracketManager.
// ---------------------------------------------------------------------------
const SRC_W = 1344;
const S = 800 / SRC_W;
const BRACKET_Y = 50;
const TOP_BAR_H = 62;
const FOOTER_TOP = 474; // painel inferior opaco, sempre abaixo dos slots e do troféu

const toX = (v) => v * S;
const toY = (v) => BRACKET_Y + v * S;

// Códigos curtos de 3 letras usados nos cartões (os nomes completos não cabem nos slots)
const COUNTRY_CODES = {
  portugal: 'POR', brasil: 'BRA', argentina: 'ARG', alemanha: 'GER', franca: 'FRA',
  espanha: 'ESP', inglaterra: 'ENG', italia: 'ITA', holanda: 'NED', belgica: 'BEL',
  croacia: 'CRO', suica: 'SUI', uruguai: 'URU', colombia: 'COL', mexico: 'MEX',
  estados_unidos: 'USA', japao: 'JPN', coreia_do_sul: 'KOR', marrocos: 'MAR', senegal: 'SEN',
  australia: 'AUS', canada: 'CAN', polonia: 'POL', dinamarca: 'DEN', suecia: 'SWE',
  servia: 'SRB', chile: 'CHI', costa_rica: 'CRC', nigeria: 'NGR', gana: 'GHA',
  egito: 'EGY', camaroes: 'CMR'
};

const COLUMNS = {
  L32: { x: 46, w: 132 },
  R32: { x: 1165, w: 133 },
  L16: { x: 202, w: 132 },
  R16: { x: 1008, w: 133 },
  LQF: { x: 359, w: 133 },
  RQF: { x: 852, w: 133 },
  LSF: { x: 452, w: 133 },
  RSF: { x: 759, w: 133 },
  FINAL: { x: 605, w: 134 }
};

// Converte as barras verdes medidas (linha 2 de cada cartão) no retângulo do cartão
const cardRows = (ranges) => ranges.map(([barTop, barBottom]) => ({
  top: barTop - 34,
  bottom: Math.min(barBottom + 6, 709)
}));

const R32_ROWS = cardRows([[151, 175], [225, 249], [303, 326], [377, 401], [455, 477], [529, 551], [607, 630], [681, 704]]);
const R16_ROWS = cardRows([[188, 211], [339, 363], [491, 514], [642, 665]]);
const QF_ROWS = cardRows([[264, 287], [567, 590]]);
const SF_ROWS = cardRows([[419, 442]]);

// Mapeamento das partidas (índice em bracket.rounds[r].matches) para os slots do asset:
// 16 avos: 0..7 à esquerda (topo→base) e 8..15 à direita; oitavos: 0..3 / 4..7;
// quartos: 0..1 / 2..3; meias: 0 à esquerda e 1 à direita; final: 1 jogo (2 linhas)
// ao centro, diretamente abaixo do troféu. Não existe jogo de 3.º/4.º lugar.
const SLOTS = [
  [
    ...R32_ROWS.map((row, i) => ({ ...COLUMNS.L32, ...row, matchIndex: i })),
    ...R32_ROWS.map((row, i) => ({ ...COLUMNS.R32, ...row, matchIndex: i + 8 }))
  ],
  [
    ...R16_ROWS.map((row, i) => ({ ...COLUMNS.L16, ...row, matchIndex: i })),
    ...R16_ROWS.map((row, i) => ({ ...COLUMNS.R16, ...row, matchIndex: i + 4 }))
  ],
  [
    ...QF_ROWS.map((row, i) => ({ ...COLUMNS.LQF, ...row, matchIndex: i })),
    ...QF_ROWS.map((row, i) => ({ ...COLUMNS.RQF, ...row, matchIndex: i + 2 }))
  ],
  [
    { ...COLUMNS.LSF, ...SF_ROWS[0], matchIndex: 0 },
    { ...COLUMNS.RSF, ...SF_ROWS[0], matchIndex: 1 }
  ],
  [
    { ...COLUMNS.FINAL, top: 452, bottom: 518, matchIndex: 0 }
  ]
];

const COMPACT_TEXT = { padding: { x: 0, y: 0 } };

export class BracketScene extends Phaser.Scene {
  constructor() {
    super('BracketScene');
  }

  create(data = {}) {
    UiHelper.initNavigation(this);
    this.save = StorageManager.load();
    const tournament = this.save.tournament;
    const playerId = tournament?.playerId;
    const roundIndex = tournament?.round;
    const enemyId = tournament?.opponents?.[roundIndex];
    const isValidRound = Number.isInteger(roundIndex) && roundIndex >= 0 && roundIndex < ROUND_MATCH_COUNTS.length;
    if (!tournament || !COUNTRY_BY_ID[playerId] || !isValidRound || !COUNTRY_BY_ID[enemyId] || !tournament.bracket) {
      if (this.save.tournament) {
        this.save.tournament = null;
        StorageManager.save(this.save);
      }
      // scene.start (e não navigateTo): durante create() a cena ainda não está RUNNING
      this.scene.start('CountrySelectScene');
      return;
    }

    this.tournament = tournament;
    this.playerId = playerId;

    // 1) Fundo: arena circular (cover) com véu escuro para destacar a bracket
    UiHelper.createArenaBackground(this, { veilAlpha: 0.58 });

    // 2) Barra superior opaca
    const headerBg = this.add.graphics().setDepth(10);
    headerBg.fillStyle(UI_THEME.colors.bgInset, 1);
    headerBg.fillRect(0, 0, 800, TOP_BAR_H);
    headerBg.lineStyle(1.5, UI_THEME.colors.borderSubtle, 0.9);
    headerBg.lineBetween(0, TOP_BAR_H, 800, TOP_BAR_H);

    // 3) Painel inferior opaco (recebe a linha de estado e os botões)
    const footerBg = this.add.graphics().setDepth(10);
    footerBg.fillStyle(UI_THEME.colors.bgMain, 1);
    footerBg.fillRect(0, FOOTER_TOP, 800, 600 - FOOTER_TOP);
    footerBg.lineStyle(1.5, UI_THEME.colors.borderSubtle, 0.9);
    footerBg.lineBetween(0, FOOTER_TOP, 800, FOOTER_TOP);

    const goBack = () => UiHelper.navigateTo(this, 'CountrySelectScene');
    UiHelper.createBackButton(this, goBack);
    UiHelper.bindBackKey(this, goBack);

    const roundName = tournament.roundNames?.[roundIndex] || '';
    this.add.text(400, 32, `WORLD CUP · ROUND ${roundIndex + 1}/5 · ${roundName}`, UiHelper.textStyle({
      fontSize: '20px',
      fontStyle: 'bold',
      color: UI_THEME.text.primary,
      stroke: '#1e3a8a',
      strokeThickness: 4
    })).setOrigin(0.5).setDepth(20);

    const coinPill = UiHelper.createCoinPill(this, 728, 32, `${this.save.coins}`, {
      width: 116,
      height: 34,
      originX: 1,
      depth: 20
    });
    if (data?.coinGain > 0) {
      UiHelper.popCoin(coinPill.coinIcon, { delay: 150, repeat: 1, lift: 2 });
      UiHelper.floatCoinGain(this, 592, 32, data.coinGain, 21);
    }
    UiHelper.createSoundToggle(this, 756, 32, 20);

    this.drawPodium();
    this.drawRoundHeaders();
    this.drawBracket();
    this.drawStatusLine();

    // Botões ilustrados (assets btn_upgrade / btn_next_match): mesma altura e alinhamento lado a lado
    UiHelper.createImageButton(this, 255, 552, 'btn_upgrade', () => {
      if (this._isTransitioning) return;
      UiHelper.navigateTo(this, 'TournamentScene');
    }, {
      height: 64,
      depth: 20
    });

    UiHelper.createImageButton(this, 545, 552, 'btn_next_match', () => {
      if (this._isTransitioning) return;
      // Data explícita: substitui uma config casual antiga que possa estar em settings.data
      UiHelper.navigateTo(this, 'ArenaScene', { isCasual: false });
    }, {
      height: 64,
      depth: 20
    });
  }

  // Troféu central num painel (substitui o troféu que estava embutido no antigo fundo)
  drawPodium() {
    UiHelper.drawRoundedPanel(this, 400, 176, 184, 160, {
      fill: UI_THEME.colors.bgInset,
      fillAlpha: 0.72,
      stroke: UI_THEME.colors.gold,
      strokeAlpha: 0.55,
      strokeWidth: 1.5,
      radius: 16,
      shadow: false,
      depth: 1
    });
    this.add.image(400, 156, 'trophy').setDisplaySize(92, 92).setDepth(2);
    this.add.text(400, 234, 'WORLD CUP', UiHelper.textStyle({
      fontSize: '10px',
      fontStyle: 'bold',
      color: UI_THEME.text.gold,
      stroke: '#020617',
      strokeThickness: 3,
      ...COMPACT_TEXT
    })).setOrigin(0.5).setDepth(2);
  }

  // Cabeçalhos das rondas sobre cada coluna (coordenadas-fonte convertidas com toX/toY)
  drawRoundHeaders() {
    const style = {
      fontSize: '10px',
      fontStyle: 'bold',
      color: UI_THEME.text.primary,
      stroke: '#020617',
      strokeThickness: 3,
      ...COMPACT_TEXT
    };
    const center = (col) => toX(col.x + col.w / 2);
    const headers = [
      ['ROUND OF 32', center(COLUMNS.L32), 99],
      ['ROUND OF 32', center(COLUMNS.R32), 99],
      ['ROUND OF 16', center(COLUMNS.L16), 136],
      ['ROUND OF 16', center(COLUMNS.R16), 136],
      ['QUARTERFINALS', center(COLUMNS.LQF), 212],
      ['QUARTERFINALS', center(COLUMNS.RQF), 212],
      ['SEMIFINALS', center(COLUMNS.LSF), 369],
      ['SEMIFINALS', center(COLUMNS.RSF), 369],
      ['FINAL', center(COLUMNS.FINAL), 430]
    ];
    headers.forEach(([label, x, srcY]) => {
      this.add.text(x, toY(srcY), label, UiHelper.textStyle(style)).setOrigin(0.5).setDepth(2);
    });
  }

  drawBracket() {
    const rounds = this.tournament.bracket.rounds || [];
    const currentRound = this.tournament.round;
    const currentMatches = rounds[currentRound]?.matches || [];
    const playerMatchIndex = currentMatches.findIndex((match) => match && (match.a === this.playerId || match.b === this.playerId));

    for (let r = 0; r < SLOTS.length; r += 1) {
      const matches = rounds[r]?.matches || [];
      SLOTS[r].forEach((slot) => {
        const match = matches[slot.matchIndex] || null;
        const highlight = r === currentRound && slot.matchIndex === playerMatchIndex;
        this.drawCard(slot, match ? [match.a, match.b] : [null, null], match, { highlight });
      });
    }
  }

  drawCard(slot, teamIds, match, options = {}) {
    const { highlight = false } = options;
    const hasTeams = teamIds.some(Boolean);
    const x = toX(slot.x);
    const y = toY(slot.top);
    const w = slot.w * S;
    const h = (slot.bottom - slot.top) * S;
    const radius = Math.min(6, h * 0.2);

    if (highlight) {
      const glow = this.add.graphics().setDepth(1);
      glow.lineStyle(4, UI_THEME.colors.gold, 0.5);
      glow.strokeRoundedRect(x - 1.5, y - 1.5, w + 3, h + 3, radius + 1.5);
      this.tweens.add({
        targets: glow,
        alpha: 0.2,
        duration: 700,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut'
      });
    }

    const card = this.add.graphics().setDepth(2);
    card.fillStyle(UI_THEME.colors.bgInset, 0.97);
    card.fillRoundedRect(x, y, w, h, radius);
    if (highlight) {
      card.lineStyle(2, UI_THEME.colors.gold, 1);
    } else if (hasTeams) {
      card.lineStyle(1, UI_THEME.colors.borderMuted, 0.95);
    } else {
      card.lineStyle(1, UI_THEME.colors.borderSubtle, 0.65);
    }
    card.strokeRoundedRect(x, y, w, h, radius);

    const rowCount = teamIds.length;
    const rowH = h / rowCount;
    if (rowCount > 1) {
      card.lineStyle(1, 0x1e293b, 0.95);
      card.lineBetween(x + 4, y + rowH, x + w - 4, y + rowH);
    }

    teamIds.forEach((countryId, index) => {
      this.drawTeamRow(x, y + rowH * index, w, rowH, countryId, match);
    });
  }

  drawTeamRow(x, top, w, rowH, countryId, match) {
    const cy = top + rowH / 2;
    const padX = 4;
    const ballSize = Math.min(rowH - 4, 15);
    const ballX = x + padX + ballSize / 2;
    const boxW = 14;
    const boxH = Math.min(rowH - 4, 13);
    const boxX = x + w - padX - boxW;
    const boxY = cy - boxH / 2;

    if (!countryId) {
      // Slot ainda sem equipa definida (rondas futuras)
      const placeholder = this.add.graphics().setDepth(3);
      placeholder.lineStyle(1.2, UI_THEME.colors.borderSubtle, 0.85);
      placeholder.strokeCircle(ballX, cy, Math.max(3, ballSize / 2 - 1.5));
      placeholder.lineStyle(1, UI_THEME.colors.borderSubtle, 0.55);
      placeholder.strokeRoundedRect(boxX, boxY, boxW, boxH, 3);
      return;
    }

    const country = COUNTRY_BY_ID[countryId];
    if (!country) return;
    const decided = Boolean(match?.winner);
    const isWinner = decided && match.winner === countryId;
    const isLoser = decided && !isWinner;
    const isPlayer = countryId === this.playerId;

    if (isPlayer) {
      const ring = this.add.graphics().setDepth(3);
      ring.lineStyle(1.5, isWinner ? UI_THEME.colors.primary : UI_THEME.colors.gold, 0.95);
      ring.strokeCircle(ballX, cy, ballSize / 2 + 1.4);
    }

    const ball = this.add.sprite(ballX, cy, `marble_${country.id}`).setDepth(4);
    ball.setDisplaySize(ballSize, ballSize);
    if (isLoser) ball.setAlpha(0.38);

    let textColor = UI_THEME.text.secondary;
    let textAlpha = 1;
    if (isWinner) {
      textColor = isPlayer ? UI_THEME.text.emerald : UI_THEME.text.primary;
    } else if (isLoser) {
      textColor = UI_THEME.text.dim;
      textAlpha = 0.75;
    } else if (isPlayer) {
      textColor = UI_THEME.text.gold;
    }

    this.add.text(x + padX + ballSize + 4, cy, COUNTRY_CODES[country.id] || country.name.slice(0, 3), UiHelper.textStyle({
      fontSize: '9px',
      fontStyle: 'bold',
      color: textColor,
      ...COMPACT_TEXT
    })).setOrigin(0, 0.5).setAlpha(textAlpha).setDepth(4);

    const box = this.add.graphics().setDepth(4);
    let symbol = '–';
    let symbolColor = UI_THEME.text.muted;
    if (isWinner) {
      box.fillStyle(UI_THEME.colors.primary, 1);
      box.lineStyle(1, 0xa7f3d0, 1);
      symbol = '✓';
      symbolColor = '#022c22';
    } else if (isLoser) {
      box.fillStyle(UI_THEME.colors.bgMain, 0.9);
      box.lineStyle(1, UI_THEME.colors.borderSubtle, 0.8);
      symbol = '✕';
      symbolColor = UI_THEME.text.dim;
    } else {
      box.fillStyle(UI_THEME.colors.bgPanelElevated, 0.95);
      box.lineStyle(1, UI_THEME.colors.borderSubtle, 0.85);
    }
    box.fillRoundedRect(boxX, boxY, boxW, boxH, 3);
    box.strokeRoundedRect(boxX, boxY, boxW, boxH, 3);

    this.add.text(boxX + boxW / 2, cy, symbol, UiHelper.textStyle({
      fontSize: '9px',
      fontStyle: 'bold',
      color: symbolColor,
      ...COMPACT_TEXT
    })).setOrigin(0.5).setDepth(5);
  }

  drawStatusLine() {
    const tournament = this.tournament;
    const roundNumber = tournament.round + 1;
    const roundName = tournament.roundNames?.[tournament.round] || '';
    const player = COUNTRY_BY_ID[tournament.playerId];
    const enemy = COUNTRY_BY_ID[tournament.opponents?.[tournament.round]];
    const finalMatch = tournament.bracket.rounds?.[4]?.matches?.[0];
    const champion = finalMatch?.winner ? COUNTRY_BY_ID[finalMatch.winner] : null;
    const label = champion
      ? `WORLD CHAMPION: ${champion.name}`
      : `ROUND ${roundNumber}/5 · ${roundName}  ·  NEXT MATCH: ${player.name} VS ${enemy.name}`;
    const statusText = this.add.text(400, 497, label, UiHelper.textStyle({
      fontSize: '12px',
      fontStyle: 'bold',
      color: UI_THEME.text.gold,
      stroke: '#020617',
      strokeThickness: 4
    })).setOrigin(0.5).setDepth(20);
    if (champion) {
      this.add.image(400 - statusText.width / 2 - 14, 497, 'trophy').setDisplaySize(20, 20).setDepth(20);
    }
  }
}
