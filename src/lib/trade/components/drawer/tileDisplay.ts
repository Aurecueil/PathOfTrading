import { get } from "svelte/store";
import type { TileDisplayOptions } from "$lib/types/types";
import type { StaticCategory } from "$lib/types/statics";
import { POE1_TARGETS, POE2_TARGETS } from "$lib/trade/pricing";
import { staticsPoe, staticsPoe2 } from "$lib/trade/tradeStore";

export const DEFAULT_CURRENCY = "chaos";
export const DEFAULT_SEARCH_ON_LOAD = true;

export const DEFAULT_DISPLAY_OPTIONS: TileDisplayOptions = {
  displayImplicitMods: true,
  displayExplicitMods: true,
  displayEnchantMods: true,
  displayRuneMods: true,
  displayScourgeMods: true,
  displayBondedMods: true,
  displayCrucibleMods: true,
  displayVeiledMods: true,
  displayPseudoMods: true,
};

export function normalizeDisplayOptions(
  src?: Partial<TileDisplayOptions> | null,
): TileDisplayOptions {
  const out: TileDisplayOptions = { ...DEFAULT_DISPLAY_OPTIONS };
  if (!src || typeof src !== "object") return out;
  for (const k of Object.keys(out) as (keyof TileDisplayOptions)[]) {
    const v = src[k];
    if (typeof v === "boolean") out[k] = v;
  }
  return out;
}

export function normalizeCurrency(v?: unknown): string {
  return typeof v === "string" && v.trim() ? v.trim() : DEFAULT_CURRENCY;
}

export function normalizeSearchOnLoad(v?: unknown): boolean {
  return typeof v === "boolean" ? v : DEFAULT_SEARCH_ON_LOAD;
}

/** One call that yields all three tile fields, valid even for old saves / share codes. */
export function normalizeTileExtras(
  src?: {
    displayOptions?: Partial<TileDisplayOptions> | null;
    currency?: string;
    searchOnLoad?: boolean;
  } | null,
) {
  return {
    displayOptions: normalizeDisplayOptions(src?.displayOptions),
    currency: normalizeCurrency(src?.currency),
    searchOnLoad: normalizeSearchOnLoad(src?.searchOnLoad),
  };
}

/** `key` matches the field name on the trade item JSON. */
export const MOD_DISPLAY_FIELDS: Array<{
  flag: keyof TileDisplayOptions;
  key: string;
  label: string;
  realm: "both" | "poe" | "poe2";
}> = [
  {
    flag: "displayImplicitMods",
    key: "implicitMods",
    label: "Implicit",
    realm: "both",
  },
  {
    flag: "displayExplicitMods",
    key: "explicitMods",
    label: "Explicit",
    realm: "both",
  },
  {
    flag: "displayEnchantMods",
    key: "enchantMods",
    label: "Enchant",
    realm: "both",
  },
  { flag: "displayRuneMods", key: "runeMods", label: "Rune", realm: "both" },
  {
    flag: "displayScourgeMods",
    key: "scourgeMods",
    label: "Scourge",
    realm: "poe",
  },
  {
    flag: "displayCrucibleMods",
    key: "crucibleMods",
    label: "Crucible",
    realm: "poe",
  },
  {
    flag: "displayBondedMods",
    key: "bondedMods",
    label: "Bonded",
    realm: "poe2",
  },
  {
    flag: "displayVeiledMods",
    key: "veiledMods",
    label: "Veiled",
    realm: "both",
  },
  {
    flag: "displayPseudoMods",
    key: "pseudoMods",
    label: "Pseudo",
    realm: "both",
  },
];

/** { implicitMods: true, explicitMods: false, ... } for SearchItemRow */
export function getModVisibility(
  opts?: Partial<TileDisplayOptions> | null,
): Record<string, boolean> {
  const n = normalizeDisplayOptions(opts);
  const out: Record<string, boolean> = {};
  for (const f of MOD_DISPLAY_FIELDS) out[f.key] = n[f.flag];
  return out;
}

export function getCurrencyIdsForRealm(realm: string): readonly string[] {
  return realm === "poe2" ? POE2_TARGETS : POE1_TARGETS;
}

export function isCurrencyValidForRealm(
  currency: string,
  realm: string,
): boolean {
  return getCurrencyIdsForRealm(realm).includes(currency);
}

function extractStaticCategories(storeVal: unknown): StaticCategory[] {
  if (!storeVal) return [];
  if (Array.isArray(storeVal)) return storeVal;
  if (
    typeof storeVal === "object" &&
    Array.isArray((storeVal as { result?: unknown }).result)
  ) {
    return (storeVal as { result: StaticCategory[] }).result;
  }
  return [];
}

/**
 * Resolves the localized currency name from `staticsPoe` / `staticsPoe2` based on `realm`.
 * Falls back to title-casing the ID if the catalog has not loaded yet.
 */
export function prettifyCurrencyId(id: string, realm: string = "pc"): string {
  if (!id) return "";

  const storeVal = realm === "poe2" ? get(staticsPoe2) : get(staticsPoe);
  const categories = extractStaticCategories(storeVal);

  if (categories.length > 0) {
    const prioritized = [...categories].sort((a, b) => {
      const aIsCurr = (a?.id || "").toLowerCase() === "currency" ? 0 : 1;
      const bIsCurr = (b?.id || "").toLowerCase() === "currency" ? 0 : 1;
      return aIsCurr - bIsCurr;
    });

    for (const cat of prioritized) {
      const match = cat?.entries?.find((e) => e.id === id);
      if (match?.text) return match.text;
    }
  }

  return id
    .split("-")
    .map((p) => (p ? p[0].toUpperCase() + p.slice(1) : p))
    .join(" ");
}
