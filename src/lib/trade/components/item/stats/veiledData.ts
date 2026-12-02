// src/lib/trade/components/item/stats/veiledData.ts
const VEILED_BASE = "/assets/veiled";

export const VEILED_POE1: Record<string, string> = {
  prefix01: `${VEILED_BASE}/prefix_01a.webp`,
  prefix02: `${VEILED_BASE}/prefix_02a.webp`,
  prefix03: `${VEILED_BASE}/prefix_03a.webp`,
  prefix04: `${VEILED_BASE}/prefix_04a.webp`,
  prefix05: `${VEILED_BASE}/prefix_05a.webp`,
  prefix06: `${VEILED_BASE}/prefix_06a.webp`,
  suffix01: `${VEILED_BASE}/suffix_01a.webp`,
  suffix02: `${VEILED_BASE}/suffix_02a.webp`,
  suffix03: `${VEILED_BASE}/suffix_03a.webp`,
  suffix04: `${VEILED_BASE}/suffix_04a.webp`,
  suffix05: `${VEILED_BASE}/suffix_05a.webp`,
  suffix06: `${VEILED_BASE}/suffix_06a.webp`,
};

export const VEILED_POE2: Record<string, { url: string; wide: boolean }> = {
  prefix01: { url: `${VEILED_BASE}/prefix2_01.webp`, wide: false },
  prefix02: { url: `${VEILED_BASE}/prefix2_02.webp`, wide: false },
  prefix03: { url: `${VEILED_BASE}/prefix2_03.webp`, wide: false },
  prefix04: { url: `${VEILED_BASE}/prefix2_04.webp`, wide: true },
  prefix05: { url: `${VEILED_BASE}/prefix2_05.webp`, wide: true },
  prefix06: { url: `${VEILED_BASE}/prefix2_06.webp`, wide: true },
  suffix01: { url: `${VEILED_BASE}/suffix2_01.webp`, wide: false },
  suffix02: { url: `${VEILED_BASE}/suffix2_02.webp`, wide: false },
  suffix03: { url: `${VEILED_BASE}/suffix2_03.webp`, wide: false },
  suffix04: { url: `${VEILED_BASE}/suffix2_04.webp`, wide: true },
  suffix05: { url: `${VEILED_BASE}/suffix2_05.webp`, wide: true },
  suffix06: { url: `${VEILED_BASE}/suffix2_06.webp`, wide: true },
};
