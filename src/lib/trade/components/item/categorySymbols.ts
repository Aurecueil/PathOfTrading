// src/lib/searchTile/categorySymbols.ts
import type { Item } from "$lib/types/tradeItem";

export interface CategorySymbol {
  key: string;
  label: string;
  url: string;
}

type Sym = CategorySymbol & { test: (it: Item) => boolean };

const SYM = (name: string) => `/influence_icon/${name}.webp`;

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
    key: "identified",
    label: "Identified",
    url: SYM("scroll"),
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
    key: "corrupted",
    label: "Corrupted",
    url: SYM("vaal"),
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
    key: "mirrored",
    label: "Mirrored",
    url: SYM("mirrored"),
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
    key: "map",
    label: "Map",
    url: SYM("map"),
    test: () => false,
  },
  {
    key: "lock",
    label: "Forseeing",
    url: SYM("lock"),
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
    key: "blighted",
    label: "blighted",
    url: SYM("blighted"),
    test: () => false,
  },
  {
    key: "blightravaged",
    label: "blightravaged",
    url: SYM("blightravaged"),
    test: () => false,
  },
  {
    key: "valdo",
    label: "valdo",
    url: SYM("valdo"),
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
    key: "vaal",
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
    key: "map2",
    label: "Map2",
    url: SYM("map2"),
    test: () => false,
  },
  {
    key: "identified",
    label: "Identified",
    url: SYM("identified"),
    test: () => false,
  },
  {
    key: "crafted",
    label: "crafted",
    url: SYM("crafted"),
    test: () => false,
  },
  {
    key: "corrupted",
    label: "Corrupted",
    url: SYM("vaal"),
    test: () => false,
  },
  {
    key: "mirrored",
    label: "Mirrored",
    url: SYM("mirrored"),
    test: () => false,
  },
  {
    key: "fractured",
    label: "Fractured",
    url: SYM("fractured-symbol"),
    test: (i) => Boolean(i.fractured),
  },
  {
    key: "lock",
    label: "Forseeing",
    url: SYM("lock"),
    test: () => false,
  },
  {
    key: "cultivated",
    label: "cultivated",
    url: SYM("cultivated"),
    test: () => false,
  },
  {
    key: "sanct",
    label: "sanct",
    url: SYM("sanct"),
    test: () => false,
  },
];

const POE1_SYMBOL_BY_KEY = new Map<string, CategorySymbol>(
  POE1_SYMBOLS.map(({ key, label, url }) => [key, { key, label, url }]),
);

const POE2_SYMBOL_BY_KEY = new Map<string, CategorySymbol>(
  POE2_SYMBOLS.map(({ key, label, url }) => [key, { key, label, url }]),
);

const POE1_MOD_NAME_TO_KEY: Record<string, string> = {
  // shaper
  "the shaper's": "shaper",
  "elevated shaper's": "shaper",
  "of shaping": "shaper",
  "of elevated shaping": "shaper",

  // elder
  "the elder's": "elder",
  "elevated elder's": "elder",
  "of the elder": "elder",
  "of the elevated elder": "elder",

  // crusader
  "crusader's": "crusader",
  "elevated crusader's": "crusader",
  "of the crusade": "crusader",
  "of the elevated crusade": "crusader",

  // redeemer
  "redeemer's": "redeemer",
  "elevated redeemer's": "redeemer",
  "of redemption": "redeemer",
  "of elevated redemption": "redeemer",

  // hunter
  "hunter's": "hunter",
  "elevated hunter's": "hunter",
  "of the hunt": "hunter",
  "of the elevated hunt": "hunter",

  // warlord
  "warlord's": "warlord",
  "elevated warlord's": "warlord",
  "of the conquest": "warlord",
  "of the elevated conquest": "warlord",

  // delve
  subterranean: "delve",
  "of the underground": "delve",

  // incursion
  "guatelitzi's": "incursion",
  "of tacati": "incursion",

  // veiled
  chosen: "veiled",
  "of the order": "veiled",

  // infamous
  "of infamy": "infamous",

  // hunted
  "of haunting": "hunted",

  // recombinator
  "of the sentinel": "recombinator",

  // essence
  "of the essence": "essence",
};

const POE2_MOD_NAME_TO_KEY: Record<string, string> = {
  // thrud
  "thrud's": "thrud",
  "of destruction": "thrud",

  // vorana
  "vorana's": "vorana",
  "of the berserker": "vorana",

  // kolr
  "kolr's": "kolr",
  "of the hunt": "kolr",

  // katla
  "katla's": "katla",
  "of decay": "katla",

  // uthred
  "uhtred's": "uthred",
  "uthred's": "uthred",
  "of chronomancy": "uthred",

  // medved
  "medved's": "medved",
  "of the soul": "medved",
};
const POE1_FILTER_ID_TO_KEY: Record<string, string> = {
  identified: "identified",
  unidentified_tier: "identified",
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
  corrupted: "corrupted",
  twice_corrupted: "corrupted",
  gem_imbued: "imbued",
  mirrored: "mirrored",
  memory_level: "memory-strand",
  intangibility: "intangibility",
  map_tier: "map",
  foreseeing: "lock",

  heist_agility: "agility",
  heist_counter_thaumaturgy: "thaumaturgy",
  heist_engineering: "engineering",
  heist_demolition: "demolition",
  heist_lockpicking: "lockpicking",
  heist_perception: "perception",
  heist_trap_disarmament: "traps",
  heist_brute_force: "force",
  heist_deception: "deception",

  map_blighted: "blighted",
  map_uberblighted: "blightravaged",
  map_completion_reward: "valdo",
};

const POE2_FILTER_ID_TO_KEY: Record<string, string> = {
  identified: "identified",
  unidentified_tier: "identified",
  veiled: "desecrated",
  fractured: "fractured",
  mutated: "cultivated",

  crafted: "crafted",
  corrupted: "corrupted",
  twice_corrupted: "corrupted",
  mirrored: "mirrored",
  map_tier: "map2",
  foreseeing: "lock",
  sanctified: "sanct",
};
export function getModSymbolByName(
  name?: string | null,
  isPoe2: boolean = true,
): CategorySymbol | null {
  if (!name) return null;
  const normalized = name.trim().toLowerCase();
  const key = isPoe2
    ? POE2_MOD_NAME_TO_KEY[normalized]
    : POE1_MOD_NAME_TO_KEY[normalized];
  if (!key) return null;
  return (
    (isPoe2 ? POE2_SYMBOL_BY_KEY.get(key) : POE1_SYMBOL_BY_KEY.get(key)) ?? null
  );
}

export function getModSymbolByFilterID(
  filterId?: string | null,
  isPoe2: boolean = true,
): CategorySymbol | null {
  if (!filterId) return null;
  const normalized = filterId.trim().toLowerCase();
  const stripped = normalized.replace(/_(item|mod|mods)$/, "");
  const map = isPoe2 ? POE2_FILTER_ID_TO_KEY : POE1_FILTER_ID_TO_KEY;
  const byKey = isPoe2 ? POE2_SYMBOL_BY_KEY : POE1_SYMBOL_BY_KEY;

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
