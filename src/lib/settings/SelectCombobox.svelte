<!-- src/lib/settings/SelectCombobox.svelte -->
<script lang="ts" generics="T extends string | number">
  import { tick } from "svelte";

  type Option = { id: T; label: string };

  let {
    id,
    options,
    value = $bindable(),
    disabled = false,
    ariaLabel,
    minWidth = 110,
    onchange,
  }: {
    id?: string;
    options: readonly Option[];
    value: T | null;
    disabled?: boolean;
    ariaLabel?: string;
    minWidth?: number;
    onchange?: (value: T) => void;
  } = $props();

  let open = $state(false);
  let highlighted = $state(-1);
  let root: HTMLDivElement | undefined = $state();
  let listEl: HTMLUListElement | undefined = $state();

  const selected = $derived(options.find((o) => o.id === value));

  async function scrollHighlightedIntoView() {
    await tick();
    listEl
      ?.querySelector<HTMLElement>("li.highlighted")
      ?.scrollIntoView({ block: "nearest" });
  }

  function openList() {
    if (disabled || options.length === 0) return;
    open = true;
    highlighted = Math.max(
      0,
      options.findIndex((o) => o.id === value),
    );
    scrollHighlightedIntoView();
  }

  function closeList() {
    open = false;
    highlighted = -1;
  }

  function pick(optId: T) {
    closeList();
    if (optId !== value) {
      value = optId;
      onchange?.(optId);
    }
  }

  function move(dir: 1 | -1) {
    const n = options.length;
    if (n === 0) return;
    highlighted = (highlighted + dir + n) % n;
    scrollHighlightedIntoView();
  }

  function handleKeydown(e: KeyboardEvent) {
    if (disabled) return;

    if (!open) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        e.stopPropagation();
        openList();
      }
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      e.stopPropagation();
      move(1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      e.stopPropagation();
      move(-1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      if (highlighted >= 0 && highlighted < options.length) {
        pick(options[highlighted].id);
      } else {
        closeList();
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      closeList();
    } else if (e.key === "Tab") {
      closeList();
    }
  }

  function handleWindowPointerDown(e: PointerEvent) {
    if (open && root && !root.contains(e.target as Node)) closeList();
  }
</script>

<svelte:window onpointerdown={handleWindowPointerDown} />

<div class="scb-wrapper" bind:this={root} style:min-width="{minWidth}px">
  <button
    {id}
    type="button"
    class="pob-trigger"
    aria-label={ariaLabel}
    aria-haspopup="listbox"
    aria-expanded={open}
    {disabled}
    onclick={() => (open ? closeList() : openList())}
    onkeydown={handleKeydown}
  >
    <span class="scb-label">{selected?.label ?? ""}</span>
    <span class="scb-arrow" aria-hidden="true">▾</span>
  </button>

  {#if open && options.length > 0}
    <ul
      class="pob-dropdown"
      role="listbox"
      bind:this={listEl}
      onwheel={(e) => e.stopPropagation()}
    >
      {#each options as o, i (o.id)}
        <!-- svelte-ignore a11y_interactive_supports_focus -->
        <li
          role="option"
          aria-selected={o.id === value}
          class:highlighted={highlighted === i}
          class:selected={o.id === value}
          onmousedown={(e) => {
            e.preventDefault();
            pick(o.id);
          }}
          onmouseenter={() => (highlighted = i)}
        >
          {o.label}
        </li>
      {/each}
    </ul>
  {/if}
</div>

<style>
  .scb-wrapper {
    position: relative;
    display: inline-flex;
    min-width: 0;
  }

  .scb-wrapper:focus-within {
    z-index: 50;
  }

  .scb-label {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    flex: 1 1 auto;
    min-width: 0;
  }

  .scb-arrow {
    position: absolute;
    right: 4px;
    top: 50%;
    transform: translateY(-50%);
    color: #777777;
    font-size: 10px;
    line-height: 1;
    pointer-events: none;
  }

  .pob-trigger:hover:not(:disabled) .scb-arrow,
  .pob-trigger[aria-expanded="true"] .scb-arrow {
    color: var(--colour-value-default, #ffffff);
  }
</style>
