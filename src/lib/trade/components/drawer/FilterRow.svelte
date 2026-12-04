<!-- src/lib/trade/components/drawer/FilterRow.svelte -->
<script lang="ts">
  import { createEventDispatcher } from "svelte";
  import type { FilterEntry, FilterOptionEntry } from "$lib/types/filters";
  import type { ItemEntry } from "$lib/types/baseItem";
  import type { Realm } from "$lib/types/leagues";
  import {
    coloredFilters,
    filterIcons,
    staticsPoe,
    staticsPoe2,
  } from "$lib/trade/tradeStore";
  import { getModSymbolByFilterID } from "$lib/trade/components/item/categorySymbols";
  import {
    getCurrencyIdsForRealm,
    prettifyCurrencyId,
  } from "$lib/trade/components/drawer/tileDisplay";

  type KnownItemKind = "unique" | "currency" | "cards";
  type ResolvedFilterOption = FilterOptionEntry & {
    itemKind?: KnownItemKind;
    fromKnownItem?: boolean;
  };

  type StaticCatalogCategory = {
    id: string;
    label?: string | null;
    entries?: Array<{
      id: string;
      text: string;
      image?: string | null;
      pseudo?: boolean | null;
      subtext?: string | null;
      description?: string | null;
    }>;
  };

  const PAGE_SIZE = 60;

  // Hardcoded filter / option ID -> color maps per game
  const POE1_FILTER_COLORS: Record<string, string> = {
    searing_item: "#793E30",
    tangled_item: "#698C89",
    fractured_item: "#a29162",
    mutated: "#cd2285",
    vestigial: "#cba5f2",
    crucible_item: "rgb(255, 115, 57)",
    scourge_tier: "rgb(255, 111, 38)",
    corrupted: "#d20000",
    twice_corrupted: "#d20000",
    gem_imbued: "#b8daf1",
    memory_level: "#bfe2fa",
    intangibility: "#9bf5bd",
    fee: "#B0904E",
    str: "#CF4A2D",
    dex: "#65E465",
    int: "#6868EB",
    ar: "#e75e3f",
    ev: "#30EB6E",
    es: "#7EEBEB",
    ward: "#FFDC90",
    DoubleCurrency: "#aa9e82",
    DoubleDivCards: "#0ebaff",
    ExchangeUnique: "#af6025",
    normal: "#c8c8c8",
    magic: "#8888ff",
    rare: "#ffff77",
    unique: "#af6025",
    uniquefoil: "#af6025",
  };

  const POE2_FILTER_COLORS: Record<string, string> = {
    fractured_item: "#a29162",
    mutated: "#ad3340",
    corrupted: "#d20000",
    twice_corrupted: "#d20000",
    fee: "#B0904E",
    str: "#CF4A2D",
    dex: "#65E465",
    int: "#6868EB",
    ar: "#e75e3f",
    ev: "#30EB6E",
    es: "#7EEBEB",
    ward: "#B5B7D1",
    spirit: "#EBEB6E",
    desecrated: "#78b20a",
    veiled: "#78b20a",
    sanctified: "#d6ba70",
    normal: "#c8c8c8",
    magic: "#8888ff",
    rare: "#ffff77",
    unique: "#af6025",
    uniquefoil: "#af6025",
  };

  export let filter: FilterEntry;
  export let realm: Realm = "pc";
  export let value: Record<string, any> = {};
  export let uniqueItems: ItemEntry[] = [];

  const dispatch = createEventDispatcher<{
    change: { field: string; value: any };
  }>();

  let isComboboxOpen: boolean = false;
  let comboboxQuery: string = "";
  let highlightedIndex: number = -1;
  let visibleLimit: number = PAGE_SIZE;
  let dropdownEl: HTMLUListElement | null = null;

  function extractArray<T>(storeVal: any): T[] {
    if (!storeVal) return [];
    if (Array.isArray(storeVal)) return storeVal;
    if (Array.isArray(storeVal.result)) return storeVal.result;
    return [];
  }

  function updateField(field: string, val: any) {
    dispatch("change", {
      field,
      value: val === "" || val === null || val === undefined ? null : val,
    });
  }

  function isBuyoutPriceFilter(f: FilterEntry): boolean {
    const textLower = (f.text || "").toLowerCase();
    const idLower = (f.id || "").toLowerCase();
    return (
      textLower.includes("buyout price") ||
      idLower === "price" ||
      idLower === "buyout_price"
    );
  }

  function isAlwaysSelectFilter(f: FilterEntry): boolean {
    const textLower = (f.text || "").toLowerCase();
    const idLower = (f.id || "").toLowerCase();
    return (
      isBuyoutPriceFilter(f) ||
      textLower.includes("listed") ||
      idLower.includes("listed") ||
      idLower.includes("indexed")
    );
  }

  function classifyKnownKey(key: string): KnownItemKind | undefined {
    const lower = key.trim().toLowerCase();
    if (lower === "uniques" || lower === "unique") return "unique";
    if (lower === "currency" || lower === "currencies") return "currency";
    if (
      lower === "cards" ||
      lower === "card" ||
      lower === "divination" ||
      lower === "divinationcards" ||
      lower === "divination_cards"
    ) {
      return "cards";
    }
    return undefined;
  }

  function getKnownItemColor(kind?: KnownItemKind): string | undefined {
    if (kind === "unique") return "#af6025";
    if (kind === "currency") return "#aa9e82";
    if (kind === "cards") return "#0eb3ff";
    return undefined;
  }

  function resolveHardcodedColor(
    id: string | null | undefined,
    enabled: boolean,
    colorMap: Record<string, string>,
  ): string | null {
    if (!enabled || !id) return null;
    return colorMap[id] ?? colorMap[id.toLowerCase()] ?? null;
  }

  function resolveOptionVisual(
    opt: ResolvedFilterOption | undefined,
    enabledColors: boolean,
    colorMap: Record<string, string>,
    enabledIcons: boolean,
    poe2: boolean,
  ): {
    color: string | undefined;
    symbol: ReturnType<typeof getModSymbolByFilterID>;
  } {
    if (!opt || opt.id === null) {
      return { color: undefined, symbol: null };
    }
    if (opt.fromKnownItem) {
      return { color: getKnownItemColor(opt.itemKind), symbol: null };
    }
    const color =
      resolveHardcodedColor(opt.id, enabledColors, colorMap) ?? undefined;
    const symbol = enabledIcons ? getModSymbolByFilterID(opt.id, poe2) : null;
    return { color, symbol };
  }

  $: isPoe2 = realm === "poe2";
  $: staticCatalog = extractArray<StaticCatalogCategory>(
    isPoe2 ? $staticsPoe2 : $staticsPoe,
  );
  $: activeColorMap = isPoe2 ? POE2_FILTER_COLORS : POE1_FILTER_COLORS;

  // Build lookup map for currency labels from staticCatalog
  $: currencyLabelById = (() => {
    const map = new Map<string, string>();
    const sortedCatalog = [...staticCatalog].sort((a, b) => {
      const aCurr = (a?.id || "").toLowerCase() === "currency" ? 0 : 1;
      const bCurr = (b?.id || "").toLowerCase() === "currency" ? 0 : 1;
      return aCurr - bCurr;
    });

    for (const cat of sortedCatalog) {
      for (const entry of cat?.entries ?? []) {
        if (!entry?.id || map.has(entry.id)) continue;
        map.set(entry.id, entry.text || prettifyCurrencyId(entry.id, realm));
      }
    }
    return map;
  })();

  function appendKnownKeyOptions(
    rawKey: string,
    list: ResolvedFilterOption[],
    byId: Map<string | null, ResolvedFilterOption>,
    catalog: StaticCatalogCategory[],
    uniques: ItemEntry[],
  ) {
    const lowerKey = rawKey.trim().toLowerCase();
    if (!lowerKey) return;
    const itemKind = classifyKnownKey(lowerKey);

    if (lowerKey === "uniques" || lowerKey === "unique") {
      for (const item of uniques) {
        if (!item.name) continue;
        const existing = byId.get(item.name);
        if (existing) {
          existing.itemKind = "unique";
          existing.fromKnownItem = true;
        } else {
          const entry: ResolvedFilterOption = {
            id: item.name,
            text: item.text || item.name,
            itemKind: "unique",
            fromKnownItem: true,
          };
          byId.set(item.name, entry);
          list.push(entry);
        }
      }
      return;
    }

    const matchedCat = catalog.find(
      (c) =>
        String(c?.id ?? "")
          .trim()
          .toLowerCase() === lowerKey,
    );
    if (matchedCat && Array.isArray(matchedCat.entries)) {
      for (const entry of matchedCat.entries) {
        const identifier = entry.text || entry.id;
        if (!identifier) continue;
        const existing = byId.get(identifier) ?? byId.get(entry.id);
        if (existing) {
          existing.itemKind = itemKind;
          existing.fromKnownItem = true;
        } else {
          const opt: ResolvedFilterOption = {
            id: identifier,
            text: identifier,
            itemKind,
            fromKnownItem: true,
          };
          byId.set(identifier, opt);
          list.push(opt);
        }
      }
    }
  }

  function getResolvedOptions(
    f: FilterEntry,
    currentRealm: Realm,
    currMap: Map<string, string>,
    catalog: StaticCatalogCategory[],
    uniques: ItemEntry[],
  ): ResolvedFilterOption[] {
    const list: ResolvedFilterOption[] = [];
    const byId = new Map<string | null, ResolvedFilterOption>();
    let hasNullOpt = false;

    if (f.option?.options) {
      for (const opt of f.option.options) {
        if (opt.id === null) hasNullOpt = true;
        const resolved: ResolvedFilterOption = { ...opt };
        list.push(resolved);
        byId.set(resolved.id, resolved);
      }
    }

    const known = f.option?.knownItem;
    if (known) {
      if (typeof known === "object" && known !== null) {
        const knownObj = known as unknown as Record<
          string,
          boolean | undefined
        >;
        for (const [key, val] of Object.entries(knownObj)) {
          if (!val) continue;
          appendKnownKeyOptions(key, list, byId, catalog, uniques);
        }
      } else {
        appendKnownKeyOptions(String(known), list, byId, catalog, uniques);
      }
    }

    if (!hasNullOpt) {
      const anyOpt: ResolvedFilterOption = { id: null, text: "Any" };
      list.unshift(anyOpt);
      byId.set(null, anyOpt);
    }

    // Expand `price` options with all viable currencies not already present (no icons)
    if (isBuyoutPriceFilter(f)) {
      for (const currId of getCurrencyIdsForRealm(currentRealm)) {
        if (!byId.has(currId)) {
          const currOpt: ResolvedFilterOption = {
            id: currId,
            text:
              currMap.get(currId) ?? prettifyCurrencyId(currId, currentRealm),
          };
          byId.set(currId, currOpt);
          list.push(currOpt);
        }
      }
    }

    return list;
  }

  $: rawSelectedOption =
    value?.option && typeof value.option === "object"
      ? (value.option.id ?? value.option.text ?? null)
      : (value?.option ?? null);

  $: allOptions = filter.option
    ? getResolvedOptions(
        filter,
        realm,
        currencyLabelById,
        staticCatalog,
        uniqueItems,
      )
    : [];
  $: alwaysSelect = isAlwaysSelectFilter(filter) || allOptions.length <= 8;
  $: selectedOpt = allOptions.find((o) =>
    rawSelectedOption
      ? o.id === rawSelectedOption || o.text === rawSelectedOption
      : o.id === null,
  );
  $: nullOpt = allOptions.find((o) => o.id === null);
  $: selectedVisual = resolveOptionVisual(
    selectedOpt,
    $coloredFilters,
    activeColorMap,
    $filterIcons,
    isPoe2,
  );

  $: matchingOptions =
    !alwaysSelect && comboboxQuery.trim()
      ? allOptions.filter((o) =>
          o.text.toLowerCase().includes(comboboxQuery.toLowerCase().trim()),
        )
      : allOptions;

  $: filteredOptions = matchingOptions.slice(0, visibleLimit);

  // Reset dynamic scroll window when search query or option set changes
  $: if (comboboxQuery !== undefined && allOptions) {
    visibleLimit = PAGE_SIZE;
    if (dropdownEl) dropdownEl.scrollTop = 0;
  }

  // Filter label color & mod icon resolution
  $: customFilterColor = resolveHardcodedColor(
    filter.id,
    $coloredFilters,
    activeColorMap,
  );
  $: modSymbol = $filterIcons
    ? getModSymbolByFilterID(filter.id, isPoe2)
    : null;

  function has(v: any): boolean {
    return v !== undefined && v !== null && v !== "" && v !== "any";
  }

  $: optionModified = has(value?.option);
  $: inputModified = has(value?.input);
  $: minModified = has(value?.min);
  $: maxModified = has(value?.max);
  $: rModified = has(value?.r);
  $: gModified = has(value?.g);
  $: bModified = has(value?.b);
  $: wModified = has(value?.w);
  $: nameModified =
    optionModified ||
    inputModified ||
    minModified ||
    maxModified ||
    rModified ||
    gModified ||
    bModified ||
    wModified;

  function openDropdown() {
    isComboboxOpen = true;
    visibleLimit = PAGE_SIZE;
    highlightedIndex = 0;
  }

  function closeDropdown() {
    isComboboxOpen = false;
    highlightedIndex = -1;
    visibleLimit = PAGE_SIZE;
  }

  function selectOption(opt: ResolvedFilterOption) {
    updateField("option", opt.id);
    closeDropdown();
    comboboxQuery = "";
  }

  function handleDropdownScroll(e: Event) {
    const el = e.currentTarget as HTMLUListElement;
    if (
      visibleLimit < matchingOptions.length &&
      el.scrollTop + el.clientHeight >= el.scrollHeight - 48
    ) {
      visibleLimit = Math.min(matchingOptions.length, visibleLimit + PAGE_SIZE);
    }
  }

  function scrollHighlightedIntoView() {
    requestAnimationFrame(() => {
      if (!dropdownEl || highlightedIndex < 0) return;
      const item = dropdownEl.children[highlightedIndex] as
        | HTMLElement
        | undefined;
      item?.scrollIntoView({ block: "nearest" });
    });
  }

  function handleComboboxKeyDown(e: KeyboardEvent) {
    if (!isComboboxOpen && matchingOptions.length > 0) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        openDropdown();
        e.preventDefault();
        e.stopPropagation();
        return;
      }
    }

    if (!isComboboxOpen) {
      if (e.key === "Enter" && alwaysSelect) {
        openDropdown();
        e.preventDefault();
        e.stopPropagation();
      } else if (e.key === "Enter") {
        e.preventDefault();
        e.stopPropagation();
      }
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      e.stopPropagation();
      const next = highlightedIndex + 1;
      if (
        next >= filteredOptions.length &&
        visibleLimit < matchingOptions.length
      ) {
        visibleLimit = Math.min(
          matchingOptions.length,
          visibleLimit + PAGE_SIZE,
        );
      }
      if (filteredOptions.length > 0) {
        highlightedIndex = (highlightedIndex + 1) % filteredOptions.length;
        scrollHighlightedIntoView();
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      e.stopPropagation();
      if (filteredOptions.length > 0) {
        highlightedIndex =
          (highlightedIndex - 1 + filteredOptions.length) %
          filteredOptions.length;
        scrollHighlightedIntoView();
      }
    } else if (e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      if (highlightedIndex >= 0 && highlightedIndex < filteredOptions.length) {
        selectOption(filteredOptions[highlightedIndex]);
      } else if (filteredOptions.length > 0) {
        selectOption(filteredOptions[0]);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      closeDropdown();
    }
  }

  function handleWindowClick(e: MouseEvent) {
    const target = e.target as HTMLElement;
    if (!target.closest(`.combobox-${filter.id}`)) {
      closeDropdown();
    }
  }
</script>

<svelte:window on:click={handleWindowClick} />

<div
  class="filter-row"
  class:half-span={Boolean(filter.halfSpan && !filter.fullSpan)}
  class:full-span={Boolean(filter.fullSpan)}
>
  <div
    class="filter-label"
    class:is-modified={nameModified && !customFilterColor}
    style:color={customFilterColor ?? undefined}
    title={filter.text || filter.id}
  >
    {#if modSymbol}
      <img
        class="filter-symbol-icon"
        src={modSymbol.url}
        alt={modSymbol.label}
      />
    {/if}
    <span class="filter-label-text">{filter.text || filter.id}</span>
    {#if filter.tip}
      <span class="tooltip-icon" title={filter.tip}>?</span>
    {/if}
  </div>

  <div class="filter-controls">
    <!-- Custom Option Dropdown / Searchable Combobox -->
    {#if filter.option}
      <div class={`combobox-wrapper combobox-${filter.id} top-custom-dropdown`}>
        {#if alwaysSelect}
          <button
            type="button"
            id={`filter-${filter.id}-opt`}
            class="custom-dropdown-trigger"
            class:is-modified={optionModified}
            style:--selected-opt-color={selectedVisual.color}
            aria-label={filter.text || filter.id}
            aria-expanded={isComboboxOpen}
            on:click={() => {
              if (isComboboxOpen) {
                closeDropdown();
              } else {
                openDropdown();
              }
            }}
            on:keydown={handleComboboxKeyDown}
          >
            <span class="trigger-label">
              {#if selectedVisual.symbol}
                <img
                  class="option-symbol-icon"
                  src={selectedVisual.symbol.url}
                  alt={selectedVisual.symbol.label}
                />
              {/if}
              <span class="trigger-label-text">
                {selectedOpt?.id !== null
                  ? (selectedOpt?.text ?? "Any")
                  : nullOpt?.text || "Any"}
              </span>
            </span>
          </button>
        {:else}
          <div class="combobox-input-shell">
            {#if !isComboboxOpen && selectedVisual.symbol}
              <img
                class="option-symbol-icon input-leading-symbol"
                src={selectedVisual.symbol.url}
                alt={selectedVisual.symbol.label}
              />
            {/if}
            <input
              id={`filter-${filter.id}-opt-search`}
              name={`filter_${filter.id}_opt_search`}
              type="text"
              autocomplete="off"
              class="custom-combobox-input"
              class:has-leading-symbol={!isComboboxOpen &&
                Boolean(selectedVisual.symbol)}
              class:is-modified={optionModified}
              style:--selected-opt-color={!isComboboxOpen
                ? selectedVisual.color
                : undefined}
              placeholder={selectedOpt?.id !== null
                ? (selectedOpt?.text ?? "")
                : nullOpt?.text || "Any"}
              value={isComboboxOpen
                ? comboboxQuery
                : selectedOpt?.id !== null
                  ? (selectedOpt?.text ?? "")
                  : ""}
              on:focus={() => {
                openDropdown();
                comboboxQuery = "";
              }}
              on:input={(e) => {
                isComboboxOpen = true;
                comboboxQuery = e.currentTarget.value;
                visibleLimit = PAGE_SIZE;
                highlightedIndex = 0;
              }}
              on:keydown={handleComboboxKeyDown}
            />
          </div>
        {/if}

        {#if optionModified}
          <button
            type="button"
            class="clear-opt-btn"
            on:click|stopPropagation={() =>
              selectOption(nullOpt || { id: null, text: "Any" })}
            title="Clear"
          >
            ✕
          </button>
        {:else}
          <span class="trigger-arrow">▾</span>
        {/if}

        {#if isComboboxOpen && filteredOptions.length > 0}
          <ul
            bind:this={dropdownEl}
            class="dropdown"
            on:scroll={handleDropdownScroll}
            on:wheel|stopPropagation
          >
            {#each filteredOptions as opt, idx (opt.id ?? `__null_${idx}`)}
              {@const optVisual = resolveOptionVisual(
                opt,
                $coloredFilters,
                activeColorMap,
                $filterIcons,
                isPoe2,
              )}
              <li
                class:highlighted={highlightedIndex === idx}
                class:selected={opt.id === value?.option ||
                  (opt.id === null && !value?.option)}
                class:known-unique={opt.itemKind === "unique"}
                class:known-currency={opt.itemKind === "currency"}
                class:known-cards={opt.itemKind === "cards"}
                style={optVisual.color
                  ? `color: ${optVisual.color} !important;`
                  : undefined}
                on:mousedown|preventDefault={() => selectOption(opt)}
              >
                <span class="dropdown-option-content">
                  {#if optVisual.symbol}
                    <img
                      class="option-symbol-icon"
                      src={optVisual.symbol.url}
                      alt={optVisual.symbol.label}
                    />
                  {/if}
                  <span class="dropdown-option-text">{opt.text}</span>
                </span>
              </li>
            {/each}
          </ul>
        {/if}
      </div>
    {/if}

    <!-- Text Input -->
    {#if filter.input}
      <input
        id={`filter-${filter.id}-input`}
        name={`filter_${filter.id}_input`}
        type="text"
        class:is-modified={inputModified}
        placeholder={filter.input.placeholder || "Value..."}
        value={value?.input ?? ""}
        on:input={(e) => updateField("input", e.currentTarget.value)}
      />
    {/if}

    <!-- Sockets Controls -->
    {#if filter.sockets}
      <div class="sockets-grid">
        <div class="socket-input sock-r" class:is-modified={rModified}>
          <span>R</span>
          <input
            id={`filter-${filter.id}-sock-r`}
            name={`filter_${filter.id}_sock_r`}
            type="number"
            min="0"
            max="6"
            value={value?.r ?? ""}
            on:input={(e) => updateField("r", e.currentTarget.value)}
          />
        </div>
        <div class="socket-input sock-g" class:is-modified={gModified}>
          <span>G</span>
          <input
            id={`filter-${filter.id}-sock-g`}
            name={`filter_${filter.id}_sock_g`}
            type="number"
            min="0"
            max="6"
            value={value?.g ?? ""}
            on:input={(e) => updateField("g", e.currentTarget.value)}
          />
        </div>
        <div class="socket-input sock-b" class:is-modified={bModified}>
          <span>B</span>
          <input
            id={`filter-${filter.id}-sock-b`}
            name={`filter_${filter.id}_sock_b`}
            type="number"
            min="0"
            max="6"
            value={value?.b ?? ""}
            on:input={(e) => updateField("b", e.currentTarget.value)}
          />
        </div>
        <div class="socket-input sock-w" class:is-modified={wModified}>
          <span>W</span>
          <input
            id={`filter-${filter.id}-sock-w`}
            name={`filter_${filter.id}_sock_w`}
            type="number"
            min="0"
            max="6"
            value={value?.w ?? ""}
            on:input={(e) => updateField("w", e.currentTarget.value)}
          />
        </div>
      </div>
    {/if}

    <!-- Min/Max Controls -->
    {#if filter.minMax}
      <div class="min-max-controls">
        <input
          id={`filter-${filter.id}-min`}
          name={`filter_${filter.id}_min`}
          type="number"
          class:is-modified={minModified}
          placeholder="Min"
          value={value?.min ?? ""}
          on:input={(e) => updateField("min", e.currentTarget.value)}
        />
        <input
          id={`filter-${filter.id}-max`}
          name={`filter_${filter.id}_max`}
          type="number"
          class:is-modified={maxModified}
          placeholder="Max"
          value={value?.max ?? ""}
          on:input={(e) => updateField("max", e.currentTarget.value)}
        />
      </div>
    {/if}
  </div>
</div>

<style>
  .filter-row {
    display: flex;
    align-items: center;
    justify-content: flex-start;
    gap: 0.25rem;
    position: relative;
    min-height: 24px;
    min-width: 0;
    width: 100%;
    box-sizing: border-box;
  }

  .filter-row:focus-within {
    z-index: 45;
  }

  .filter-label {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 0.25rem;
    font-family: "Fontin", monospace, sans-serif;
    font-size: 11px;
    color: #9a9a9a;
    overflow: hidden;
    white-space: nowrap;
  }

  .filter-label.is-modified {
    color: #ffffff;
  }

  .filter-label-text {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    min-width: 0;
  }

  .filter-symbol-icon {
    width: 22px;
    height: 22px;
    object-fit: contain;
    flex-shrink: 0;
    filter: drop-shadow(0 0 0.4px rgba(255, 255, 255, 1))
      drop-shadow(0 0 0.5px rgba(255, 255, 255, 0.6));
  }

  .filter-controls {
    flex: 0 0 42%;
    max-width: 45%;
    min-width: 0;
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 0.25rem;
  }

  .filter-controls > input,
  .filter-controls > .combobox-wrapper,
  .filter-controls > .min-max-controls,
  .filter-controls > .sockets-grid {
    flex: 1 1 0;
    width: 100%;
    min-width: 0;
  }

  /* 1-column mode: rows with both dropdown/sockets and min/max */
  .filter-controls:has(.combobox-wrapper):has(.min-max-controls),
  .filter-controls:has(.sockets-grid):has(.min-max-controls) {
    flex: 0 0 72%;
    max-width: 72%;
  }

  .filter-controls:has(.combobox-wrapper):has(.min-max-controls)
    > .combobox-wrapper,
  .filter-controls:has(.sockets-grid):has(.min-max-controls) > .sockets-grid {
    flex: 1 1 auto;
    max-width: none;
  }

  .filter-controls:has(.combobox-wrapper):has(.min-max-controls)
    > .min-max-controls,
  .filter-controls:has(.sockets-grid):has(.min-max-controls)
    > .min-max-controls {
    flex: 0 0 42%;
    max-width: 42%;
  }

  /* 2-column layout behavior for halfSpan and fullSpan */
  @container group (min-width: 420px) {
    .filter-row.half-span {
      grid-column: 1 / -1;
      width: calc(50% - 0.2rem);
    }

    .filter-row.full-span {
      grid-column: 1 / -1;
    }

    /* Standalone fullSpan dropdown or text input: 2x regular control width (~42% of full row) */
    .filter-row.full-span .filter-controls {
      flex: 0 0 calc(42% - 0.168rem);
      max-width: calc(42% - 0.168rem);
    }

    /* Standalone fullSpan min/max: exact same width as regular min/max (~21% of full row) */
    .filter-row.full-span .filter-controls:has(> .min-max-controls:only-child) {
      flex: 0 0 calc(21% - 0.084rem);
      max-width: calc(21% - 0.084rem);
    }

    /* fullSpan with dropdown + min/max (e.g. price) OR sockets + min/max:
       2x width for dropdown/sockets (~42% of full row) + 1x width for min/max (~21% of full row) */
    .filter-row.full-span
      .filter-controls:has(.combobox-wrapper):has(.min-max-controls),
    .filter-row.full-span
      .filter-controls:has(.sockets-grid):has(.min-max-controls) {
      flex: 0 0 calc(63% - 0.002rem);
      max-width: calc(63% - 0.002rem);
    }

    .filter-row.full-span
      .filter-controls:has(.combobox-wrapper):has(.min-max-controls)
      > .combobox-wrapper,
    .filter-row.full-span
      .filter-controls:has(.sockets-grid):has(.min-max-controls)
      > .sockets-grid {
      flex: 0 0 calc((100% - 0.25rem) * 2 / 3);
      max-width: calc((100% - 0.25rem) * 2 / 3);
    }

    .filter-row.full-span
      .filter-controls:has(.combobox-wrapper):has(.min-max-controls)
      > .min-max-controls,
    .filter-row.full-span
      .filter-controls:has(.sockets-grid):has(.min-max-controls)
      > .min-max-controls {
      flex: 0 0 calc((100% - 0.25rem) / 3);
      max-width: calc((100% - 0.25rem) / 3);
    }
  }

  .min-max-controls {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 0.2rem;
    width: 100%;
    min-width: 0;
  }

  .min-max-controls input {
    width: 100%;
    min-width: 0;
  }

  input,
  .custom-dropdown-trigger {
    font-family: "Fontin", monospace, sans-serif;
    font-size: 11px;
    line-height: 1.15;
    height: 24px;
    background: #000000;
    border: 1px solid #777777;
    border-radius: 0px;
    color: #9a9a9a;
    padding: 1px 4px;
    outline: none;
    min-width: 0;
    box-sizing: border-box;
  }

  input:hover,
  input:focus,
  .custom-dropdown-trigger:hover,
  .custom-dropdown-trigger:focus {
    border-color: #ffffff;
  }

  input.is-modified,
  .custom-dropdown-trigger.is-modified {
    color: var(--selected-opt-color, #ffffff);
    border-color: #ffffff;
  }

  .custom-combobox-input.is-modified::placeholder {
    color: var(--selected-opt-color, #ffffff);
    opacity: 1;
  }
  input[type="number"]::-webkit-outer-spin-button,
  input[type="number"]::-webkit-inner-spin-button {
    -webkit-appearance: none;
    margin: 0;
  }

  input[type="number"] {
    -moz-appearance: textfield;
    appearance: textfield;
  }

  .combobox-wrapper {
    position: relative;
    width: 100%;
    min-width: 0;
  }

  .combobox-wrapper:focus-within {
    z-index: 50;
  }

  .combobox-input-shell {
    position: relative;
    width: 100%;
    min-width: 0;
    display: flex;
    align-items: center;
  }

  .combobox-wrapper input,
  .combobox-wrapper .custom-dropdown-trigger {
    width: 100%;
    padding-right: 1.25rem;
    min-width: 0;
  }

  .combobox-wrapper input.has-leading-symbol {
    padding-left: 20px;
  }

  .input-leading-symbol {
    position: absolute;
    left: 3px;
    top: 50%;
    transform: translateY(-50%);
    pointer-events: none;
  }

  .custom-dropdown-trigger {
    display: flex;
    align-items: center;
    justify-content: flex-start;
    cursor: pointer;
    text-align: left;
  }

  .trigger-label {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    width: 100%;
    min-width: 0;
  }

  .trigger-label-text {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    min-width: 0;
  }

  .trigger-arrow,
  .clear-opt-btn {
    position: absolute;
    right: 2px;
    top: 50%;
    transform: translateY(-50%);
    font-size: 10px;
    padding: 1px 3px;
    line-height: 1;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .trigger-arrow {
    color: #777777;
    pointer-events: none;
  }

  .clear-opt-btn {
    background: transparent;
    border: none;
    color: #ffffff;
    cursor: pointer;
  }

  .clear-opt-btn:hover {
    color: #ffffff;
    opacity: 0.85;
  }

  .dropdown {
    position: absolute;
    top: 100%;
    left: 0;
    right: 0;
    max-height: 240px;
    overflow-y: auto;
    overscroll-behavior: contain;
    background: #000000 !important;
    border: 1px solid #ffffff !important;
    border-radius: 0px !important;
    list-style: none;
    padding: 1px 0 !important;
    margin: 2px 0 0 0 !important;
    z-index: 1000 !important;
    box-sizing: border-box !important;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.85) !important;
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

  .dropdown li {
    font-family: "Fontin", monospace, sans-serif !important;
    font-size: 12px !important;
    line-height: 1.15 !important;
    padding: 1px 3px !important;
    cursor: pointer !important;
    color: #9a9a9a !important;
    background: #000000 !important;
    border-radius: 0px !important;
    white-space: nowrap !important;
    overflow: hidden !important;
    text-overflow: ellipsis !important;
    display: flex;
    align-items: center;
    height: 16px;
  }

  /* In <style> of src/lib/trade/components/drawer/FilterRow.svelte */
  .dropdown-option-content {
    display: flex;
    align-items: center;
    gap: 4px;
    min-width: 0;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .option-symbol-icon {
    width: 14px;
    height: 14px;
    margin: -1px 0;
    object-fit: contain;
    flex-shrink: 0;
    display: block;
    filter: drop-shadow(0 0 0.4px rgba(255, 255, 255, 1))
      drop-shadow(0 0 0.5px rgba(255, 255, 255, 0.6));
  }

  .dropdown li:hover,
  .dropdown li.highlighted {
    background: #545454 !important;
    color: #ffffff !important;
  }

  .dropdown li.selected {
    color: #ffffff !important;
    background: #000000 !important;
  }

  .dropdown li.known-unique {
    color: #af6025 !important;
  }

  .dropdown li.known-unique:hover,
  .dropdown li.known-unique.highlighted {
    background: #545454 !important;
    color: #db792f !important;
  }

  .dropdown li.known-currency {
    color: #aa9e82 !important;
  }

  .dropdown li.known-currency:hover,
  .dropdown li.known-currency.highlighted {
    background: #545454 !important;
    color: #d8c8a4 !important;
  }

  .dropdown li.known-cards {
    color: #0eb3ff !important;
  }

  .dropdown li.known-cards:hover,
  .dropdown li.known-cards.highlighted {
    background: #545454 !important;
    color: #5ccbff !important;
  }

  .tooltip-icon {
    display: inline-flex;
    justify-content: center;
    align-items: center;
    width: 12px;
    height: 12px;
    border-radius: 0px;
    background: #111111;
    border: 1px solid #777777;
    color: #888888;
    font-size: 9px;
    cursor: help;
    flex-shrink: 0;
  }

  .sockets-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0.2rem;
    width: 100%;
    min-width: 0;
  }

  .socket-input {
    display: flex;
    align-items: center;
    border: 1px solid #777777;
    border-radius: 0px;
    background: #000000;
    height: 24px;
    min-width: 0;
  }

  .socket-input span {
    padding: 0 0.25rem;
    font-weight: bold;
    font-size: 10px;
    flex-shrink: 0;
  }

  .sock-r span {
    color: #ff5555;
  }

  .sock-g span {
    color: #55ff55;
  }

  .sock-b span {
    color: #66b2ff;
  }

  .sock-w span {
    color: #ffffff;
  }

  .socket-input input {
    width: 100%;
    min-width: 0;
    border: none;
    border-left: 1px solid #777777;
    background: transparent;
    padding: 0.1rem;
    text-align: center;
    height: 100%;
    border-radius: 0px;
  }

  .socket-input.is-modified {
    border-color: #ffffff;
  }

  .socket-input.is-modified input {
    color: #ffffff;
    border-left-color: #ffffff;
  }

  .socket-input input:hover,
  .socket-input input:focus {
    border-color: inherit;
  }
</style>
