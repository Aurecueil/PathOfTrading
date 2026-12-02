const SEP_BASE = "/assets/separators";
const P = (f: string) => `${SEP_BASE}/${f}.webp`;

const NORMAL = P("separator-normal");
const MAGIC = P("separator-magic");
const RARE = P("separator-rare");
const UNIQUE = P("separator-unique");
const RELIC = P("separator-relic");

interface Sep {
  url: string;
  height: number;
}

const SEPARATORS: Record<string, Sep> = {
  normal: { url: NORMAL, height: 8 },
  runicnormal: { url: NORMAL, height: 8 },
  magic: { url: MAGIC, height: 8 },
  runicmagic: { url: MAGIC, height: 8 },
  rare: { url: RARE, height: 8 },
  runicrare: { url: RARE, height: 8 },
  unique: { url: UNIQUE, height: 8 },
  runicunique: { url: UNIQUE, height: 8 },
  relic: { url: RELIC, height: 8 },
  foil: { url: RELIC, height: 8 },
  runicrelic: { url: RELIC, height: 8 },
  gem: { url: P("separator-gem"), height: 8 },
  currency: { url: P("separator-currency"), height: 8 },
  quest: { url: P("separator-quest"), height: 8 },
  prophecy: { url: P("separator-prophecy"), height: 8 },
  supporterfoil: { url: P("separator-supporter-foil"), height: 8 },
  necropolis: { url: P("necropolis-separator-necropolis"), height: 11 },
  breach: { url: P("breach-separator-breach"), height: 13 },
  breachskill: { url: P("breach-separator-breach"), height: 13 },
};

export function getSeparator(frameTypeId?: string | null): Sep {
  return (
    SEPARATORS[String(frameTypeId ?? "").toLowerCase()] ?? SEPARATORS.normal
  );
}

/** Inline CSS vars, set on the stats container; consumed by .section::before, .separator-line and PropertyLine */
export function separatorCssVars(frameTypeId?: string | null): string {
  const s = getSeparator(frameTypeId);
  return `--sep-img: url("${s.url}"); --sep-h: ${s.height}px`;
}
