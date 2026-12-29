import { COUNTRY_BY_ID } from '../config/countries.js';
import { BracketManager, ROUND_NAMES } from './BracketManager.js';

const SAVE_KEY = 'marble_wc_save_v1';
// Converte nomes de ronda antigos (PT) de saves existentes para os nomes em inglês
const LEGACY_ROUND_NAMES = { '16-AVOS': 'ROUND OF 32', OITAVOS: 'ROUND OF 16', QUARTOS: 'QUARTERFINALS', MEIAS: 'SEMIFINALS' };

const DEFAULT_SAVE = {
  coins: 100,
  worldCupsWon: 0,
  selectedCountryId: 'portugal',
  upgrades: {
    maxHp: 1,
    speed: 1,
    weaponTime: 1,
    damage: 1
  },
  tournament: null
};

export class StorageManager {
  static load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return structuredClone(DEFAULT_SAVE);
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return structuredClone(DEFAULT_SAVE);
      }
      const legacyCountryIds = {
        PT: 'portugal',
        BR: 'brasil',
        AR: 'argentina',
        DE: 'alemanha',
        FR: 'franca',
        ES: 'espanha',
        EN: 'inglaterra',
        IT: 'italia',
        NL: 'holanda',
        BE: 'belgica',
        HR: 'croacia',
        CH: 'suica',
        UY: 'uruguai',
        CO: 'colombia',
        MX: 'mexico',
        US: 'estados_unidos',
        JP: 'japao',
        KR: 'coreia_do_sul',
        MA: 'marrocos',
        SN: 'senegal',
        AU: 'australia',
        CA: 'canada',
        PL: 'polonia',
        DK: 'dinamarca',
        SE: 'suecia',
        RS: 'servia',
        CL: 'chile',
        CR: 'costa_rica',
        NG: 'nigeria',
        GH: 'gana',
        EG: 'egito',
        CM: 'camaroes'
      };
      const mappedSelectedCountryId = legacyCountryIds[parsed.selectedCountryId] || parsed.selectedCountryId;
      const selectedCountryId = COUNTRY_BY_ID[mappedSelectedCountryId]
        ? mappedSelectedCountryId
        : DEFAULT_SAVE.selectedCountryId;

      let tournament = null;
      if (parsed.tournament && typeof parsed.tournament === 'object') {
        const mappedPlayerId = legacyCountryIds[parsed.tournament.playerId] || parsed.tournament.playerId;
        const playerId = COUNTRY_BY_ID[mappedPlayerId] ? mappedPlayerId : selectedCountryId;
        const mappedOpponents = Array.isArray(parsed.tournament.opponents)
          ? parsed.tournament.opponents.map((id) => legacyCountryIds[id] || id)
          : [];
        // Apenas países válidos, diferentes do jogador e sem repetições
        const opponents = [];
        mappedOpponents.forEach((id) => {
          if (opponents.length < 5 && COUNTRY_BY_ID[id] && id !== playerId && !opponents.includes(id)) {
            opponents.push(id);
          }
        });
        const round = Number.isInteger(parsed.tournament.round) ? parsed.tournament.round : 0;
        const roundNames = Array.isArray(parsed.tournament.roundNames) &&
          parsed.tournament.roundNames.length === ROUND_NAMES.length &&
          parsed.tournament.roundNames.every((name) => typeof name === 'string' && name.length > 0)
          ? [...parsed.tournament.roundNames]
          : [...ROUND_NAMES];
        if (opponents.length === 5 && round >= 0 && round < opponents.length) {
          // Mantém a bracket guardada ou gera uma coerente com o estado (ex.: saves antigos)
          const bracket = BracketManager.normalizeBracket(parsed.tournament.bracket, playerId, opponents, round);
          // Objeto limpo: campos desconhecidos de saves adulterados não são propagados
          tournament = { round, playerId, opponents, roundNames: roundNames.map((name) => LEGACY_ROUND_NAMES[name] || name), bracket };
        }
      }

      const upgrades = { ...DEFAULT_SAVE.upgrades };
      Object.keys(upgrades).forEach((key) => {
        const parsedLevel = Math.floor(Number(parsed.upgrades?.[key]));
        if (Number.isFinite(parsedLevel)) upgrades[key] = Math.min(10, Math.max(1, parsedLevel));
      });
      const coins = Number.isFinite(Number(parsed.coins))
        ? Math.max(0, Math.floor(Number(parsed.coins)))
        : DEFAULT_SAVE.coins;
      const worldCupsWon = Number.isFinite(Number(parsed.worldCupsWon))
        ? Math.max(0, Math.floor(Number(parsed.worldCupsWon)))
        : DEFAULT_SAVE.worldCupsWon;

      // Save sanitizado: devolve apenas os campos conhecidos
      return {
        coins,
        worldCupsWon,
        selectedCountryId,
        upgrades,
        tournament
      };
    } catch (error) {
      console.warn('Não foi possível carregar o progresso.', error);
      return structuredClone(DEFAULT_SAVE);
    }
  }

  static save(data) {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch (error) {
      console.warn('Não foi possível guardar o progresso.', error);
    }
  }

  static getUpgradeCost(level) {
    return Math.floor(50 * Math.pow(1.4, level - 1));
  }

  static createTournament(playerId, countries) {
    const pool = countries.filter((country) => country.id !== playerId);
    const opponents = [];
    while (opponents.length < 5) {
      const index = Math.floor(Math.random() * pool.length);
      const [country] = pool.splice(index, 1);
      opponents.push(country.id);
    }
    return {
      round: 0,
      playerId,
      opponents,
      roundNames: [...ROUND_NAMES],
      bracket: BracketManager.createBracket(playerId, opponents, 0)
    };
  }

  // Derrota no Mundial: termina o run e limpa apenas o estado do torneio.
  // Mantém moedas, upgrades, país selecionado, Mundiais ganhos e definições globais.
  static failTournament(save) {
    if (!save) return;
    save.tournament = null;
    this.save(save);
  }

  static addCoins(save, amount) {
    save.coins += amount;
    this.save(save);
  }

  static buyUpgrade(save, key) {
    const level = save.upgrades[key];
    if (level >= 10) return false;
    const cost = this.getUpgradeCost(level);
    if (save.coins < cost) return false;
    save.coins -= cost;
    save.upgrades[key] += 1;
    this.save(save);
    return true;
  }
}
