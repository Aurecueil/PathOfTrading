// src/lib/searchTile/modNameMaps.ts
export type SupportedLang =
  | "EN"
  | "FR"
  | "DE"
  | "JP"
  | "BR"
  | "RU"
  | "ES"
  | "TH";

export type ModNameMap = Record<string, string>;

export const POE1_MOD_NAME_TO_KEY_BY_LANG: Record<SupportedLang, ModNameMap> = {
  EN: {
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

    "xoph's": "mrasping_mail",
    "of xoph": "mrasping_mail",
    "tul's": "mrasping_mail",
    "of tul": "mrasping_mail",
    "esh's": "mrasping_mail",
    "of esh": "mrasping_mail",
    "uul-netol's": "mrasping_mail",
    "of uul-netol": "mrasping_mail",
    "chayula's": "mrasping_mail",
    "of chayula": "mrasping_mail",
  },
  FR: {},
  DE: {},
  JP: {},
  BR: {},
  RU: {},
  ES: {},
  TH: {},
};

export const POE2_MOD_NAME_TO_KEY_BY_LANG: Record<SupportedLang, ModNameMap> = {
  EN: {
    // otherworldly
    "tul's": "otherworldly",
    "uul-netol's": "otherworldly",
    "of xoph": "otherworldly",
    "of esh": "otherworldly",
    "of amplification": "otherworldly",

    // abyss
    "amanamu's": "abyss",
    "kurgal's": "abyss",
    "ulaman's": "abyss",
    "of amanamu": "abyss",
    "of kurgal": "abyss",
    "of ulaman": "abyss",
    abyssal: "abyss",
    // "of consumption": "abyss",  // map desecrated that could be overlapping with other mods
    // "of cycling": "abyss",
    // "of deceleration": "abyss",
    // "of retribution": "abyss",
    // "of siphoning": "abyss",
    // "of union": "abyss",
    lightless: "abyss",
    "of the abyss": "abyss",

    // kolr
    "kolr's": "kolr",
    "of the hunt": "kolr",

    // thrud
    "thrud's": "thrud",
    "of destruction": "thrud",

    // vorana
    "vorana's": "vorana",
    "of the berserker": "vorana",

    // katla
    "katla's": "katla",
    "of decay": "katla",

    // uthred
    "of chronomancy": "uthred",
    "uhtred's": "uthred",

    // medved
    "medved's": "medved",
    "of the soul": "medved",

    // bloodmarked
    "of blood": "bloodmark",
  },
  FR: {},
  DE: {},
  JP: {},
  BR: {},
  RU: {},
  ES: {},
  TH: {},
};

export const POE2_RING_MOD_NAME_TO_KEY_BY_LANG: Record<
  SupportedLang,
  ModNameMap
> = {
  EN: {
    // otherworldly
    "of amplification": "otherworldly",
    dedicated: "otherworldly",
    "of multitudes": "otherworldly",
    scratching: "otherworldly",
    contaminating: "otherworldly",
    "of punctuality": "otherworldly",
    "of invigoration": "otherworldly",
    "of the cabal": "otherworldly",
    "storm chaser's": "otherworldly",
    "fire breather's": "otherworldly",
    "tempest rider's": "otherworldly",
    "soul stealer's": "otherworldly",
    burdensome: "otherworldly",
    "of drenching": "otherworldly",
    "of vastness": "otherworldly",
    "of lancing": "otherworldly",

    // tree-minion
    "hustler's": "breach",
    "conniver's": "breach",
    "schemer's": "breach",
    "plotter's": "breach",
    "conspirator's": "breach",
    "exploiter's": "breach",
    "manipulator's": "breach",
    "puppeteer's": "breach",
    "of numbness": "breach",
    "of dullness": "breach",
    "of desensitisation": "breach",
    "of conditioning": "breach",
    "of acclimatisation": "breach",
    "of adaptation": "breach",
    "of guidance": "breach",
    "of direction": "breach",
    "of management": "breach",
    "of control": "breach",
    "of pricking": "breach",
    "of stinging": "breach",
    "of gouging": "breach",
    "of puncturing": "breach",
    "of lacinating": "breach",
    "of piercing": "breach",
    "of quashing": "breach",
    "of purging": "breach",
    "of elimination": "breach",
    "of devastation": "breach",
    "of eradication": "breach",
    "of extinction": "breach",
    bearing: "breach",
    bracing: "breach",
    toughening: "breach",
    reinforcing: "breach",
    bolstering: "breach",
    fortifying: "breach",

    // tree-caster
    "of excitement": "breach",
    "of joy": "breach",
    "of elation": "breach",
    "of bliss": "breach",
    "of euphoria": "breach",
    "of nirvana": "breach",
    "apprentice's": "breach",
    "adept's": "breach",
    "scholar's": "breach",
    "professor's": "breach",
    "occultist's": "breach",
    "incanter's": "breach",
    glyphic: "breach",
    runic: "breach",
    thoughtful: "breach",
    considerate: "breach",
    prudent: "breach",
    astute: "breach",
    sagacious: "breach",
    calculating: "breach",
    eager: "breach",
    enthusiastic: "breach",
    spirited: "breach",
    passionate: "breach",
    "of menace": "breach",
    "of havoc": "breach",
    "of disaster": "breach",
    "of calamity": "breach",
    "of ruin": "breach",
    "of unmaking": "breach",
    "of ire": "breach",
    "of anger": "breach",
    "of rage": "breach",
    "of fury": "breach",
    "of ferocity": "breach",
    "of destruction": "breach",
    hexing: "breach",
    condemning: "breach",
    maledicting: "breach",
    dooming: "breach",
    "of jordan": "breach",
    "of analysis": "breach",
    "of experimentation": "breach",
    "of understanding": "breach",
    "of receiving": "breach",
    "of collecting": "breach",
    "of amassing": "breach",
    "of absorbing": "breach",
    "of engulfing": "breach",
  },
  FR: {},
  DE: {},
  JP: {},
  BR: {},
  RU: {},
  ES: {},
  TH: {},
};

export const POE2_BELT_MOD_NAME_TO_KEY_BY_LANG: Record<
  SupportedLang,
  ModNameMap
> = {
  EN: {
    // otherworldly
    "of scattering": "otherworldly",
    "of expectation": "otherworldly",
    erupting: "otherworldly",

    glacial: "otherworldly",
    unshackling: "otherworldly",
    "of reverberation": "otherworldly",
    "of imbuing": "otherworldly",
    "of exertion": "otherworldly",
    "of unending": "otherworldly",
    "instructor's": "otherworldly",
    monstrous: "otherworldly",
    "underling's": "otherworldly",
    "of coherence": "otherworldly",
    "of ravaging": "otherworldly",
    "of binding": "otherworldly",

    // tree-minion
    "of persuasion": "breach",
    "of pressure": "breach",
    "of coercion": "breach",
    "of compulsion": "breach",
    bearing: "breach",
    bracing: "breach",
    toughening: "breach",
    reinforcing: "breach",
    bolstering: "breach",
    fortifying: "breach",
    stirring: "breach",
    rousing: "breach",
    waking: "breach",
    restless: "breach",
    "guide's": "breach",
    "lookout's": "breach",
    "watcher's": "breach",
    "sentry's": "breach",
    "shepherd's": "breach",
    "custodian's": "breach",
    "of the taskmaster": "breach",
    "of the despot": "breach",
    "of clutching": "breach",
    "of grasping": "breach",
    "of gripping": "breach",
    "of snaring": "breach",
    "of grappling": "breach",
    "of seizing": "breach",
    "of tradition": "breach",
    "of observance": "breach",
    "of the rite": "breach",
    "of ceremony": "breach",
    "of liturgy": "breach",
    "of scurrying": "breach",
    "of bustling": "breach",
    "of trampling": "breach",
    "of storming": "breach",
    "of stampeding": "breach",

    // tree-caster
    shining: "breach",
    glimmering: "breach",
    glittering: "breach",
    glowing: "breach",
    radiating: "breach",
    pulsing: "breach",
    blazing: "breach",
    dazzling: "breach",
    scintillating: "breach",
    incandescent: "breach",
    "of excitement": "breach",
    "of joy": "breach",
    "of elation": "breach",
    "of bliss": "breach",
    "of euphoria": "breach",
    "of nirvana": "breach",
    activating: "breach",
    stimulating: "breach",
    awakening: "breach",
    elevating: "breach",
    exhilarating: "breach",
    taxing: "breach",
    draining: "breach",
    exhausting: "breach",
    enervating: "breach",
    "of accumulation": "breach",
    "of proliferation": "breach",
    "of expansion": "breach",
    "of magnification": "breach",
    "of multiplication": "breach",
    "of hurrying": "breach",
    "of quickening": "breach",
    "of hastening": "breach",
    "of accelerating": "breach",
    imagninative: "breach",
    inventive: "breach",
    pioneering: "breach",
    trailblazing: "breach",
    ingenious: "breach",
  },
  FR: {},
  DE: {},
  JP: {},
  BR: {},
  RU: {},
  ES: {},
  TH: {},
};

export const POE2_BELT_MOD_HASH_TO_KEY: Record<string, string> = {
  "stat.desecrated.stat_797289402": "otherworldly",
  "stat.crafted.stat_797289402": "otherworldly",

  "stat.explicit.stat_1014398896": "breach",
  "stat.fractured.stat_1014398896": "breach",
};

const RING_PROP_NAMES = new Set(["ring"]);
const BELT_PROP_NAMES = new Set(["belt", "ベルト"]);

function lookupInTable(
  table: Record<SupportedLang, ModNameMap>,
  normalizedName: string,
  code: SupportedLang,
): string | undefined {
  return table[code]?.[normalizedName] ?? table.EN[normalizedName];
}

export function resolveModKeyByName(
  normalizedName: string,
  isPoe2: boolean,
  lang: string,
  prop109?: string | null,
  hash?: string | null,
): string | undefined {
  const code = (lang.trim().toUpperCase() || "EN") as SupportedLang;

  if (!isPoe2) {
    return lookupInTable(POE1_MOD_NAME_TO_KEY_BY_LANG, normalizedName, code);
  }

  const baseMatch = lookupInTable(
    POE2_MOD_NAME_TO_KEY_BY_LANG,
    normalizedName,
    code,
  );
  if (baseMatch) return baseMatch;

  if (!prop109) return undefined;
  const prop = prop109.trim().toLowerCase();

  if (RING_PROP_NAMES.has(prop)) {
    return lookupInTable(
      POE2_RING_MOD_NAME_TO_KEY_BY_LANG,
      normalizedName,
      code,
    );
  }

  if (BELT_PROP_NAMES.has(prop)) {
    const beltMatch = lookupInTable(
      POE2_BELT_MOD_NAME_TO_KEY_BY_LANG,
      normalizedName,
      code,
    );
    if (beltMatch) return beltMatch;

    return hash
      ? POE2_BELT_MOD_HASH_TO_KEY[hash.trim().toLowerCase()]
      : undefined;
  }

  return undefined;
}
