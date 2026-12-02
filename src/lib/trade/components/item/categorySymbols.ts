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

export function getCategorySymbols(
  item: Item,
  isPoe2: boolean,
): CategorySymbol[] {
  return (isPoe2 ? POE2_SYMBOLS : POE1_SYMBOLS)
    .filter((s) => s.test(item))
    .map(({ key, label, url }) => ({ key, label, url }));
}
