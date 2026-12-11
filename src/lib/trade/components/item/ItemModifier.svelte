<!-- src/lib/trade/components/item/ItemModifier.svelte -->
<script lang="ts">
  import type {
    ItemMod,
    ItemModInfo,
    ItemModFlags,
  } from "$lib/types/tradeItem";
  import { displayTiers, displaySpecialModIcons } from "$lib/trade/tradeStore";
  import {
    getModSymbolByName,
    type CategorySymbol,
  } from "$lib/trade/components/item/categorySymbols";
  import KeywordText from "./stats/KeywordText.svelte";

  export let mod: string | ItemMod;
  export let category:
    | "enchant"
    | "implicit"
    | "rune"
    | "prefix"
    | "suffix"
    | "bonded"
    | "imbued"
    | "crucible"
    | "scourge"
    | "pseudo"
    | "generic" = "generic";
  export let realm: string = "poe";
  export let compact: boolean = false;
  export let prop109: string | undefined = undefined;

  let isHovered = false;
  let isWrapped = false;

  function trackWrap(node: HTMLElement, active: boolean) {
    let ro: ResizeObserver | null = null;

    const measure = () => {
      if (!active) {
        isWrapped = false;
        return;
      }
      const style = getComputedStyle(node);
      const lineHeight =
        parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.2 || 20;
      isWrapped = node.getBoundingClientRect().height > lineHeight * 1.35;
    };

    const setup = () => {
      ro?.disconnect();
      ro = null;
      if (!active) {
        isWrapped = false;
        return;
      }
      ro = new ResizeObserver(measure);
      ro.observe(node);
      measure();
    };

    setup();

    return {
      update(nextActive: boolean) {
        if (nextActive !== active) {
          active = nextActive;
          setup();
        } else {
          measure();
        }
      },
      destroy() {
        ro?.disconnect();
      },
    };
  }

  const normalizeNewlines = (s: string) => s.replace(/\r\n?/g, "\n");

  /**
- Bonded rune mods shown inline keep their prefix ("[ShamanOnlyMods|絆]",
- legacy "[Bonded]:" or "Bonded:") in gray; the rest uses the normal rune colour.
   */
  const BONDED_SPLIT_RE =
    /^\s*(\[ShamanOnlyMods\|[^\]]*\](?:\s*:)?)\s*([\s\S]*)$/i;

  function splitBondedPrefix(text: string): { prefix: string; rest: string } {
    if (category !== "rune") return { prefix: "", rest: text };
    const m = text.match(BONDED_SPLIT_RE);
    return m ? { prefix: m[1], rest: m[2] } : { prefix: "", rest: text };
  }

  // Nothing to reveal on hover: plain string, or an object with no sub-mods
  // (tier / range / level) and no flags (crafted, fractured, desecrated, vestigial, ...)
  $: descriptionOnly =
    typeof mod === "string" ||
    (!(mod.mods?.length ?? 0) && !Object.values(parsed.flags).some(Boolean));

  /**
- Injects `(min-max)` after numbers outside of `[keyword|label]` brackets,
- preserving all keyword brackets for `<KeywordText />`.
   */
  function buildHoveredDescription(
    rawText: string,
    subMods: ItemModInfo[],
  ): string {
    if (!subMods || subMods.length === 0 || !rawText) return rawText;

    const tokenRegex = /\[[^\]]+\]|[+-]?\d+(?:\.\d+)?%?/g;
    const allMatches = [...rawText.matchAll(tokenRegex)];
    const numberMatches = allMatches.filter((m) => !m[0].startsWith("["));
    const numCount = numberMatches.length;
    if (numCount === 0) return rawText;

    const allSubModsMatchCount =
      subMods.every((sm) => (sm.magnitudes?.length || 0) === numCount) &&
      subMods.some((sm) => (sm.magnitudes?.length || 0) > 0);

    const flatMagnitudes = subMods.flatMap((sm) => sm.magnitudes || []);
    if (flatMagnitudes.length === 0) return rawText;

    let matchIdx = 0;
    return rawText.replace(tokenRegex, (token) => {
      if (token.startsWith("[")) return token;

      let rangeParens = "";
      if (allSubModsMatchCount) {
        const parts = subMods
          .map((sm) => {
            const m = sm.magnitudes?.[matchIdx];
            if (!m) return null;
            return `${m.min}-${m.max}`;
          })
          .filter(Boolean);
        if (parts.length > 0) {
          rangeParens = `(${parts.join("+")})`;
        }
      } else if (numCount === 1 && flatMagnitudes.length > 1) {
        const parts = flatMagnitudes.map((m) => `${m.min}-${m.max}`);
        rangeParens = `(${parts.join("+")})`;
      } else {
        const m = flatMagnitudes[matchIdx];
        if (m) {
          rangeParens = `(${m.min}-${m.max})`;
        }
      }
      matchIdx++;
      return `${token}${rangeParens}`;
    });
  }

  interface TierPart {
    text: string;
    color: string;
  }

  function getTierColor(token: string, cat: string): string {
    if (cat === "scourge") return "var(--color-tier-scourge)";
    const upper = token.toUpperCase();
    if (upper.startsWith("P") || cat === "prefix")
      return "var(--color-tier-prefix)";
    if (upper.startsWith("S") || cat === "suffix")
      return "var(--color-tier-suffix)";
    if (upper.startsWith("R") || cat === "rune" || cat === "enchant")
      return "var(--color-tier-rune)";
    return "var(--color-tier-neutral)";
  }

  $: isPoe2 = realm?.toLowerCase() === "poe2";

  $: symbol = ((): CategorySymbol | null => {
    if (!$displaySpecialModIcons || typeof mod === "string") return null;

    for (const sm of mod.mods || []) {
      const found = getModSymbolByName(sm.name, isPoe2, prop109, mod.hash);
      if (found) return found;
    }
    return null;
  })();

  $: parsed = (() => {
    if (typeof mod === "string") {
      const { prefix, rest } = splitBondedPrefix(normalizeNewlines(mod));
      return {
        prefix,
        description: rest,
        hoveredDescription: rest,
        tierParts: [] as TierPart[],
        tierTitle: "",
        level: null as number | null,
        flags: {} as ItemModFlags,
        isImbued: category === "imbued",
      };
    }

    const subMods: ItemModInfo[] = mod.mods || [];
    const flags: ItemModFlags = {
      ...(mod.flags || {}),
      desecrated: Boolean(mod.flags?.desecrated) || mod.domain === "desecrated",
      forgemark: Boolean(mod.flags?.forgemark),
      forgemarked: Boolean(mod.flags?.forgemarked),
      vestigial: Boolean(mod.flags?.vestigial),
    };
    const isImbued = category === "imbued" || mod.domain === "imbued";

    // Split every tier string into tokens (no spaces, no "+" glue), then drop
    // every "M" (mutated) token so it can never be rendered.
    const rawTiers = subMods
      .flatMap((m) => (m.tier || "").split(/[^A-Za-z0-9]+/))
      .filter((t) => Boolean(t) && !/^M(?:\d+|utated)?$/i.test(t));

    const tierParts: TierPart[] = rawTiers.map((t) => ({
      text: t,
      color: getTierColor(t, category),
    }));

    if (tierParts.length === 0 && !flags.mutated && category === "rune") {
      tierParts.push({ text: "R", color: "var(--color-tier-rune)" });
    }

    const levels = subMods
      .map((m) => m.level)
      .filter((l): l is number => typeof l === "number" && l > 0);
    const level = levels.length > 0 ? Math.max(...levels) : null;
    const rawDesc = normalizeNewlines(mod.description || "");
    const split = splitBondedPrefix(rawDesc);
    const hovered = splitBondedPrefix(
      buildHoveredDescription(rawDesc, subMods),
    );

    return {
      prefix: split.prefix,
      description: split.rest,
      hoveredDescription: hovered.rest,
      tierParts,
      tierTitle: tierParts.map((p) => p.text).join("+"),
      level,
      flags,
      isImbued,
    };
  })();

  $: hasBadge =
    parsed.tierParts.length > 0 ||
    fallbackBadge !== null ||
    parsed.level !== null;

  $: fallbackBadge =
    parsed.flags.mutated || parsed.tierParts.length > 0
      ? null
      : parsed.flags.crafted
        ? { letter: "C", title: "Crafted", color: "var(--color-mod-crafted)" }
        : parsed.flags.desecrated
          ? {
              letter: "D",
              title: "Desecrated",
              color: "var(--color-mod-desecrated)",
            }
          : parsed.flags.fractured
            ? {
                letter: "F",
                title: "Fractured",
                color: "var(--color-mod-fractured)",
              }
            : null;
</script>

<!-- svelte-ignore a11y-no-static-element-interactions -->
<div
  class="mod-row {category}"
  class:hoverable={!descriptionOnly}
  class:compact
  class:is-wrapped={isWrapped}
  class:is-desecrated={parsed.flags.desecrated}
  class:is-forgemark={parsed.flags.forgemark}
  class:is-forgemarked={parsed.flags.forgemarked}
  class:is-crafted={parsed.flags.crafted}
  class:is-mutated={parsed.flags.mutated}
  class:is-fractured={parsed.flags.fractured}
  class:is-rareonly={parsed.flags.rareonly}
  class:is-vestigial={parsed.flags.vestigial}
  class:is-imbued={parsed.isImbued}
  class:poe2={isPoe2}
  style:--badge-count={parsed.tierParts.length > 0
    ? parsed.tierParts.length - 1
    : fallbackBadge
      ? 1
      : 0}
  on:mouseenter={() => {
    if (!descriptionOnly) isHovered = true;
  }}
  on:mouseleave={() => (isHovered = false)}
>
  <!-- left static slot: reserves room for all tiers -->
  <div class="side-slot" class:has-badge={hasBadge}>
    {#if (parsed.tierParts.length > 0 || fallbackBadge) && ($displayTiers || isHovered)}
      <div class="side-anchor left">
        {#if parsed.tierParts.length > 0}
          <span class="side-badge">
            {#each parsed.tierParts as part, pi}{#if pi > 0}<span
                  class="tier-plus"
                >
                  +
                </span>{/if}<span style="color:{part.color}">
                {part.text}
              </span>{/each}
          </span>
        {:else if fallbackBadge}
          <span class="side-badge" style="color:{fallbackBadge.color}">
            {fallbackBadge.letter}
          </span>
        {/if}
      </div>
    {/if}
  </div>

  <div class="fill"></div>

  {#if symbol?.url}
    <img
      class="mod-source-icon"
      src={symbol.url}
      alt={symbol.label}
      title={symbol.label}
    />
  {/if}

  <div class="mod-text-body" use:trackWrap={Boolean(symbol?.url)}>
    {#if parsed.prefix}<span class="bonded-prefix">
        <KeywordText text={parsed.prefix} />
      </span>&nbsp;{/if}<KeywordText
      text={isHovered ? parsed.hoveredDescription : parsed.description}
    />
  </div>

  {#if symbol?.url}
    <img
      class="mod-source-icon"
      src={symbol.url}
      alt={symbol.label}
      title={symbol.label}
    />
  {/if}

  <div class="fill"></div>

  <!-- right static slot: same width as the left one, keeps the text centered -->
  <div class="side-slot" class:has-badge={hasBadge}>
    {#if parsed.level !== null && ($displayTiers || isHovered)}
      <div class="side-anchor right">
        <span class="side-badge">{parsed.level}</span>
      </div>
    {/if}
  </div>
</div>

<style>
  .mod-row {
    --edge: 5px;
    --mod: var(--color-mod-default);
    position: relative;
    display: flex;
    align-items: center;
    width: 100%;
    min-height: 0;
    font-family: var(--font-styled);
    font-size: var(--font-size-xl);
    line-height: var(--leading-normal);
    padding: 1px 0;
    border-left: 2px solid transparent;
    border-right: 2px solid transparent;
    box-sizing: border-box;
    transition:
      background-color 0.12s ease,
      border-color 0.12s ease;
  }

  .mod-row.compact {
    min-height: 0;
    font-size: var(--font-size-xl);
  }

  .mod-row.is-forgemark {
    background:
      url("/assets/item/mod-decorator-forgemarked-left.webp") no-repeat center
        left / contain,
      url("/assets/item/mod-decorator-forgemarked-right.webp") no-repeat center
        right / contain;
  }

  .mod-row.is-forgemarked {
    background:
      url("/assets/item/mod-decorator-forgemarked-left.webp") no-repeat center
        left / contain,
      url("/assets/item/mod-decorator-forgemarked-right.webp") no-repeat center
        right / contain,
      url("/assets/item/mod-decorator-forgemarked.webp") no-repeat center center /
        contain;
  }
  .mod-row.hoverable:hover {
    background-color: color-mix(in srgb, var(--mod) 10%, transparent);
  }

  /* Both slots share one width, so the middle stays centered.
     Extra tiers widen both sides (left fits them, right mirrors it). */
  .side-slot {
    position: relative;
    flex: 0 0 auto;
    align-self: stretch;
    width: 0.5rem;
  }
  .side-slot.has-badge {
    width: calc(var(--edge) + 0.5em + (var(--badge-count, 0) * 1.2em));
  }

  .side-anchor {
    position: absolute;
    top: 50%;
    transform: translateY(-50%);
    display: flex;
    align-items: center;
    white-space: nowrap;
    flex-wrap: nowrap;
    flex-shrink: 0;
    width: max-content;
    z-index: 5;
  }
  .side-anchor.left {
    left: var(--edge);
  }
  .side-anchor.right {
    right: var(--edge);
  }

  /* Empty flexible space; may shrink to 0 */
  .fill {
    flex: 1 1 0;
    min-width: 0;
  }

  /* Text only wraps once both fills are 0 and it can't fit between the icons */
  .mod-text-body {
    flex: 0 1 auto;
    min-width: 0;
    color: var(--mod);
    text-align: center;
    word-break: break-word;
    font-variant-numeric: tabular-nums;
    white-space: pre-line;
  }

  .mod-source-icon {
    width: 1.1em;
    height: 1.1em;
    object-fit: contain;
    flex: 0 0 auto;
    margin: 0 0.2em;
    pointer-events: none;
    filter: drop-shadow(0 0 0.4px rgba(255, 255, 255, 1))
      drop-shadow(0 0 0.5px rgba(255, 255, 255, 0.6));
  }

  .mod-row.is-wrapped .mod-source-icon {
    width: calc(1.1em * 1.6);
    height: calc(1.1em * 1.6);
  }

  /* Gray "Bonded:" prefix on inline (non-collapsed) bonded rune mods */
  .bonded-prefix {
    color: var(--color-mod-bonded);
  }

  /* ---- Category colours & sizes ---- */
  .mod-row.rune {
    --mod: var(--color-mod-rune);
    font-size: var(--font-size-lg);
  }
  .mod-row.rune.compact {
    font-size: var(--font-size-lg);
  }

  .mod-row.enchant {
    --mod: var(--color-mod-enchant);
    font-size: var(--font-size-xl);
  }
  .mod-row.enchant.compact {
    font-size: var(--font-size-xl);
  }

  .mod-row.bonded {
    --mod: var(--color-mod-bonded);
    font-size: var(--font-size-lg);
  }
  .mod-row.bonded.compact {
    font-size: var(--font-size-lg);
  }

  .implicit,
  .prefix,
  .suffix,
  .generic {
    --mod: var(--color-mod-default);
  }
  .imbued,
  .mod-row.is-imbued {
    --mod: var(--color-mod-imbued);
  }
  .crucible {
    --mod: var(--color-mod-crucible);
  }
  .scourge {
    --mod: var(--color-mod-scourge);
  }
  .pseudo {
    --mod: var(--color-mod-pseudo);
  }

  /* ---- Special states ---- */
  /* Desecrated: green vertical edge lines + abyss decorator graphic */
  .mod-row.is-desecrated {
    --mod: var(--color-mod-desecrated);
    border-left-color: color-mix(in srgb, var(--mod) 85%, transparent);
    border-right-color: color-mix(in srgb, var(--mod) 85%, transparent);
    background-image: url("/assets/item/mod-decorator-abyss.webp");
    background-size: 100% 100%;
    background-position: center;
    background-repeat: no-repeat;
  }

  .mod-row.is-desecrated .mod-text-body {
    color: var(--mod);
  }

  .mod-row.is-crafted {
    --mod: var(--color-mod-crafted);
    border-left-color: color-mix(
      in srgb,
      var(--color-mod-crafted) 85%,
      transparent
    );
    border-right-color: color-mix(
      in srgb,
      var(--color-mod-crafted) 85%,
      transparent
    );
    background: linear-gradient(
      90deg,
      color-mix(in srgb, var(--color-mod-crafted) 14%, transparent) 0%,
      transparent 35%,
      transparent 65%,
      color-mix(in srgb, var(--color-mod-crafted) 14%, transparent) 100%
    );
  }
  .mod-row.is-crafted:hover {
    background: color-mix(in srgb, var(--color-mod-crafted) 14%, transparent);
  }

  .mod-row.is-mutated {
    --mod: var(--color-mod-mutated);
    border-left-color: color-mix(in srgb, var(--mod) 85%, transparent);
    border-right-color: color-mix(in srgb, var(--mod) 85%, transparent);
    background: linear-gradient(
      90deg,
      color-mix(in srgb, var(--mod) 18%, transparent) 0%,
      transparent 35%,
      transparent 65%,
      color-mix(in srgb, var(--mod) 18%, transparent) 100%
    );
  }
  .mod-row.is-mutated.poe2 {
    --mod: var(--color-mod-mutated-poe2);
  }
  .mod-row.is-mutated:hover {
    background: color-mix(in srgb, var(--mod) 18%, transparent);
  }

  /* Vestigial font color */
  .mod-row.is-vestigial {
    --mod: var(--color-mod-vestigial);
  }
  .mod-row.is-vestigial .mod-text-body {
    color: var(--mod);
  }

  /* Fractured font color only (no border) and overrides all other font colors */
  .mod-row.is-fractured {
    --mod: var(--color-mod-fractured);
  }
  /* Fractured font color only (no border) and overrides all other font colors */
  .mod-row.is-fractured .mod-text-body {
    color: var(--color-mod-fractured) !important;
  }

  .mod-row.is-rareonly {
    --mod: var(--color-mod-rareonly);
  }
  .mod-row.is-rareonly .mod-text-body {
    color: var(--mod) !important;
  }

  /* ---- Badges (plain text, same font size as modifier) ---- */
  .side-badge {
    display: inline-flex;
    flex-wrap: nowrap;
    width: max-content;
    align-items: center;
    justify-content: center;
    padding: 0;
    box-sizing: border-box;
    font-family: inherit;
    font-size: inherit;
    line-height: inherit;
    font-variant-numeric: tabular-nums;
    text-align: center;
    white-space: nowrap;
    letter-spacing: 0;
    word-spacing: 0;
    color: var(--color-tier-neutral);
    background: none;
    border: none;
  }

  .tier-plus {
    color: var(--color-tier-neutral);
  }
</style>
