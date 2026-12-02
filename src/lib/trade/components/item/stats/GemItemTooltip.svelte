<script lang="ts">
  import { getContext } from "svelte";
  import type { Item } from "$lib/types/tradeItem";
  import KeywordText from "./KeywordText.svelte";

  export let item: Item;
  export let x: number = 0;
  export let y: number = 0;
  export let depth: number = 0;
  export let pinned: boolean = false;

  const TIP_W = 380;
  const OFFSET = 14;
  const PAD = 8;

  let tipW = TIP_W;
  let tipH = 0;

  $: tagProp =
    item.properties?.[0]?.values?.length === 0 ? item.properties[0] : null;
  $: statProps = (item.properties ?? []).slice(tagProp ? 1 : 0);
  $: gemStats = item.gemTabs?.[0]?.pages?.[0]?.stats ?? [];

  function measureTip(node: HTMLElement) {
    const update = () => {
      tipW = node.offsetWidth || TIP_W;
      tipH = node.offsetHeight || 0;
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(node);
    return {
      destroy() {
        ro.disconnect();
      },
    };
  }

  const canvas = getContext<{ getWorld: () => HTMLElement | null } | undefined>(
    "canvasWorld",
  );

  function toWorldSpace(cx: number, cy: number) {
    const world = canvas?.getWorld();
    const vp = world?.parentElement;
    if (!world || !vp) {
      return {
        x: cx,
        y: cy,
        minX: 0,
        minY: 0,
        maxX: window.innerWidth,
        maxY: window.innerHeight,
      };
    }
    const wr = world.getBoundingClientRect();
    const vr = vp.getBoundingClientRect();
    const s = wr.width || 1;
    return {
      x: (cx - wr.left) / s,
      y: (cy - wr.top) / s,
      minX: (vr.left - wr.left) / s,
      minY: (vr.top - wr.top) / s,
      maxX: (vr.right - wr.left) / s,
      maxY: (vr.bottom - wr.top) / s,
    };
  }

  $: anchor = toWorldSpace(x, y);
  $: maxH = anchor.maxY - anchor.minY - PAD * 2;

  $: pos = (() => {
    const { x: ax, y: ay, minX, minY, maxX, maxY } = anchor;
    const w = tipW || TIP_W;
    const h = Math.min(tipH || 200, maxH);

    const spaceAbove = ay - OFFSET - PAD - minY;
    const spaceBelow = maxY - ay - OFFSET - PAD;

    if (h <= spaceAbove || h <= spaceBelow) {
      return {
        top: h <= spaceAbove ? ay - OFFSET - h : ay + OFFSET,
        left: Math.max(minX + PAD, Math.min(ax - w / 2, maxX - w - PAD)),
      };
    }

    const spaceLeft = ax - OFFSET - PAD - minX;
    const spaceRight = maxX - ax - OFFSET - PAD;
    return {
      left:
        w <= spaceLeft || spaceLeft >= spaceRight
          ? Math.max(minX + PAD, ax - OFFSET - w)
          : Math.min(maxX - w - PAD, ax + OFFSET),
      top: Math.max(minY + PAD, Math.min(ay - h / 2, maxY - h - PAD)),
    };
  })();

  function portal(node: HTMLElement) {
    const target = canvas?.getWorld() ?? document.body;
    target.appendChild(node);
    return {
      destroy() {
        node.remove();
      },
    };
  }
</script>

<div
  class="gem-item-tooltip"
  class:pinned
  use:portal
  use:measureTip
  style:left="{pos.left}px"
  style:top="{pos.top}px"
  style:width="{TIP_W}px"
  style:z-index={100050 + depth}
>
  <div class="gem-header">
    {#if item.icon}
      <img src={item.icon} alt="" class="gem-header-icon" />
    {/if}
    <span class="gem-header-title">{item.typeLine}</span>
  </div>

  <div class="gem-body">
    {#if tagProp || statProps.length > 0}
      <div class="gem-section">
        {#if tagProp}
          <div class="gem-muted">{tagProp.name}</div>
        {/if}
        {#each statProps as prop}
          <div>
            <span class="gem-muted">{prop.name}:</span>
            {#each prop.values as [val], vi}
              {#if vi > 0},
              {/if}<span class="gem-val">{val}</span>
            {/each}
          </div>
        {/each}
      </div>
    {/if}

    {#if item.requirements && item.requirements.length > 0}
      <div class="gem-sep"></div>
      <div class="gem-section">
        <span class="gem-muted">Requires </span>
        {#each item.requirements as req, ri}
          {#if ri > 0}<span class="gem-muted">, </span>{/if}
          {#if req.displayMode === 1}
            <span class="gem-val">{req.values?.[0]?.[0]}</span>
            <span class="gem-muted"> {req.name}</span>
          {:else}
            <span class="gem-muted">{req.name} </span>
            <span class="gem-val">{req.values?.[0]?.[0]}</span>
          {/if}
        {/each}
      </div>
    {/if}

    {#if item.secDescrText}
      <div class="gem-sep"></div>
      <div class="gem-section gem-sec-descr">
        <KeywordText
          text={item.secDescrText}
          useColorCoding={true}
          depth={depth + 1}
        />
      </div>
    {/if}

    {#if gemStats.length > 0}
      <div class="gem-sep"></div>
      <div class="gem-section gem-stats">
        {#each gemStats as statLine}
          <div>
            <KeywordText
              text={statLine}
              useColorCoding={false}
              depth={depth + 1}
            />
          </div>
        {/each}
      </div>
    {/if}
  </div>
</div>

<style>
  .gem-item-tooltip {
    position: fixed;
    box-sizing: border-box;
    max-height: calc(100vh - 16px);
    overflow-y: auto;
    background: rgba(6, 8, 12, 0.98);
    border: 1px solid #1b6f6a;
    box-shadow:
      0 12px 28px rgba(0, 0, 0, 0.9),
      0 0 0 1px #000;
    pointer-events: none;
    font-family: "FontinRegular", "Fontin", "Palatino Linotype", Georgia, serif;
    text-align: center;
    color: #b6aa82;
    scrollbar-width: thin;
  }

  .gem-item-tooltip.pinned {
    pointer-events: auto;
    border-color: #29a8a0;
  }

  .gem-header {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 0.42rem 0.75rem;
    background: linear-gradient(
      180deg,
      rgba(27, 162, 155, 0.34) 0%,
      rgba(15, 76, 73, 0.28) 100%
    );
    border-bottom: 1px solid #1b6f6a;
  }

  .gem-header-icon {
    width: 24px;
    height: 24px;
    object-fit: contain;
    flex-shrink: 0;
  }

  .gem-header-title {
    font-size: 1.08rem;
    font-weight: 700;
    color: #1ba29b;
    text-shadow: 0 1px 2px #000;
    line-height: 1.2;
  }

  .gem-body {
    padding: 0.5rem 0.75rem 0.6rem;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.35rem;
    font-size: 0.92rem;
    line-height: 1.32;
  }

  .gem-section {
    width: 100%;
  }

  .gem-sep {
    width: 82%;
    height: 1px;
    background: linear-gradient(
      90deg,
      transparent,
      rgba(27, 162, 155, 0.45),
      transparent
    );
  }

  .gem-muted {
    color: #7f7f7f;
  }

  .gem-val {
    color: #ffffff;
  }

  .gem-sec-descr {
    color: #1ba29b;
  }

  .gem-stats {
    color: #8888ff;
  }
</style>
