<!-- src/lib/trade/components/item/stats/ProgressBar.svelte -->
<script lang="ts">
  import KeywordText from "./KeywordText.svelte";

  const ITEM_ASSETS = "/assets/item";
  const FRAME = `${ITEM_ASSETS}/progress-bar.webp`;
  const FILL = `${ITEM_ASSETS}/progress-bar-fill.webp`;

  /** Optional line above the bar (e.g. "Incubating <name>") */
  export let label: string = "";
  /** Text rendered inside the bar */
  export let text: string = "";
  export let ratio: number = 0;

  $: pct =
    Math.round(
      Math.min(1, Math.max(0, Number.isFinite(ratio) ? ratio : 0)) * 1000,
    ) / 10;
</script>

<div
  class="progress"
  role="progressbar"
  aria-valuemin="0"
  aria-valuemax="100"
  aria-valuenow={pct}
>
  {#if label}
    <div class="p-label"><KeywordText text={label} useColorCoding /></div>
  {/if}
  <div class="bar">
    <img src={FRAME} alt="" class="pb-frame" />
    <div class="track">
      <!-- full-width art, clipped to the progress (never squished) -->
      <div class="fill" style:clip-path="inset(0 {100 - pct}% 0 0)">
        <img src={FILL} alt="" class="pb-fill" />
      </div>
    </div>
    {#if text}
      <div class="p-text">
        <span class="p-text-in"><KeywordText {text} /></span>
      </div>
    {/if}
  </div>
</div>

<style>
  .progress {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    width: 100%;
    min-width: 0;
    font-family: var(--font-styled);
  }
  .p-label {
    font-size: var(--font-size-default);
    line-height: var(--leading-normal);
    color: #cbd5e1;
    text-align: center;
  }
  .bar {
    --bar-h: 24px;
    --inset-x: 5px;
    --inset-y: 4px;

    position: relative;
    flex-shrink: 0;
    box-sizing: border-box;
    width: min(100%, 424px);
    height: var(--bar-h);
  }
  .bar .pb-frame {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: fill;
    pointer-events: none;
  }
  .track {
    position: absolute;
    inset: var(--inset-y) var(--inset-x);
    overflow: hidden;
  }
  .fill {
    position: absolute;
    inset: 0;
  }
  .fill .pb-fill {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: fill;
  }
  .p-text {
    position: absolute;
    inset: 0;
    z-index: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0 10px;
    pointer-events: none;
    font-size: var(--font-size-sm);
    line-height: 1;
    color: #fff;
    text-shadow:
      0 0 3px #000,
      0 1px 1px #000;
    font-variant-numeric: tabular-nums;
  }
  .p-text-in {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
