// src/lib/searchTile/categorySymbols.ts
import { derived, get } from "svelte/store";
import type { Item } from "$lib/types/tradeItem";
import type { StaticCategory } from "$lib/types/statics";
import {
  currentLanguage,
  staticsPoe,
  staticsPoe2,
} from "$lib/trade/tradeStore";
import { resolveModKeyByName } from "$lib/trade/components/item/stats/modNameMaps";

export interface CategorySymbol {
  key: string;
  label: string;
  url: string;
}

type Sym = CategorySymbol & { test: (it: Item) => boolean };

const SYM = (name: string) => `/assets/icons/${name}.webp`;

const flag = (it: Item, k: string) =>
  Boolean(it.influences?.[k]) ||
  Boolean((it as unknown as Record<string, unknown>)[k]);

const POE1_SYMBOLS: Sym[] = [
  {
    key: "shaper",
    label: "Shaper",
    url: SYM("shaper-symbol"),
    test: (i) => flag(i, "shaper"),
  },
  {
    key: "elder",
    label: "Elder",
    url: SYM("elder-symbol"),
    test: (i) => flag(i, "elder"),
  },
  {
    key: "crusader",
    label: "Crusader",
    url: SYM("crusader-symbol"),
    test: (i) => flag(i, "crusader"),
  },
  {
    key: "redeemer",
    label: "Redeemer",
    url: SYM("redeemer-symbol"),
    test: (i) => flag(i, "redeemer"),
  },
  {
    key: "hunter",
    label: "Hunter",
    url: SYM("hunter-symbol"),
    test: (i) => flag(i, "hunter"),
  },
  {
    key: "warlord",
    label: "Warlord",
    url: SYM("warlord-symbol"),
    test: (i) => flag(i, "warlord"),
  },
  {
    key: "searing",
    label: "Searing Exarch",
    url: SYM("searing-symbol"),
    test: (i) => flag(i, "searing"),
  },
  {
    key: "tangled",
    label: "Eater of Worlds",
    url: SYM("tangled-symbol"),
    test: (i) => flag(i, "tangled"),
  },
  {
    key: "veiled",
    label: "Veiled",
    url: SYM("veiled-symbol"),
    test: (i) => Boolean(i.veiled),
  },
  {
    key: "fractured",
    label: "Fractured",
    url: SYM("fractured-symbol"),
    test: (i) => Boolean(i.fractured),
  },
  {
    key: "synthetic",
    label: "Synthesised",
    url: SYM("synthetic-symbol"),
    test: (i) => Boolean(i.synthesised),
  },
  {
    key: "replica",
    label: "Replica",
    url: SYM("experimented-symbol"),
    test: (i) => Boolean(i.replica),
  },
  {
    key: "memory",
    label: "Memory",
    url: SYM("memory-symbol"),
    test: (i) => Boolean(i.memoryItem),
  },
  {
    key: "breach",
    label: "Mutated",
    url: SYM("breach-symbol"),
    test: (i) => Boolean(i.mutated),
  },
  {
    key: "mrasping_mail",
    label: "Grasping_Mail",
    url: SYM("breach-symbol"),
    test: () => false,
  },
  {
    key: "vestigial",
    label: "Vestigial",
    url: SYM("vestigial-symbol"),
    test: (i) => Boolean(i.vestigial),
  },
  {
    key: "delve",
    label: "Delve",
    url: SYM("delve"),
    test: () => false,
  },
  {
    key: "incursion",
    label: "Incursion",
    url: SYM("incursion"),
    test: () => false,
  },
  {
    key: "infamous",
    label: "Infamous",
    url: SYM("infamous"),
    test: () => false,
  },
  {
    key: "hunted",
    label: "Hunted",
    url: SYM("hunted"),
    test: () => false,
  },
  {
    key: "recombinator",
    label: "Recombinator",
    url: SYM("recombinator"),
    test: () => false,
  },
  {
    key: "essence",
    label: "Essence",
    url: SYM("essence"),
    test: () => false,
  },
  {
    key: "crafted",
    label: "crafted",
    url: SYM("crafted"),
    test: () => false,
  },
  {
    key: "beastiary",
    label: "Beastiary",
    url: SYM("beastiary"),
    test: () => false,
  },
  {
    key: "synthesis",
    label: "Synthesis",
    url: SYM("synthesis"),
    test: () => false,
  },
  {
    key: "imbued",
    label: "Imbued",
    url: SYM("imbued"),
    test: () => false,
  },
  {
    key: "memory-strand",
    label: "Memory Strand",
    url: SYM("memory-icon"),
    test: () => false,
  },
  {
    key: "intangibility",
    label: "Intangibility",
    url: SYM("intangibility-icon"),
    test: () => false,
  },
  {
    key: "agility",
    label: "agility",
    url: SYM("agility"),
    test: () => false,
  },
  {
    key: "thaumaturgy",
    label: "thaumaturgy",
    url: SYM("thaumaturgy"),
    test: () => false,
  },
  {
    key: "engineering",
    label: "engineering",
    url: SYM("engineering"),
    test: () => false,
  },
  {
    key: "demolition",
    label: "demolition",
    url: SYM("demolition"),
    test: () => false,
  },
  {
    key: "lockpicking",
    label: "lockpicking",
    url: SYM("lockpicking"),
    test: () => false,
  },
  {
    key: "perception",
    label: "perception",
    url: SYM("perception"),
    test: () => false,
  },
  {
    key: "traps",
    label: "traps",
    url: SYM("traps"),
    test: () => false,
  },
  {
    key: "force",
    label: "force",
    url: SYM("force"),
    test: () => false,
  },
  {
    key: "deception",
    label: "deception",
    url: SYM("deception"),
    test: () => false,
  },
  {
    key: "ultimatum",
    label: "inscribed_ultimatum",
    url: SYM("inscribed_ultimatum"),
    test: () => false,
  },
  {
    key: "sanctum",
    label: "sanctum",
    url: SYM("sanctum"),
    test: () => false,
  },
  {
    key: "vaalgem",
    label: "vaalgem",
    url: SYM("vaalgem"),
    test: () => false,
  },
  {
    key: "rgem",
    label: "rgem",
    url: SYM("rgem"),
    test: () => false,
  },
  {
    key: "transgem",
    label: "transgem",
    url: SYM("transgem"),
    test: () => false,
  },
];

const POE2_SYMBOLS: Sym[] = [
  {
    key: "desecrated",
    label: "Desecrated",
    url: SYM("desecrated-symbol"),
    test: (i) => Boolean(i.desecrated),
  },
  {
    key: "forgemarked",
    label: "Forgemarked",
    url: SYM("forgemarked-symbol"),
    test: (i) => Boolean(i.forgemarked),
  },
  {
    key: "mutated",
    label: "Mutated",
    url: SYM("vaal-symbol"),
    test: (i) => Boolean(i.mutated),
  },
  {
    key: "thrud",
    label: "Thrud",
    url: SYM("thrud"),
    test: () => false,
  },
  {
    key: "vorana",
    label: "Vorana",
    url: SYM("vorana"),
    test: () => false,
  },
  {
    key: "kolr",
    label: "Kolr",
    url: SYM("kolr"),
    test: () => false,
  },
  {
    key: "katla",
    label: "Katla",
    url: SYM("katla"),
    test: () => false,
  },
  {
    key: "uthred",
    label: "Uhtred",
    url: SYM("uthred"),
    test: () => false,
  },
  {
    key: "medved",
    label: "Medved",
    url: SYM("medved"),
    test: () => false,
  },
  {
    key: "crafted",
    label: "crafted",
    url: SYM("crafted"),
    test: () => false,
  },
  {
    key: "breach",
    label: "Mutated",
    url: SYM("breach-symbol"),
    test: () => false,
  },
  {
    key: "otherworldly",
    label: "otherwordly",
    url: SYM("aliliath"),
    test: () => false,
  },
  {
    key: "abyss",
    label: "Desecrated",
    url: SYM("desecrated-symbol"),
    test: () => false,
  },
  {
    key: "inscribed_ultimatum2",
    label: "inscribed_ultimatum2",
    url: SYM("inscribed_ultimatum2"),
    test: () => false,
  },
  {
    key: "barya",
    label: "barya",
    url: SYM("barya"),
    test: () => false,
  },
  {
    key: "bloodmark",
    label: "bloodmark",
    url: SYM("forgemarked-symbol"),
    test: () => false,
  },
];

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

function resolveStaticImageUrl(img?: string | null): string | null {
  if (!img) return null;
  if (
    img.startsWith("http://") ||
    img.startsWith("https://") ||
    img.startsWith("data:") ||
    img.startsWith("blob:")
  ) {
    return img;
  }
  return `https://web.poecdn.com${img.startsWith("/") ? "" : "/"}${img}`;
}

function buildSymbolMap(
  baseSymbols: Sym[],
  staticStoreVal: unknown,
): Map<string, CategorySymbol> {
  const map = new Map<string, CategorySymbol>(
    baseSymbols.map(({ key, label, url }) => [key, { key, label, url }]),
  );

  const categories = extractStaticCategories(staticStoreVal);
  for (const category of categories) {
    if (!category?.entries) continue;

    for (const entry of category.entries) {
      if (!entry?.id) continue;
      const url = resolveStaticImageUrl(entry.image);
      if (!url) continue;

      const normalizedKey = entry.id.trim().toLowerCase();
      if (!map.has(normalizedKey)) {
        map.set(normalizedKey, {
          key: entry.id,
          label: entry.text || entry.id,
          url,
        });
      }
    }
  }

  return map;
}

const poe1SymbolByKeyStore = derived(staticsPoe, ($staticsPoe) =>
  buildSymbolMap(POE1_SYMBOLS, $staticsPoe),
);

const poe2SymbolByKeyStore = derived(staticsPoe2, ($staticsPoe2) =>
  buildSymbolMap(POE2_SYMBOLS, $staticsPoe2),
);

const POE1_FILTER_ID_TO_KEY: Record<string, string> = {
  //weapon
  weapon_filters: "whetstone",

  // armour
  armour_filters: "scrap",

  // socket
  socket_filters: "chrome",

  sockets: "jewellers",
  links: "fusing",

  // map
  map_filters: "map-tier-16",

  map_tier: "map-tier-16",
  map_blighted: "blighted-map-tier-16",
  map_uberblighted: "blight-ravaged-map-tier-16",
  map_completion_reward: "valdo-map",

  // heist
  heist_filters: "rogues-marker",

  heist_agility: "agility",
  heist_counter_thaumaturgy: "thaumaturgy",
  heist_engineering: "engineering",
  heist_demolition: "demolition",
  heist_lockpicking: "lockpicking",
  heist_perception: "perception",
  heist_trap_disarmament: "traps",
  heist_brute_force: "force",
  heist_deception: "deception",

  //sanctum
  sanctum_filters: "sanctum",

  //ultimatum
  ultimatum_filters: "ultimatum",

  // misc
  gem_level: "rgem",
  gem_transfigured: "transgem",
  gem_vaal: "vaalgem",

  identified: "wisdom",
  unidentified_tier: "wisdom",

  searing_item: "searing",
  tangled_item: "tangled",

  veiled: "veiled",
  fractured: "fractured",
  synthesised_item: "synthesis",
  replica: "replica",
  mutated: "breach",
  vestigial: "vestigial",
  crafted: "crafted",
  // vestigial: "beastiary",
  corrupted: "vaal",
  twice_corrupted: "vaal",
  gem_imbued: "imbued",
  mirrored: "mirror",
  memory_level: "memory-strand",
  intangibility: "intangibility",
  foreseeing: "hinekoras-lock",
};

const POE2_FILTER_ID_TO_KEY: Record<string, string> = {
  identified: "wisdom",
  unidentified_tier: "wisdom",
  veiled: "desecrated",
  fractured: "fracturing-orb",
  mutated: "vaal-cultivation-orb",

  crafted: "crafted",
  corrupted: "vaal",
  twice_corrupted: "vaal",
  mirrored: "mirror",
  map_tier: "waystone-15",
  foreseeing: "hinekoras-lock",
  sanctified: "omen-of-sanctification",

  gem_level: "uncut-skill-gem-20",
  gem_sockets: "perfect-jewellers-orb",
  sanctum_gold: "barya",
  rune_sockets: "artificers",
  total_augment_sockets: "artificers",
  ultimatum_hint: "inscribed_ultimatum2",

  cowardly: "cowardly-fate",
  victorious: "victorious-fate",
  deadly: "deadly-fate",
};

export function getModSymbolByName(
  name?: string | null,
  isPoe2: boolean = true,
  prop109?: string | null,
  hash?: string | null,
  lang: string = get(currentLanguage),
): CategorySymbol | null {
  if (!name) return null;
  const normalized = name.trim().toLowerCase();
  const key = resolveModKeyByName(normalized, isPoe2, lang, prop109, hash);
  if (!key) return null;
  const byKey = get(isPoe2 ? poe2SymbolByKeyStore : poe1SymbolByKeyStore);
  return byKey.get(key) ?? null;
}

export function getModSymbolByFilterID(
  filterId?: string | null,
  isPoe2: boolean = true,
): CategorySymbol | null {
  if (!filterId) return null;
  const normalized = filterId.trim().toLowerCase();
  const stripped = normalized.replace(/_(item|mod|mods)$/, "");
  const map = isPoe2 ? POE2_FILTER_ID_TO_KEY : POE1_FILTER_ID_TO_KEY;
  const byKey = get(isPoe2 ? poe2SymbolByKeyStore : poe1SymbolByKeyStore);

  const key = map[normalized] ?? map[stripped] ?? stripped;
  return byKey.get(key) ?? null;
}

export function getCategorySymbols(
  item: Item,
  isPoe2: boolean,
): CategorySymbol[] {
  return (isPoe2 ? POE2_SYMBOLS : POE1_SYMBOLS)
    .filter((s) => s.test(item))
    .map(({ key, label, url }) => ({ key, label, url }));
}
