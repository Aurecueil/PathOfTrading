// src/lib/trade/components/item/stats/propertyColors.ts
// Resolves the numeric "value type" (2nd tuple element of ItemProperty.values)
// into a CSS colour. FILL IN the maps below; unknown indexes fall back to DEFAULT.

export const DEFAULT_PROPERTY_COLOR = "#7f7f7f";

// PoE1 value types (placeholder values - adjust freely)
const POE1_COLORS: Record<number, string> = {
  0: "#ffffff", // --colour-value-default
  1: "#8888ff", // --colour-augmented
  2: "#d20000", // --colour-unmet
  3: "#ffffff", // --colour-physical-damage
  4: "#960000", // --colour-fire-damage
  5: "#366492", // --colour-cold-damage
  6: "#ffd700", // --colour-lightning-damage
  7: "#d02090", // --colour-chaos-damage
  10: "#af6025", // --colour-unique
  15: "#5a5a5a", // --colour-unreachable
  18: "#aa9e82", // --colour-currency
  19: "#ffffff", // --colour-reward-quantity
  20: "#0ebaff", // --colour-divination
  21: "#b5a890", // --colour-sanctum-boon
  22: "#a06dca", // --colour-sanctum-curse
  23: "#ab8bad", // --colour-sanctum-pact
  24: "#7f7f7f", // --colour-grey
  30: "#db9832", // --colour-deepwater-special-area
};

const fake: Record<number, string> = {
  17: "#b4b4ff", // --colour-crafted
  18: "#ff6f26", // --colour-scourged
  19: "#ff7339", // --colour-crucible-mod
  20: "#a29162", // --colour-sanctified
  22: "#c8c8c8", // --colour-rarity-normal
  23: "#ffff77", // --colour-rarity-rare
  24: "#8888ff", // --colour-rarity-magic
  25: "#1ba29b", // --colour-rarity-gem
  26: "#aa9e82", // --colour-rarity-currency
  27: "#af6025", // --colour-rarity-unique
  28: "#4ae63a", // --colour-rarity-quest
  29: "#b54bff", // --colour-rarity-prophecy
  30: "#82ad6a", // --colour-rarity-relic
  31: "#dbcfad", // --colour-rarity-necropolis
  32: "#a3849a", // --colour-rarity-breach-gem
  33: "#baac85", // --colour-rarity-sentinel
};
// PoE2 value types (placeholder values - adjust freely)
const POE2_COLORS: Record<number, string> = {
  // in case poe2 uses different mapping some day
};

export function resolvePropertyColor(
  index: number,
  isPoe2: boolean = false,
): string {
  // const map = isPoe2 ? POE2_COLORS : POE1_COLORS;
  return POE1_COLORS[index] ?? DEFAULT_PROPERTY_COLOR;
}
