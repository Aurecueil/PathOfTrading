import type { GemEntry, GemPerLevel, GemsMap } from "$lib/types/gems";
import type { Item, ItemProperty } from "$lib/types/tradeItem";

export interface ParsedGemRef {
  gemId: string;
  level: number;
}

export interface ResolvedGem {
  key: string;
  gemId: string;
  entry: GemEntry;
  level: number;
  displayName: string;
  candidateIconUrls: string[];
}

const REPOE_GEMS_BASE = "https://repoe-fork.github.io/Art/2DItems/Gems";

const IGNORED_SKILL_TYPES = new Set([
  "ProjectilesFromUser",
  "CanRapidFire",
  "AreaSpell",
  "InstantNoRepeatWhenHeld",
  "InstantShiftAttackForLeftMouse",
]);

/**
 * Parses keys like "SupportLifetap" (level 1) or "SupportFasterAttacks::20" (level 20).
 */
export function parseGemKey(rawKey: string): ParsedGemRef {
  const trimmed = rawKey.trim();
  const match = trimmed.match(/^(.+?)::(\d+)$/);
  if (match) {
    return {
      gemId: match[1].trim(),
      level: Math.max(1, parseInt(match[2], 10) || 1),
    };
  }
  return { gemId: trimmed, level: 1 };
}

export function getGemIconCandidates(gemId: string, gem: GemEntry): string[] {
  const urls = new Set<string>();
  const addFromToken = (token?: string) => {
    const clean = token?.trim();
    if (!clean) return;

    if (clean.startsWith("SupportGem")) {
      urls.add(`${REPOE_GEMS_BASE}/Support/${clean.slice(10)}.webp`);
    } else if (clean.startsWith("Support")) {
      urls.add(`${REPOE_GEMS_BASE}/Support/${clean.slice(7)}.webp`);
    } else if (clean.startsWith("SkillGemVaal")) {
      urls.add(`${REPOE_GEMS_BASE}/VaalGems/Vaal${clean.slice(12)}.webp`);
    } else if (clean.startsWith("Vaal")) {
      urls.add(`${REPOE_GEMS_BASE}/VaalGems/${clean}.webp`);
    } else if (clean.startsWith("SkillGem")) {
      urls.add(`${REPOE_GEMS_BASE}/${clean.slice(8)}.webp`);
    }
    urls.add(`${REPOE_GEMS_BASE}/${clean}.webp`);
  };

  addFromToken(gemId);
  addFromToken(gem.base_item?.id?.split("/").pop());

  return [...urls];
}

const processedIconCache = new Map<string, Promise<string | null>>();

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject();
    img.src = url;
  });
}

function compositeGemSprite(img: HTMLImageElement): string {
  const { naturalWidth: w, naturalHeight: h } = img;
  if (!w || !h || w < h * 2) return img.src;

  const canvas = document.createElement("canvas");
  canvas.width = h;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return img.src;

  ctx.drawImage(img, w - h, 0, h, h, 0, 0, h, h);
  ctx.drawImage(img, 0, 0, h, h, 0, 0, h, h);

  try {
    return canvas.toDataURL("image/png");
  } catch {
    return img.src;
  }
}

export function resolveGemIconSrc(
  resolved: ResolvedGem,
): Promise<string | null> {
  if (typeof window === "undefined") return Promise.resolve(null);

  const cacheKey = `${resolved.entry.is_support ? "s" : "a"}:${resolved.candidateIconUrls.join("|")}`;
  const cached = processedIconCache.get(cacheKey);
  if (cached) return cached;

  const task = (async () => {
    for (const url of resolved.candidateIconUrls) {
      try {
        const img = await loadImage(url);
        return resolved.entry.is_support ? url : compositeGemSprite(img);
      } catch {
        // try next URL
      }
    }
    return null;
  })();

  processedIconCache.set(cacheKey, task);
  return task;
}

function formatMsToSeconds(ms: number): string {
  const sec = ms >= 50 ? ms / 1000 : ms;
  return `${sec.toFixed(2)}s`;
}

function filterSkillTypes(types?: string[]): string[] {
  return (types ?? []).filter(
    (t) =>
      t && !t.toLowerCase().endsWith("able") && !IGNORED_SKILL_TYPES.has(t),
  );
}

function formatSupportTags(tags?: string[]): string[] {
  return (tags ?? [])
    .filter((t) => t && t !== "grants_active_skill")
    .map((t) =>
      t
        .split("_")
        .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
        .join(" "),
    );
}

function getGemLevelData(
  gem: GemEntry,
  requestedLevel: number,
): [GemPerLevel | undefined, number] {
  const entries = Object.entries(gem.per_level ?? {});
  if (entries.length === 0) return [undefined, requestedLevel];

  if (gem.per_level[String(requestedLevel)]) {
    return [gem.per_level[String(requestedLevel)], requestedLevel];
  }

  const sorted = entries
    .map(([k, v]) => [Number(k), v] as const)
    .filter(([lvl]) => Number.isFinite(lvl))
    .sort((a, b) => a[0] - b[0]);

  if (sorted.length === 0) {
    const [firstKey, firstVal] = entries[0];
    return [firstVal, Number(firstKey) || requestedLevel];
  }

  let chosen = sorted[0];
  for (const pair of sorted) {
    if (pair[0] <= requestedLevel) chosen = pair;
    else break;
  }
  return [chosen[1], chosen[0]];
}

function extractGemStatLines(gem: GemEntry, levelData?: GemPerLevel): string[] {
  const combined: Record<string, string> = {
    ...levelData?.stat_text,
    ...gem.static?.stat_text,
  };

  const rawValues: string[] = [];
  const seen = new Set<string>();

  for (const key of gem.tooltip_order ?? []) {
    if (combined[key]) {
      rawValues.push(combined[key]);
      seen.add(key);
    }
  }
  for (const [key, val] of Object.entries(combined)) {
    if (!seen.has(key) && val) rawValues.push(val);
  }

  return rawValues
    .flatMap((val) => String(val).split(/\r?\n/))
    .map((line) => line.trim())
    .filter(Boolean);
}

export function buildGemItem(resolved: ResolvedGem, iconSrc: string): Item {
  const { entry: gem, level, displayName } = resolved;
  const name =
    displayName ||
    gem.display_name ||
    gem.base_item?.display_name ||
    gem.active_skill?.display_name ||
    resolved.key;

  const description =
    gem.active_skill?.description || gem.support_gem?.support_text || "";

  const properties: ItemProperty[] = [];
  const [levelData, resolvedLevel] = getGemLevelData(gem, level);

  // Tags / Skill types (max 5 per line, matching MercenarySkills)
  const tagList = gem.is_support
    ? formatSupportTags(gem.tags)
    : filterSkillTypes(gem.active_skill?.types);

  if (tagList.length > 0) {
    const numGroups = Math.ceil(tagList.length / 5);
    const baseSize = Math.floor(tagList.length / numGroups);
    const remainder = tagList.length % numGroups;
    let idx = 0;

    for (let i = 0; i < numGroups; i++) {
      const size = baseSize + (i < remainder ? 1 : 0);
      properties.push({
        displayMode: 0,
        name: tagList.slice(idx, idx + size).join(", "),
        values: [],
      });
      idx += size;
    }
  }

  // Level
  const maxLevel = gem.base_item?.max_level;
  const levelStr =
    maxLevel && resolvedLevel >= maxLevel
      ? `${resolvedLevel} (Max)`
      : `${resolvedLevel}`;

  properties.push({
    displayMode: 0,
    name: "Level",
    values: [[levelStr, 0]],
  });

  const statSource = { ...gem.static, ...levelData };

  // Cost & Reservation Multiplier
  if (
    typeof statSource.cost_multiplier === "number" &&
    statSource.cost_multiplier !== 100
  ) {
    properties.push({
      displayMode: 0,
      name: "Cost & Reservation Multiplier",
      values: [[`${statSource.cost_multiplier}%`, 0]],
    });
  }

  // Reservations (life_percent only exists on gem.static.reservations)
  const res = {
    ...gem.static?.reservations,
    ...levelData?.reservations,
  };

  if (typeof res.mana_percent === "number" && res.mana_percent > 0) {
    properties.push({
      displayMode: 0,
      name: "Mana Reservation",
      values: [[`${res.mana_percent}%`, 0]],
    });
  }
  if (typeof res.life_percent === "number" && res.life_percent > 0) {
    properties.push({
      displayMode: 0,
      name: "Life Reservation",
      values: [[`${res.life_percent}%`, 0]],
    });
  }
  if (typeof res.mana_flat === "number" && res.mana_flat > 0) {
    properties.push({
      displayMode: 0,
      name: "Mana Reservation",
      values: [[String(res.mana_flat), 0]],
    });
  }

  // Costs
  if (statSource.costs) {
    for (const [resource, amount] of Object.entries(statSource.costs)) {
      if (typeof amount === "number" && amount > 0) {
        const isPct = resource.endsWith("Percent");
        properties.push({
          displayMode: 0,
          name: `${isPct ? resource.slice(0, -7) : resource} Cost`,
          values: [[isPct ? `${amount}%` : String(amount), 0]],
        });
      }
    }
  }

  // Cooldown Time & Stored Uses
  if (typeof statSource.cooldown === "number" && statSource.cooldown > 0) {
    const cdText =
      statSource.stored_uses && statSource.stored_uses > 1
        ? `${formatMsToSeconds(statSource.cooldown)} (${statSource.stored_uses} uses)`
        : formatMsToSeconds(statSource.cooldown);

    properties.push({
      displayMode: 0,
      name: "Cooldown Time",
      values: [[cdText, 0]],
    });
  }

  // Cast Time
  if (
    !gem.is_support &&
    typeof gem.cast_time === "number" &&
    gem.cast_time > 0
  ) {
    properties.push({
      displayMode: 0,
      name: "Cast Time",
      values: [[formatMsToSeconds(gem.cast_time), 0]],
    });
  }

  // Critical Strike Chance
  if (
    typeof gem.static?.crit_chance === "number" &&
    gem.static.crit_chance > 0
  ) {
    properties.push({
      displayMode: 0,
      name: "Critical Strike Chance",
      values: [[`${(gem.static.crit_chance / 100).toFixed(2)}%`, 0]],
    });
  }

  // Effectiveness of Added Damage
  if (typeof statSource.damage_effectiveness === "number") {
    properties.push({
      displayMode: 0,
      name: "Effectiveness of Added Damage",
      values: [[`${100 + statSource.damage_effectiveness}%`, 0]],
    });
  }

  // Attack Speed Multiplier
  if (typeof gem.static?.attack_speed_multiplier === "number") {
    properties.push({
      displayMode: 0,
      name: "Attack Speed",
      values: [[`${100 + gem.static.attack_speed_multiplier}% of Base`, 0]],
    });
  }

  // Attack Damage Multiplier
  if (typeof statSource.damage_multiplier === "number") {
    properties.push({
      displayMode: 0,
      name: "Attack Damage",
      values: [
        [
          `${(100 + statSource.damage_multiplier / 100).toFixed(1)}% of Base`,
          0,
        ],
      ],
    });
  }

  // Requirements
  const requirements: ItemProperty[] = [];
  const reqLevel = levelData?.required_level ?? gem.static?.required_level ?? 0;
  if (reqLevel > 0) {
    requirements.push({
      displayMode: 0,
      name: "Level",
      values: [[String(reqLevel), 0]],
    });
  }

  const statReqs =
    levelData?.stat_requirements ?? gem.static?.stat_requirements;
  if (statReqs) {
    for (const [stat, label] of [
      ["str", "Str"],
      ["dex", "Dex"],
      ["int", "Int"],
    ] as const) {
      const val = statReqs[stat];
      if (typeof val === "number" && val > 0) {
        requirements.push({
          displayMode: 1,
          name: label,
          values: [[String(val), 0]],
        });
      }
    }
  }

  return {
    baseType: name,
    descrText: "",
    frameType: 4,
    frameTypeId: "Gem",
    gemSkill: "",
    gemSockets: [],
    gemTabs: [
      {
        name: null,
        pages: [
          {
            skillName: name,
            stats: extractGemStatLines(gem, levelData),
            qualityStats: extractGemQualityStats(gem),
          },
        ],
      },
    ],
    explicitMods: [],
    h: 1,
    icon: iconSrc,
    identified: true,
    ilvl: 0,
    league: "",
    name: "",
    properties,
    realm: "poe",
    requirements,
    secDescrText: description,
    socketedItems: [],
    sockets: [],
    support: gem.is_support,
    typeLine: name,
    verified: true,
    w: 1,
  } as unknown as Item;
}

export function createGemResolver(rawGems: GemsMap) {
  const entries = Object.entries(rawGems || {});
  const loaded = entries.length > 0;

  type RecordEntry = { key: string; entry: GemEntry };
  const byId = new Map<string, RecordEntry>();
  const byName = new Map<string, RecordEntry>();

  const registerId = (id: string | undefined, rec: RecordEntry) => {
    if (!id) return;
    const lower = id.toLowerCase();
    if (!byId.has(lower)) byId.set(lower, rec);
  };

  const registerName = (name: string | undefined, rec: RecordEntry) => {
    if (!name) return;
    const lower = name.toLowerCase();
    if (!byName.has(lower)) byName.set(lower, rec);
  };

  for (const [key, entry] of entries) {
    if (!entry || entry.base_item?.release_state === "unreleased") continue;
    const rec = { key, entry };

    registerId(key, rec);
    registerId(entry.active_skill?.id, rec);

    const baseId = entry.base_item?.id;
    if (baseId) {
      registerId(baseId, rec);
      const shortBase = baseId.split("/").pop();
      if (shortBase) {
        registerId(shortBase, rec);
        if (shortBase.startsWith("SupportGem")) {
          registerId(`Support${shortBase.slice(10)}`, rec);
        } else if (shortBase.startsWith("SkillGemVaal")) {
          registerId(`Vaal${shortBase.slice(12)}`, rec);
        } else if (shortBase.startsWith("SkillGem")) {
          registerId(shortBase.slice(8), rec);
        }
      }
    }

    registerName(entry.display_name, rec);
    registerName(entry.base_item?.display_name, rec);
    registerName(entry.active_skill?.display_name, rec);
  }

  function resolve(rawKey: string, display?: string): ResolvedGem | null {
    if (!rawKey) return null;
    const { gemId, level } = parseGemKey(rawKey);
    const lowerKey = gemId.toLowerCase();
    const lowerDisplay = display?.toLowerCase();

    const found =
      byId.get(lowerKey) ??
      (lowerDisplay ? byId.get(lowerDisplay) : undefined) ??
      byName.get(lowerKey) ??
      (lowerDisplay ? byName.get(lowerDisplay) : undefined);

    if (!found) return null;

    const resolvedName =
      (display && display !== rawKey ? display : "") ||
      found.entry.display_name ||
      found.entry.base_item?.display_name ||
      found.entry.active_skill?.display_name ||
      gemId;

    return {
      key: found.key,
      gemId,
      entry: found.entry,
      level,
      displayName: resolvedName,
      candidateIconUrls: getGemIconCandidates(gemId, found.entry),
    };
  }

  return { loaded, resolve };
}
function formatQualityNumber(value: number): string {
  return String(Math.round(value * 10000) / 10000);
}

function extractGemQualityStats(gem: GemEntry): string[] {
  const qualityStats = gem.static?.quality_stats ?? [];
  const lines: string[] = [];

  for (const item of qualityStats) {
    if (!item?.stat) continue;

    const interpolated = item.stat.replace(/\{([^}]+)\}/g, (match, statKey) => {
      const perQualityRaw = item.stats?.[statKey];
      if (typeof perQualityRaw !== "number") return match;

      const minVal = perQualityRaw / 1000;
      const maxVal = (perQualityRaw * 20) / 1000;
      return `(${formatQualityNumber(minVal)}-${formatQualityNumber(maxVal)})`;
    });

    for (const line of interpolated.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (trimmed) lines.push(trimmed);
    }
  }

  return lines;
}
