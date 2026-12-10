<script context="module" lang="ts">
  import { derived } from "svelte/store";
  import { keywords, gems, type KeywordEntry } from "$lib/trade/tradeStore";
  import {
    createGemResolver,
    buildGemItem,
    resolveGemIconSrc,
    type ResolvedGem,
  } from "./gemTooltipHelper";

  const keywordLookup = derived(keywords, ($kw) => {
    const raw = $kw || {};
    const entries = Object.entries(raw);
    const loaded = entries.length > 0;
    const lowerMap = new Map<string, KeywordEntry>();
    for (const [k, v] of entries) {
      lowerMap.set(k.toLowerCase(), v);
    }

    function resolve(key: string, display: string): KeywordEntry | null {
      if (!key) return null;
      const direct =
        raw[key] ??
        lowerMap.get(key.toLowerCase()) ??
        raw[display] ??
        lowerMap.get(display.toLowerCase());

      if (direct && (direct.term || direct.definition)) {
        return {
          term: direct.term || display,
          definition: direct.definition || "",
        };
      }
      return null;
    }

    return { loaded, resolve };
  });

  const gemLookup = derived(gems, ($gems) => createGemResolver($gems));
</script>

<script lang="ts">
  import { getContext } from "svelte";
  import type { Item } from "$lib/types/tradeItem";
  import { showTooltips } from "$lib/trade/tradeStore";
  import StatColorText from "$lib/trade/components/drawer/StatColorText.svelte";
  import KeywordTooltip from "./KeywordTooltip.svelte";
  import { parseKeywordSegments } from "./statsUtils";

  export let text: string = "";
  export let useColorCoding: boolean = false;
  export let depth: number = 0;

  const itemTooltip = getContext<
    { open: (item: Item, rect: DOMRect) => void; close: () => void } | undefined
  >("itemTooltip");

  let resolvedIcons: Record<string, string | null> = {};
  let hoveredGem: { gem: ResolvedGem; rect: DOMRect } | null = null;

  function gemCacheId(gem: ResolvedGem): string {
    return `${gem.key}::${gem.gemId}`;
  }

  function ensureGemIcon(gem: ResolvedGem) {
    const id = gemCacheId(gem);
    if (id in resolvedIcons) return;
    resolvedIcons[id] = null;
    resolveGemIconSrc(gem).then((src) => {
      resolvedIcons = { ...resolvedIcons, [id]: src };
      if (hoveredGem && gemCacheId(hoveredGem.gem) === id) {
        itemTooltip?.open(buildGemItem(gem, src ?? ""), hoveredGem.rect);
      }
    });
  }

  $: gemsLoaded = $gemLookup.loaded;
  $: keywordsLoaded = $keywordLookup.loaded;
  $: allLoaded = gemsLoaded && keywordsLoaded;

  $: resolvedSegments = parseKeywordSegments(text).map((seg) => {
    if (seg.type !== "keyword") return seg;

    const gem = $gemLookup.resolve(seg.key, seg.display);
    const entry =
      gem || !gemsLoaded ? null : $keywordLookup.resolve(seg.key, seg.display);

    return { ...seg, gem, entry };
  });

  $: for (const seg of resolvedSegments) {
    if (seg.type === "keyword" && seg.gem) {
      ensureGemIcon(seg.gem);
    }
  }

  let hoveredKeyword: {
    key: string;
    display: string;
    x: number;
    y: number;
  } | null = null;

  let isHoveringKeyword = false;
  let isPinned = false;

  $: activeKeywordTip = (() => {
    if (!$showTooltips || !hoveredKeyword || !allLoaded) return null;
    const entry = $keywordLookup.resolve(
      hoveredKeyword.key,
      hoveredKeyword.display,
    );
    if (!entry) return null;

    return {
      term: entry.term,
      definition: entry.definition,
      x: hoveredKeyword.x,
      y: hoveredKeyword.y,
    };
  })();

  $: if (!$showTooltips) {
    if (hoveredGem) {
      hoveredGem = null;
      itemTooltip?.close();
    }
    if (hoveredKeyword) {
      hoveredKeyword = null;
      isPinned = false;
      isHoveringKeyword = false;
    }
  }

  function handleEnter(
    e: MouseEvent,
    key: string,
    display: string,
    gem: ResolvedGem | null,
    entry: KeywordEntry | null,
  ) {
    if (!$showTooltips) return;

    if (gem) {
      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const iconSrc = resolvedIcons[gemCacheId(gem)] ?? "";
      hoveredGem = { gem, rect };
      itemTooltip?.open(buildGemItem(gem, iconSrc), rect);
      return;
    }

    if (allLoaded && !entry) return;

    isHoveringKeyword = true;
    hoveredKeyword = { key, display, x: e.clientX, y: e.clientY };
  }

  function handleLeave(gem: ResolvedGem | null) {
    if (gem) {
      hoveredGem = null;
      itemTooltip?.close();
      return;
    }

    isHoveringKeyword = false;
    if (!isPinned) hoveredKeyword = null;
  }

  function handleKeyDown(e: KeyboardEvent) {
    if (e.key === "Alt" && !e.repeat && activeKeywordTip) {
      isPinned = true;
    }
  }

  function handleKeyUp(e: KeyboardEvent) {
    if (e.key === "Alt" && isPinned) {
      isPinned = false;
      if (!isHoveringKeyword) hoveredKeyword = null;
    }
  }

  function handleWindowBlur() {
    if (isPinned) {
      isPinned = false;
      if (!isHoveringKeyword) hoveredKeyword = null;
    }
  }
</script>

<svelte:window
  on:keydown={handleKeyDown}
  on:keyup={handleKeyUp}
  on:blur={handleWindowBlur}
/>

{#each resolvedSegments as seg}
  {#if seg.type === "keyword"}
    {@const gemIconSrc = seg.gem ? resolvedIcons[gemCacheId(seg.gem)] : null}
    {@const label = seg.gem ? seg.gem.displayName : seg.display}
    <!-- svelte-ignore a11y-no-static-element-interactions -->
    <span
      class="kw-token"
      class:has-def={$showTooltips &&
        (!allLoaded || Boolean(seg.gem) || Boolean(seg.entry))}
      on:mouseenter={(e) =>
        handleEnter(e, seg.key, seg.display, seg.gem, seg.entry)}
      on:mouseleave={() => handleLeave(seg.gem)}
    >
      {#if gemIconSrc}<img
          src={gemIconSrc}
          alt=""
          class="kw-gem-icon"
        />{/if}<span class="kw-label" class:enabled={$showTooltips}>
        {#if useColorCoding}<StatColorText text={label} />{:else}{label}{/if}
      </span>
    </span>
  {:else if useColorCoding}
    <StatColorText text={seg.text} />
  {:else}
    {seg.text}
  {/if}
{/each}

{#if $showTooltips && activeKeywordTip && depth < 6}
  <KeywordTooltip
    term={activeKeywordTip.term}
    definition={activeKeywordTip.definition}
    x={activeKeywordTip.x}
    y={activeKeywordTip.y}
    {depth}
    pinned={isPinned}
  />
{/if}

<style>
  .kw-token,
  .kw-label {
    font-family: inherit;
    font-size: inherit;
    line-height: inherit;
  }

  .kw-token.has-def {
    cursor: help;
  }

  .kw-label.enabled {
    text-decoration: underline;
    text-decoration-color: currentColor;
    text-underline-offset: 0.14em;
    text-decoration-thickness: 1px;
    text-decoration-style: solid;
  }

  .kw-gem-icon {
    display: inline-block;
    width: 1.15em;
    height: 1.15em;
    object-fit: contain;
    vertical-align: -0.2em;
    margin-right: 0.2em;
  }
</style>
