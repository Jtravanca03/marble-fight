import { COUNTRIES, COUNTRY_BY_ID } from '../config/countries.js';

export const ROUND_NAMES = ['ROUND OF 32', 'ROUND OF 16', 'QUARTERFINALS', 'SEMIFINALS', 'FINAL'];
// Número de partidas por ronda: 32 -> 16 -> 8 -> 4 -> 2 seleções
export const ROUND_MATCH_COUNTS = [16, 8, 4, 2, 1];
// Posições (folhas) dos adversários do jogador nas 5 rondas: 1, 2, 4, 8 e 16.
// Garante que cada adversário só cruza com o jogador na ronda certa.
const OPPONENT_SEED_POSITIONS = [1, 2, 4, 8, 16];

export class BracketManager {
  static hashString(text) {
    let hash = 2166136261;
    for (let i = 0; i < text.length; i += 1) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
  }

  // PRNG determinístico (mulberry32): a mesma seleção gera sempre a mesma bracket
  static createSeededRandom(seed) {
    let state = seed >>> 0;
    return () => {
      state = (state + 0x6D2B79F5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  static pickWinner(a, b, roundIndex, matchIndex) {
    const hash = this.hashString(`${a}|${b}|${roundIndex}|${matchIndex}`);
    return hash % 2 === 0 ? a : b;
  }

  static createBracket(playerId, opponents, currentRound = 0) {
    const safeOpponents = [];
    (opponents || []).forEach((id) => {
      if (safeOpponents.length < 5 && COUNTRY_BY_ID[id] && id !== playerId && !safeOpponents.includes(id)) {
        safeOpponents.push(id);
      }
    });
    const used = new Set([playerId, ...safeOpponents]);
    const pool = COUNTRIES.map((country) => country.id).filter((id) => !used.has(id));

    const random = this.createSeededRandom(this.hashString([playerId, ...safeOpponents].join('|')));
    for (let i = pool.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    while (safeOpponents.length < 5 && pool.length > 0) {
      safeOpponents.push(pool.pop());
    }

    const seeds = new Array(32).fill(null);
    seeds[0] = playerId;
    OPPONENT_SEED_POSITIONS.forEach((position, index) => {
      seeds[position] = safeOpponents[index];
    });
    let poolIndex = 0;
    for (let i = 0; i < seeds.length; i += 1) {
      if (!seeds[i]) {
        seeds[i] = pool[poolIndex];
        poolIndex += 1;
      }
    }

    const bracket = {
      seeds,
      rounds: ROUND_NAMES.map((name) => ({ name, matches: [] }))
    };
    for (let i = 0; i < ROUND_MATCH_COUNTS[0]; i += 1) {
      bracket.rounds[0].matches.push({ a: seeds[i * 2], b: seeds[i * 2 + 1], winner: null });
    }

    const safeCurrentRound = Number.isInteger(currentRound) ? Math.min(4, Math.max(0, currentRound)) : 0;
    for (let r = 0; r < safeCurrentRound; r += 1) {
      this.resolveRound(bracket, r, playerId, safeOpponents);
    }
    return bracket;
  }

  // Resolve todas as partidas de uma ronda: o jogador vence a sua; os adversários
  // futuros (opponents[k], k > ronda) também avançam para o cruzar com o jogador na ronda certa.
  static resolveRound(bracket, roundIndex, playerId, opponents = []) {
    const round = bracket?.rounds?.[roundIndex];
    if (!round || !Array.isArray(round.matches) || round.matches.length === 0) return null;

    const forced = new Set((opponents || []).filter((id, index) => index > roundIndex && id));
    round.matches.forEach((match, matchIndex) => {
      if (!match || !match.a || !match.b) return;
      if (match.a === playerId || match.b === playerId) {
        match.winner = playerId;
        return;
      }
      if (forced.has(match.a)) {
        match.winner = match.a;
        return;
      }
      if (forced.has(match.b)) {
        match.winner = match.b;
        return;
      }
      if (!match.winner) {
        match.winner = this.pickWinner(match.a, match.b, roundIndex, matchIndex);
      }
    });

    this.fillNextRound(bracket, roundIndex);
    return round.matches;
  }

  static fillNextRound(bracket, roundIndex) {
    const round = bracket?.rounds?.[roundIndex];
    const next = bracket?.rounds?.[roundIndex + 1];
    if (!round || !next || !round.matches.every((match) => match && match.winner)) return;
    const nextCount = ROUND_MATCH_COUNTS[roundIndex + 1];
    if (next.matches.length === nextCount) return;

    const nextMatches = [];
    for (let i = 0; i < round.matches.length; i += 2) {
      nextMatches.push({
        a: round.matches[i].winner,
        b: round.matches[i + 1].winner,
        winner: null
      });
    }
    next.matches = nextMatches;
  }

  // Chamado quando o jogador vence a ronda atual (tournament.round ainda não avançou)
  static recordPlayerWin(tournament) {
    if (!tournament || !COUNTRY_BY_ID[tournament.playerId]) return null;
    const roundIndex = tournament.round;
    if (!Number.isInteger(roundIndex) || roundIndex < 0 || roundIndex > 4) return null;
    if (!this.isValidBracket(tournament.bracket)) {
      tournament.bracket = this.createBracket(tournament.playerId, tournament.opponents, roundIndex);
    }
    return this.resolveRound(tournament.bracket, roundIndex, tournament.playerId, tournament.opponents || []);
  }

  static isValidBracket(bracket) {
    if (!bracket || !Array.isArray(bracket.seeds) || bracket.seeds.length !== 32) return false;
    if (!Array.isArray(bracket.rounds) || bracket.rounds.length !== ROUND_MATCH_COUNTS.length) return false;
    const uniqueSeeds = new Set(bracket.seeds);
    if (uniqueSeeds.size !== 32) return false;
    for (let i = 0; i < bracket.seeds.length; i += 1) {
      if (!COUNTRY_BY_ID[bracket.seeds[i]]) return false;
    }
    for (let r = 0; r < bracket.rounds.length; r += 1) {
      const round = bracket.rounds[r];
      if (!round || !Array.isArray(round.matches)) return false;
      if (round.matches.length !== 0 && round.matches.length !== ROUND_MATCH_COUNTS[r]) return false;
      for (let m = 0; m < round.matches.length; m += 1) {
        const match = round.matches[m];
        if (!match || !COUNTRY_BY_ID[match.a] || !COUNTRY_BY_ID[match.b] || match.a === match.b) return false;
        if (match.winner != null && match.winner !== match.a && match.winner !== match.b) return false;
      }
    }
    return bracket.rounds[0].matches.length === ROUND_MATCH_COUNTS[0];
  }

  // Usa a bracket guardada se for válida e coerente com o torneio; senão gera uma
  // compatível com o estado atual (ex.: saves antigos sem bracket).
  static normalizeBracket(bracket, playerId, opponents, currentRound = 0) {
    const safeRound = Number.isInteger(currentRound) ? Math.min(4, Math.max(0, currentRound)) : 0;
    if (this.isValidBracket(bracket) && bracket.seeds[0] === playerId) {
      const list = opponents || [];
      let coherent = true;
      for (let i = 0; i < 5; i += 1) {
        if (list[i] && bracket.seeds[OPPONENT_SEED_POSITIONS[i]] !== list[i]) {
          coherent = false;
          break;
        }
      }
      for (let r = 0; coherent && r <= safeRound; r += 1) {
        if (bracket.rounds[r].matches.length !== ROUND_MATCH_COUNTS[r]) coherent = false;
      }
      if (coherent) return bracket;
    }
    return this.createBracket(playerId, opponents, safeRound);
  }
}
