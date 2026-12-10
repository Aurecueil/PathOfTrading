<!-- src/lib/trade/components/drawer/ItemSearchCombobox.svelte -->
<script lang="ts">
  import { createEventDispatcher, tick } from "svelte";
  import type { ItemEntry } from "$lib/types/baseItem";
  import { getItemDisplayName } from "$lib/trade/utilis/tradeDisplayName";

  export let allItemEntries: ItemEntry[] = [];
  export let selectedItem: ItemEntry | null = null;
  export let searchQuery: string = "";
  export let isOpen: boolean = false;

  const dispatch = createEventDispatcher<{
    select: ItemEntry;
    clear: void;
    termchange: string;
  }>();

  let highlightedIndex: number = -1;
  let dropdownEl: HTMLUListElement | undefined;
  let visibleCount: number = 50;

  async function scrollHighlightedIntoView() {
    await tick();
    dropdownEl
      ?.querySelector<HTMLElement>("li.highlighted")
      ?.scrollIntoView({ block: "nearest" });
  }

  function moveHighlight(dir: 1 | -1) {
    const shown = displayedItems.length;
    if (shown === 0) return;
    if (dir === 1) {
      if (highlightedIndex + 1 >= shown && shown < matchingItems.length) {
        visibleCount += 50;
        highlightedIndex = highlightedIndex + 1;
      } else {
        highlightedIndex = (highlightedIndex + 1) % shown;
      }
    } else {
      highlightedIndex =
        highlightedIndex <= 0 ? shown - 1 : highlightedIndex - 1;
    }
    scrollHighlightedIntoView();
  }

  $: matchingItems = searchQuery.trim()
    ? allItemEntries.filter((entry) =>
        getItemDisplayName(entry)
          .toLowerCase()
          .includes(searchQuery.toLowerCase().trim()),
      )
    : allItemEntries;

  $: displayedItems = matchingItems.slice(0, visibleCount);

  export function handleKeyDown(e: KeyboardEvent) {
    if (!isOpen && displayedItems.length > 0) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        isOpen = true;
        highlightedIndex = 0;
        e.preventDefault();
        e.stopPropagation();
        return;
      }
    }

    if (!isOpen) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      e.stopPropagation();
      moveHighlight(1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      e.stopPropagation();
      moveHighlight(-1);
    } else if (e.key === "Enter") {
      if (highlightedIndex >= 0 && highlightedIndex < displayedItems.length) {
        e.preventDefault();
        e.stopPropagation();
        selectItem(displayedItems[highlightedIndex]);
      } else {
        // No dropdown option highlighted: close dropdown and allow form submit with free-text `term`
        isOpen = false;
        highlightedIndex = -1;
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      isOpen = false;
      highlightedIndex = -1;
    }
  }

  function handleInput() {
    const trimmed = searchQuery.trim().toLowerCase();
    const exactMatch = trimmed
      ? (allItemEntries.find(
          (e) => getItemDisplayName(e).toLowerCase() === trimmed,
        ) ?? null)
      : null;

    if (exactMatch) {
      selectedItem = exactMatch;
      dispatch("select", exactMatch);
    } else {
      if (selectedItem !== null) {
        selectedItem = null;
        dispatch("clear");
      }
      dispatch("termchange", searchQuery);
    }

    isOpen = true;
    highlightedIndex = -1;
    visibleCount = 50;
  }

  function selectItem(entry: ItemEntry) {
    selectedItem = entry;
    searchQuery = getItemDisplayName(entry);
    isOpen = false;
    highlightedIndex = -1;
    dispatch("select", entry);
  }

  function clearSearch() {
    searchQuery = "";
    selectedItem = null;
    isOpen = false;
    highlightedIndex = -1;
    dispatch("clear");
  }

  function handleScroll(e: UIEvent) {
    const target = e.currentTarget as HTMLElement;
    if (target.scrollTop + target.clientHeight >= target.scrollHeight - 60) {
      if (visibleCount < matchingItems.length) {
        visibleCount += 50;
      }
    }
  }
</script>

<div class="autocomplete-wrapper full-width">
  <input
    id="item-search"
    name="item_search"
    type="text"
    aria-label="Item Name"
    bind:value={searchQuery}
    on:input={handleInput}
    on:keydown={handleKeyDown}
    on:focus={() => {
      isOpen = true;
      highlightedIndex = -1;
      visibleCount = 50;
    }}
    placeholder="Search item name..."
    autocomplete="off"
  />
  {#if searchQuery.length > 0 || selectedItem !== null}
    <button
      type="button"
      class="clear-btn"
      on:mousedown|preventDefault={clearSearch}
      title="Clear"
      aria-label="Clear item name"
    >
      ✕
    </button>
  {/if}
  {#if isOpen && displayedItems.length > 0}
    <ul
      class="dropdown"
      bind:this={dropdownEl}
      on:scroll={handleScroll}
      on:wheel|stopPropagation
    >
      {#each displayedItems as entry, index}
        <li
          class:unique={entry.flags?.unique}
          class:highlighted={highlightedIndex === index}
          class:selected={selectedItem === entry}
          on:mousedown|preventDefault={() => selectItem(entry)}
        >
          {getItemDisplayName(entry)}
        </li>
      {/each}
    </ul>
  {/if}
</div>

<style>
  .autocomplete-wrapper {
    position: relative;
    z-index: 40;
    min-width: 0;
    width: 100%;
  }

  input {
    font-family: var(--font-styled);
    font-size: var(--font-size-sm);
    line-height: var(--leading-normal);
    height: 26px;
    background: #000000;
    border: 1px solid var(--color-mod-pseudo);
    border-radius: 0px;
    color: #ffffff;
    padding: 0 1.5rem 0 6px;
    outline: none;
    width: 100%;
    box-sizing: border-box;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  input:hover,
  input:focus {
    border-color: #ffffff;
  }

  .clear-btn {
    position: absolute;
    right: 4px;
    top: 50%;
    transform: translateY(-50%);
    background: transparent;
    border: none;
    color: #888888;
    cursor: pointer;
    font-family: var(--font-styled);
    font-size: var(--font-size-sm);
    line-height: 1;
    padding: 2px 4px;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .clear-btn:hover {
    color: #ffffff;
  }

  /* Popover Panel with 1px Solid White Border */
  .dropdown {
    position: absolute;
    top: 100%;
    left: 0;
    right: 0;
    max-height: 260px;
    overflow-y: auto;
    overscroll-behavior: contain;
    background: #000000;
    border: 1px solid #ffffff;
    border-radius: 0px;
    list-style: none;
    padding: 1px 0;
    margin: 2px 0 0 0;
    z-index: 1000;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.85);
    scrollbar-width: thin;
    scrollbar-color: #555555 #000000;
  }

  .dropdown::-webkit-scrollbar {
    width: 6px;
  }
  .dropdown::-webkit-scrollbar-track {
    background: #000000;
  }
  .dropdown::-webkit-scrollbar-thumb {
    background: #555555;
  }

  /* Option Item Rows */
  .dropdown li {
    font-family: var(--font-styled);
    font-size: var(--font-size-sm);
    line-height: var(--leading-normal);
    padding: 1px 4px;
    cursor: pointer;
    color: var(--color-tier-neutral);
    background: #000000;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .dropdown li:hover,
  .dropdown li.highlighted {
    background: #545454;
    color: #ffffff;
  }

  .dropdown li.unique {
    color: var(--color-rarity-unique);
  }

  .dropdown li.unique:hover,
  .dropdown li.unique.highlighted {
    background: #545454;
    color: #db792f;
  }
</style>
