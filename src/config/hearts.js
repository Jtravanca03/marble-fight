// Sistema de vida em corações (estilo Minecraft)
// Base: 5 corações. Cada nível do upgrade Vida Máx adiciona +1 coração
// (nível 1 = 5 corações; nível 10 = 14 corações).
export const BASE_MAX_HEARTS = 5;
export const MAX_HP_UPGRADE_LEVEL = 10;
export const HALF_HEART = 0.5;

// Arredonda qualquer valor de vida/dano/cura ao meio coração mais próximo
export const roundToHalf = (value) => Math.round((Number(value) || 0) * 2) / 2;

// Nível do upgrade (1..10) -> total de corações (5..14)
export const getMaxHearts = (hpUpgradeLevel = 1) => {
  const level = Math.max(1, Math.min(MAX_HP_UPGRADE_LEVEL, Math.floor(Number(hpUpgradeLevel)) || 1));
  return BASE_MAX_HEARTS + (level - 1);
};

// Texto curto para dano/cura em corações: 1 -> "1", 0.5 -> "0.5", 1.5 -> "1.5"
export const formatHearts = (value) => {
  const rounded = roundToHalf(value);
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
};
