<!-- src/lib/trade/components/drawer/FilterGroup.svelte -->
<script lang="ts">
  import { createEventDispatcher } from "svelte";
  import FilterRow from "./FilterRow.svelte";
  import type { FilterGroup as FilterGroupType } from "$lib/types/filters";
  import type { ItemEntry } from "$lib/types/baseItem";
  import type { Realm } from "$lib/types/leagues";
  import { coloredFilters, filterIcons } from "$lib/trade/tradeStore";
  import { getModSymbolByFilterID } from "$lib/trade/components/item/categorySymbols";

  // Hardcoded filter group ID -> color maps per game
  const POE1_GROUP_COLORS: Record<string, string> = {
    // ultimatum_filters: "#d20000",
    // trade_filters: "#b0904e",
  };

  const POE2_GROUP_COLORS: Record<string, string> = {
    // trade_filters: "#b0904e",
  };

  export let group: FilterGroupType;
  export let realm: Realm = "pc";
  export let values: Record<string, any> = {};
  export let collapsed: boolean = false;
  export let uniqueItems: ItemEntry[] = [];
  const dispatch = createEventDispatcher<{
    toggle: void;
    change: { filterId: string; field: string; value: any };
  }>();

  $: isPoe2 = realm === "poe2";
  $: activeGroupColorMap = isPoe2 ? POE2_GROUP_COLORS : POE1_GROUP_COLORS;
  $: customGroupColor = $coloredFilters
    ? (activeGroupColorMap[group.id] ??
      activeGroupColorMap[group.id.toLowerCase()] ??
      null)
    : null;
  $: groupSymbol = $filterIcons
    ? getModSymbolByFilterID(group.id, isPoe2)
    : null;
</script>

<div class="filter-group-card" class:collapsed>
  <button
    type="button"
    class="group-toggle"
    style:color={customGroupColor ?? undefined}
    on:click={() => dispatch("toggle")}
  >
    <span class="group-title">
      {#if groupSymbol}
        <img
          class="group-symbol-icon"
          src={groupSymbol.url}
          alt={groupSymbol.label}
        />
      {/if}
      <span class="group-title-text">{group.title || group.id}</span>
    </span>
    <span class="chevron">{collapsed ? "▸" : "▾"}</span>
  </button>

  {#if !collapsed}
    <div class="group-content">
      {#each group.filters || [] as fEntry (fEntry.id)}
        <FilterRow
          filter={fEntry}
          {realm}
          value={values[fEntry.id] || {}}
          {uniqueItems}
          on:change={(e) =>
            dispatch("change", {
              filterId: fEntry.id,
              field: e.detail.field,
              value: e.detail.value,
            })}
        />
      {/each}
    </div>
  {/if}
</div>

<style>
  .filter-group-card {
    background: #000000;
    border: 1px solid #777777;
    border-radius: 0px;
    position: relative;
    width: 100%;
    margin-top: 0;
    box-sizing: border-box;
    min-width: 0;
    container-type: inline-size;
    container-name: group;
  }

  .filter-group-card:focus-within {
    z-index: 30;
  }

  .group-toggle {
    width: 100%;
    height: 22px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.25rem;
    padding: 1px 5px;
    background: #050505;
    border: none;
    border-bottom: 1px solid #777777;
    color: #e0e0e0;
    font-family: var(--font-styled);
    font-size: var(--font-size-sm);
    cursor: pointer;
    text-align: left;
    border-radius: 0px;
    outline: none;
    line-height: 1;
    transition: background 0.1s ease;
  }

  .filter-group-card.collapsed .group-toggle {
    border-bottom: none;
  }

  .group-toggle:hover,
  .group-toggle:focus {
    background: #1a1a1a;
    color: #ffffff;
  }

  .group-title {
    display: flex;
    align-items: center;
    gap: 0.25rem;
    min-width: 0;
    overflow: hidden;
  }

  .group-symbol-icon {
    width: 20px;
    height: 20px;
    object-fit: contain;
    flex-shrink: 0;
    filter: drop-shadow(0 0 0.4px rgba(255, 255, 255, 1))
      drop-shadow(0 0 0.5px rgba(255, 255, 255, 0.6));
  }

  .group-title-text {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .chevron {
    color: #888888;
    font-size: 9px;
    flex-shrink: 0;
  }

  .group-toggle:hover .chevron {
    color: #ffffff;
  }

  .group-content {
    padding: 3px 5px;
    background: #000000;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 0.2rem 0.4rem;
    width: 100%;
    box-sizing: border-box;
  }

  /* Split to 2 columns at 470px (never 3) */
  @container group (min-width: 470px) {
    .group-content {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
