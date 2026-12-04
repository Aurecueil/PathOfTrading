import type {
  ItemMod,
  ItemProperty,
  TradeFetchResult,
} from "$lib/types/tradeItem";
import { propertyType } from "$lib/types/propertyTypeMap";

// Reverse map: sort key (e.g. "ev") -> property type id (e.g. 17)
const sortKeyToPropertyType = new Map<string, number>();
for (const [typeId, key] of propertyType.entries()) {
  if (key) sortKeyToPropertyType.set(key, typeId);
}

/** Strip PoE rich-text tags like "[VaalImpurityOfLightning::25|Vaal Impurity of Lightning]" -> "Vaal Impurity of Lightning" */
function stripPoeMarkup(text: string): string {
  return text.replace(/\[(?:[^|\]]*\|)?([^\]]+)\]/g, "$1");
}

/** Parse a numeric value from a mod description (averages "X to Y" ranges). */
function parseModValue(mod: unknown): number | null {
  if (typeof mod === "number") return Number.isFinite(mod) ? mod : null;

  if (mod && typeof mod === "object") {
    const itemMod = mod as ItemMod;
    if (typeof itemMod.description === "string") {
      const parsed = parseDescriptionNumber(itemMod.description);
      if (parsed !== null) return parsed;
    }

    // Fallback to magnitudes if description had no numbers
    const mags = itemMod.mods?.flatMap((m) => m.magnitudes ?? []) ?? [];
    if (mags.length > 0) {
      const avg =
        mags.reduce((sum, m) => sum + (Number(m.min) + Number(m.max)) / 2, 0) /
        mags.length;
      return Number.isFinite(avg) ? avg : null;
    }
    return null;
  }

  if (typeof mod === "string") {
    return parseDescriptionNumber(mod);
  }

  return null;
}

function parseDescriptionNumber(raw: string): number | null {
  const clean = stripPoeMarkup(raw);

  // Replace "29 to 44" / "29-44" ranges with their average first
  const withAvgRanges = clean.replace(
    /([+-]?\d+(?:\.\d+)?)\s*(?:to|-)\s*([+-]?\d+(?:\.\d+)?)/gi,
    (_, a, b) => String((Number(a) + Number(b)) / 2),
  );

  const matches = withAvgRanges.match(/[+-]?\d+(?:\.\d+)?/g);
  if (!matches || matches.length === 0) return null;

  const nums = matches.map(Number).filter(Number.isFinite);
  if (nums.length === 0) return null;

  // If multiple separate numbers remain (e.g. multi-element damage), sum them; otherwise return the single value
  return nums.length === 1 ? nums[0] : nums.reduce((a, b) => a + b, 0);
}

/** Parse a numeric value from an ItemProperty's values array (e.g. [["64", 0]] or [["12-24", 4], ["30-50", 5]]). */
function parsePropertyValue(prop: ItemProperty): number | null {
  if (typeof prop.progress === "number") return prop.progress;
  if (!Array.isArray(prop.values) || prop.values.length === 0) return null;

  let total = 0;
  let found = false;

  for (const tuple of prop.values) {
    const raw = Array.isArray(tuple) ? tuple[0] : null;
    if (typeof raw !== "string") continue;

    const clean = stripPoeMarkup(raw).trim();

    // Progress format like "1234/5678"
    const fracMatch = clean.match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/);
    if (fracMatch) {
      const denom = Number(fracMatch[2]);
      return denom > 0 ? Number(fracMatch[1]) / denom : 0;
    }

    // Damage range format like "45-82" or "45 to 82"
    const rangeMatch = clean.match(
      /^([+-]?\d+(?:\.\d+)?)\s*(?:-|to)\s*([+-]?\d+(?:\.\d+)?)$/i,
    );
    if (rangeMatch) {
      total += (Number(rangeMatch[1]) + Number(rangeMatch[2])) / 2;
      found = true;
      continue;
    }

    const numMatch = clean.match(/[+-]?\d+(?:\.\d+)?/);
    if (numMatch) {
      total += Number(numMatch[0]);
      found = true;
    }
  }

  return found && Number.isFinite(total) ? total : null;
}

function stripStatPrefix(hash: string): string {
  return hash.startsWith("stat.") ? hash.slice(5) : hash;
}

function bareStatId(hash: string): string {
  const noStat = stripStatPrefix(hash);
  const dot = noStat.indexOf(".");
  return dot !== -1 ? noStat.slice(dot + 1) : noStat;
}

export function extractSortValue(
  entry: TradeFetchResult | null,
  payload: any,
): number | string | null {
  if (!entry) return null;

  const sortObj = payload?.sort;
  const field =
    sortObj && typeof sortObj === "object"
      ? Object.keys(sortObj)[0] || "price"
      : "price";

  const listing: any = entry.listing;
  const item: any = entry.item;

  // 1. Property sort via propertyTypeMap (e.g. "ev" -> type 17 -> properties[].values[0][0])
  const propTypeId = sortKeyToPropertyType.get(field);
  if (propTypeId !== undefined) {
    const propLists = [
      item?.properties,
      item?.additionalProperties,
      item?.notableProperties,
    ];
    for (const props of propLists) {
      if (!Array.isArray(props)) continue;
      const prop = props.find((p: ItemProperty) => p?.type === propTypeId);
      if (prop) {
        const val = parsePropertyValue(prop);
        if (val !== null) return val;
      }
    }
  }

  // 2. Direct listing / extended / item fields (e.g. "indexed", "dps", "pdps", "edps", "ward", "ilvl")
  if (listing && field in listing && listing[field] != null) {
    return listing[field];
  }
  if (
    item?.extended &&
    field in item.extended &&
    item.extended[field] != null
  ) {
    return item.extended[field];
  }
  if (item && field in item && item[field] != null) {
    return item[field];
  }
  if ((entry as any)[field] !== undefined) {
    return (entry as any)[field];
  }

  // 3. Mod / stat / effect sort (e.g. "stat.explicit.stat_3964634628", "stat.explicit.effect_3460970428")
  const wantedFull = stripStatPrefix(field);
  const wantedBare = bareStatId(field);

  const modLists = [
    item?.pseudoMods,
    item?.implicitMods,
    item?.explicitMods,
    item?.fracturedMods,
    item?.craftedMods,
    item?.synthesisedMods,
    item?.enchantMods,
    item?.runeMods,
    item?.scourgeMods,
    item?.bondedMods,
    item?.crucibleMods,
    item?.veiledMods,
  ];

  let fallbackMod: ItemMod | null = null;
  for (const list of modLists) {
    if (!Array.isArray(list)) continue;
    for (const m of list) {
      if (!m || typeof m !== "object" || typeof m.hash !== "string") continue;
      const hFull = stripStatPrefix(m.hash);
      if (hFull === wantedFull) {
        return parseModValue(m);
      }
      if (!fallbackMod && bareStatId(m.hash) === wantedBare) {
        fallbackMod = m;
      }
    }
  }

  if (fallbackMod) {
    return parseModValue(fallbackMod);
  }

  return null;
}
