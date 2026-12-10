<!-- src/lib/FilterForm.svelte -->
<script lang="ts">
  import { createEventDispatcher, onMount, onDestroy, tick } from "svelte";
  import FilterGroup from "$lib/trade/components/drawer/FilterGroup.svelte";
  import DrawerHeader from "$lib/trade/components/drawer/DrawerHeader.svelte";
  import ItemSearchCombobox from "$lib/trade/components/drawer/ItemSearchCombobox.svelte";
  import SortCombobox from "$lib/trade/components/drawer/SortCombobox.svelte";
  import StatGroupsSection from "$lib/trade/components/drawer/StatGroupsSection.svelte";
  import { sortOptions, sortOptions2 } from "$lib/types/propertyTypeMap";
  import {
    computeDisplayName,
    getItemDisplayName,
  } from "$lib/trade/utilis/tradeDisplayName";
  import {
    buildPayloads,
    findEntryIndexByQuery,
    resolveValidLeague,
    toBaseRealm,
    type StatGroupPayloadState,
    trimTrailingEmptyGroup,
  } from "$lib/trade/utilis/tradePayload";

  import {
    itemsPoe,
    itemsPoe2,
    filtersPoe,
    filtersPoe2,
    statsPoe,
    statsPoe2,
    leaguesAll,
    currentLanguage,
    isLoading,
    initItemData,
  } from "$lib/trade/tradeStore";
  import type { ItemEntry, ItemCategory } from "$lib/types/baseItem";
  import type { SortOptionItem } from "$lib/types/types";
  import type { FilterGroup as FilterGroupType } from "$lib/types/filters";
  import type { StatGroup as StatGroupType } from "$lib/types/stats";
  import type { League, Realm } from "$lib/types/leagues";
  import { REALM_OPTIONS } from "$lib/types/leagues";

  import DisplayOptionsGroup from "$lib/trade/components/drawer/DisplayOptionsGroup.svelte";
  import {
    normalizeDisplayOptions,
    normalizeCurrency,
    normalizeSearchOnLoad,
    DEFAULT_CURRENCY,
    DEFAULT_SEARCH_ON_LOAD,
  } from "$lib/trade/components/drawer/tileDisplay";
  import type { TileDisplayOptions } from "$lib/types/types";

  export let initialDisplayOptions: Partial<TileDisplayOptions> | null = null;
  export let initialCurrency: string = DEFAULT_CURRENCY;
  export let initialSearchOnLoad: boolean = DEFAULT_SEARCH_ON_LOAD;

  let displayOptions: TileDisplayOptions = normalizeDisplayOptions(
    initialDisplayOptions,
  );
  let currency: string = normalizeCurrency(initialCurrency);
  let searchOnLoad: boolean = normalizeSearchOnLoad(initialSearchOnLoad);

  export let initialTitle: string = "";
  export let initialDisplayName: string = "";
  export let initialRealm: Realm = "pc";
  export let initialLeague: string = "";
  export let initialPayload: any = null;

  let title: string = initialTitle;
  let realm: Realm = initialRealm;
  let previousRealm: Realm = realm;
  let previousLanguage: string = $currentLanguage || "EN";
  let league: string = initialLeague || initialPayload?.league || "";

  // Sorting state
  let sortKey: string = "filter:price";
  let sortDirection: "asc" | "desc" = "asc";
  let isSortDropdownOpen: boolean = false;

  // Top bar custom dropdown state ("realm" | "league" | "status" | null)
  let openTopDropdown: "realm" | "league" | "status" | null = null;

  const DRAWER_WIDTH_STORAGE_KEY = "poe_trade_filter_drawer_width";
  const DEFAULT_DRAWER_WIDTH = 720;

  function loadSavedDrawerWidth(): number {
    if (typeof window === "undefined") return DEFAULT_DRAWER_WIDTH;
    try {
      const raw = window.localStorage.getItem(DRAWER_WIDTH_STORAGE_KEY);
      if (raw !== null) {
        const parsed = Number(raw);
        if (Number.isFinite(parsed) && parsed >= 460) {
          return Math.min(window.innerWidth - 60, parsed);
        }
      }
    } catch {
      // Ignore storage access errors
    }
    return DEFAULT_DRAWER_WIDTH;
  }

  // Drawer Width & Resize state
  let drawerWidth: number = loadSavedDrawerWidth();
  let isResizing: boolean = false;

  // Title inline editing
  let isEditingTitle: boolean = false;

  // Item Search State
  let selectedItem: ItemEntry | null = null;
  let searchQuery: string = "";
  let isItemDropdownOpen: boolean = false;

  // Menus
  let isAddGroupMenuOpen: boolean = false;
  let statusOption: string = "";

  // Dynamic filter state
  let filterValues: Record<string, Record<string, any>> = {};
  let groupCollapsed: Record<string, boolean> = {};

  // Stat Groups State
  let statGroups: StatGroupPayloadState[] = [
    { id: "stat_group_default", type: "and", collapsed: false, filters: [] },
  ];

  let hasHydrated: boolean = false;
  let itemHydrated: boolean = false;
  let isReadyForAutoSave: boolean = false;
  let itemComboboxRef: ItemSearchCombobox;

  const dispatch = createEventDispatcher<{
    close: void;
    save_and_search: {
      title: string;
      displayName: string;
      realm: string;
      league: string;
      payload: any;
      full_payload: any;
      close: boolean;
      displayOptions: TileDisplayOptions;
      currency: string;
      searchOnLoad: boolean;
    };
    save_only: {
      title: string;
      displayName: string;
      realm: string;
      league: string;
      payload: any;
      full_payload: any;
      displayOptions: TileDisplayOptions;
      currency: string;
      searchOnLoad: boolean;
    };
  }>();

  function extractArray<T>(storeVal: any): T[] {
    if (!storeVal) return [];
    if (Array.isArray(storeVal)) return storeVal;
    if (Array.isArray(storeVal.result)) return storeVal.result;
    return [];
  }

  onMount(() => {
    const isPoeEmpty =
      !$itemsPoe?.length || !$filtersPoe?.length || !$statsPoe?.length;
    const isPoe2Empty =
      !$itemsPoe2?.length || !$filtersPoe2?.length || !$statsPoe2?.length;
    const isLeaguesEmpty = !$leaguesAll?.length;

    if (!$isLoading && (isPoeEmpty || isPoe2Empty || isLeaguesEmpty)) {
      initItemData();
    }
  });

  $: currentItemCategories = extractArray<ItemCategory>(
    realm === "poe2" ? $itemsPoe2 : $itemsPoe,
  );
  $: currentFilterGroups = extractArray<FilterGroupType>(
    realm === "poe2" ? $filtersPoe2 : $filtersPoe,
  );
  $: currentStatCatalog = extractArray<StatGroupType>(
    realm === "poe2" ? $statsPoe2 : $statsPoe,
  );
  $: rawLeagues = extractArray<League>($leaguesAll);

  $: availableLeagues = rawLeagues.filter(
    (l) => (l.realm ?? "").toString().toLowerCase() === realm,
  );

  $: if (availableLeagues.length > 0) {
    const resolved = resolveValidLeague(league, rawLeagues, realm);
    if (resolved && resolved !== league) {
      league = resolved;
    }
  }

  $: allKnownFilterGroups = [
    ...extractArray<FilterGroupType>($filtersPoe),
    ...extractArray<FilterGroupType>($filtersPoe2),
  ];

  $: statusGroup = currentFilterGroups.find((g) => g.id === "status_filters");
  $: statusFilter =
    statusGroup?.filters?.find((f) => f.id === "status") ||
    statusGroup?.filters?.[0];
  $: statusOptions = (statusFilter?.option?.options || []).filter(
    (o) => o.id !== null,
  );

  $: if (statusOptions.length > 0) {
    const validCurrent = statusOptions.some((o) => o.id === statusOption);
    if (!validCurrent) {
      const defaultOpt =
        statusOptions.find((o) => o.id === "securable") || statusOptions[0];
      statusOption = defaultOpt?.id ?? "";
    }
  }

  $: renderedFilterGroups = currentFilterGroups.filter(
    (g) => g.id !== "status_filters",
  );
  $: allItemEntries = currentItemCategories.flatMap((cat) => cat.entries || []);
  $: uniqueItems = allItemEntries.filter(
    (entry) => entry.flags?.unique && entry.name,
  );

  $: flatStats = currentStatCatalog.flatMap((g) =>
    (g.entries || []).map((e) => ({
      ...e,
      groupLabel: g.label || g.id,
    })),
  );

  function handleUserItemSelect(item: ItemEntry | null) {
    selectedItem = item;
  }

  // Handle language & realm changes:
  // - Language change: keep field if `term` (!selectedItem), else clear
  // - PoE1 <-> PoE2 change: match unique with same name if unique, else clear (if `term`, keep)
  $: {
    const lang = $currentLanguage || "EN";
    const realmChanged = realm !== previousRealm;
    const langChanged = lang !== previousLanguage;

    if (itemHydrated && (realmChanged || langChanged)) {
      const prevBase = toBaseRealm(previousRealm);
      const nextBase = toBaseRealm(realm);
      previousRealm = realm;
      previousLanguage = lang;

      if (langChanged) {
        if (selectedItem) {
          selectedItem = null;
          searchQuery = "";
        }
        // If `term` (!selectedItem), keep `searchQuery` intact
        isItemDropdownOpen = false;
      } else if (realmChanged && prevBase !== nextBase) {
        if (selectedItem) {
          if (selectedItem.flags?.unique && selectedItem.name) {
            const targetEntries =
              nextBase === "poe2"
                ? extractArray<ItemCategory>($itemsPoe2).flatMap(
                    (c) => c.entries || [],
                  )
                : extractArray<ItemCategory>($itemsPoe).flatMap(
                    (c) => c.entries || [],
                  );
            const matchedUnique = targetEntries.find(
              (e) => Boolean(e.flags?.unique) && e.name === selectedItem!.name,
            );
            if (matchedUnique) {
              selectedItem = matchedUnique;
              searchQuery = getItemDisplayName(matchedUnique);
            } else {
              selectedItem = null;
              searchQuery = "";
            }
          } else {
            selectedItem = null;
            searchQuery = "";
          }
        }
        // If `term` (!selectedItem), keep `searchQuery` intact
        isItemDropdownOpen = false;
      }
    }
  }

  // Mark out-of-realm stats separately from user-toggled `disabled`
  $: if (currentStatCatalog.length > 0) {
    const validStatIds = new Set(
      currentStatCatalog.flatMap((g) => (g.entries || []).map((e) => e.id)),
    );
    let changed = false;
    const updated = statGroups.map((group) => {
      const updatedFilters = group.filters.map((f) => {
        const isOutOfRealm = !validStatIds.has(f.id);
        if (f.outOfRealm !== isOutOfRealm) {
          changed = true;
          return { ...f, outOfRealm: isOutOfRealm };
        }
        return f;
      });
      return { ...group, filters: updatedFilters };
    });
    if (changed) statGroups = updated;
  }

  $: {
    let fvChanged = false;
    let gcChanged = false;
    const hasInitialFilters = Boolean(
      initialPayload &&
        typeof initialPayload === "object" &&
        initialPayload.query,
    );
    for (const group of currentFilterGroups) {
      if (group.id === "status_filters") continue;
      if (!filterValues[group.id]) {
        filterValues[group.id] = {};
        fvChanged = true;
      }
      if (groupCollapsed[group.id] === undefined) {
        // When loading in payload, absent filter group -> collapsed/disabled (true)
        groupCollapsed[group.id] = hasInitialFilters
          ? true
          : Boolean(group.hidden);
        gcChanged = true;
      }
      if (Array.isArray(group.filters)) {
        for (const f of group.filters) {
          if (!filterValues[group.id][f.id]) {
            filterValues[group.id][f.id] = {};
            fvChanged = true;
          }
        }
      }
    }
    if (fvChanged) filterValues = { ...filterValues };
    if (gcChanged) groupCollapsed = { ...groupCollapsed };
  }

  // Sorting Options Catalog
  $: sortableStatGroups = statGroups
    .filter((g) => ["count", "weight", "weight2"].includes(g.type))
    .map((g, idx) => {
      const typeLabel =
        g.type === "weight"
          ? "Weighted Sum"
          : g.type === "weight2"
            ? "Weighted Sum 2"
            : "Count";
      return {
        id: `group:${g.id}`,
        category: "group" as const,
        label: `Stat Group #${idx + 1} (${typeLabel})`,
      };
    });

  // Realm-specific map
  $: activeSortMap = realm === "poe2" ? sortOptions2 : sortOptions;

  // Price sort key, derived from the active realm's map
  $: sortPrice = (() => {
    if (activeSortMap.has("price")) return "filter:price";
    for (const [key, label] of activeSortMap) {
      if (/price/i.test(key) || /price/i.test(label)) return `filter:${key}`;
    }
    return "filter:price";
  })();

  $: sortableFilterFields = (() => {
    const list: SortOptionItem[] = [];
    for (const [key, label] of activeSortMap) {
      list.push({ id: `filter:${key}`, category: "filter", label });
    }
    if (!list.some((o) => o.id === sortPrice)) {
      list.unshift({
        id: sortPrice,
        category: "filter",
        label: "Buyout Price",
      });
    }
    return list;
  })();

  // Reset to price if the current filter key doesn't exist in this realm
  $: if (
    sortKey.startsWith("filter:") &&
    !sortableFilterFields.some((o) => o.id === sortKey)
  ) {
    sortKey = sortPrice;
  }

  $: sortableStats = flatStats.map((s) => ({
    id: `stat:${s.id}`,
    category: "stat" as const,
    label: s.text,
    tag: s.groupLabel || s.type,
  }));

  $: allSortOptions = [
    ...sortableStatGroups,
    ...sortableFilterFields,
    ...sortableStats,
  ];

  $: computedDisplayName = computeDisplayName(
    title,
    selectedItem,
    searchQuery,
    filterValues,
    realm,
    initialDisplayName,
    allItemEntries,
    allKnownFilterGroups,
  );

  function tryHydrateItem() {
    if (itemHydrated) return;
    const q = initialPayload?.query;
    if (!q) {
      itemHydrated = true;
      return;
    }

    if (typeof q.term === "string" && q.term.trim() !== "") {
      selectedItem = null;
      searchQuery = q.term.trim();
      itemHydrated = true;
      return;
    }

    const hasQueryItem = Boolean(q.name || q.type);
    if (!hasQueryItem) {
      itemHydrated = true;
      return;
    }
    if (!allItemEntries || allItemEntries.length === 0) return;

    const matchedIdx = findEntryIndexByQuery(allItemEntries, q);
    if (matchedIdx >= 0) {
      selectedItem = allItemEntries[matchedIdx];
      searchQuery = getItemDisplayName(selectedItem);
    } else {
      selectedItem = null;
      searchQuery = "";
    }
    itemHydrated = true;
  }

  async function hydrateFromPayload() {
    if (!initialPayload) {
      hasHydrated = true;
      itemHydrated = true;
      await tick();
      isReadyForAutoSave = true;
      return;
    }

    if (initialPayload.league && !league) {
      league = initialPayload.league;
    }

    if (initialPayload.query?.status?.option) {
      statusOption = initialPayload.query.status.option;
    }

    const payloadFilters =
      initialPayload.query?.filters &&
      typeof initialPayload.query.filters === "object"
        ? (initialPayload.query.filters as Record<string, any>)
        : {};

    // Filter group hydration rules:
    // - if filter group isn't present -> collapsed/disabled (true)
    // - if present but no `disabled` field -> enabled (false)
    // - else use `disabled` field to decide
    for (const group of currentFilterGroups) {
      if (group.id === "status_filters") continue;
      if (!Object.prototype.hasOwnProperty.call(payloadFilters, group.id)) {
        groupCollapsed[group.id] = true;
      }
    }

    for (const [groupId, gData] of Object.entries(payloadFilters)) {
      if (groupId === "status_filters") continue;
      if (!gData || typeof gData !== "object") {
        groupCollapsed[groupId] = true;
        continue;
      }
      groupCollapsed[groupId] =
        gData.disabled === undefined ? false : Boolean(gData.disabled);

      if (!filterValues[groupId]) filterValues[groupId] = {};
      if (gData.filters) {
        for (const [filterId, fVal] of Object.entries(
          gData.filters as Record<string, any>,
        )) {
          filterValues[groupId][filterId] = { ...(fVal || {}) };
        }
      }
    }
    filterValues = { ...filterValues };
    groupCollapsed = { ...groupCollapsed };

    if (initialPayload.query?.stats !== undefined) {
      if (
        Array.isArray(initialPayload.query.stats) &&
        initialPayload.query.stats.length > 0
      ) {
        statGroups = initialPayload.query.stats.map((sg: any, idx: number) => ({
          id: `stat_group_${idx}_${Date.now()}`,
          type: sg.type || "and",
          collapsed: sg.collapsed ?? sg.disabled ?? false,
          value: sg.value ? { ...sg.value } : undefined,
          filters: (sg.filters || []).map((f: any) => ({
            id: f.id,
            value: f.value ? { ...f.value } : {},
            disabled: f.disabled ?? false,
          })),
        }));
      } else {
        statGroups = [];
      }
    }

    const rawSort = initialPayload.sort;
    if (rawSort && typeof rawSort === "object") {
      const [sField, sDir] = Object.entries(rawSort)[0] || [];
      if (sField) {
        sortDirection = sDir === "desc" ? "desc" : "asc";
        if (sField.startsWith("statgroup.")) {
          const idx = parseInt(sField.replace("statgroup.", ""), 10);
          if (!isNaN(idx) && statGroups[idx]) {
            sortKey = `group:${statGroups[idx].id}`;
          }
        } else if (sField.startsWith("stat.")) {
          sortKey = `stat:${sField.replace("stat.", "")}`;
        } else {
          sortKey = `filter:${sField}`;
        }
      }
    }

    tryHydrateItem();
    hasHydrated = true;
    await tick();
    isReadyForAutoSave = true;
  }

  $: if (!hasHydrated) {
    hydrateFromPayload();
  }

  $: if (!itemHydrated && allItemEntries.length > 0) {
    tryHydrateItem();
  }

  $: if (
    hasHydrated &&
    sortKey.startsWith("group:") &&
    !statGroups.some((g) => `group:${g.id}` === sortKey)
  ) {
    sortKey = "filter:price";
  }

  function handleResetForm() {
    title = "";
    isEditingTitle = false;
    initialDisplayName = "";
    initialPayload = null;

    selectedItem = null;
    searchQuery = "";
    isItemDropdownOpen = false;
    openTopDropdown = null;

    displayOptions = normalizeDisplayOptions(null);
    currency = DEFAULT_CURRENCY;
    searchOnLoad = DEFAULT_SEARCH_ON_LOAD;

    const defaultOpt =
      statusOptions.find((o) => o.id === "securable") || statusOptions[0];
    statusOption = defaultOpt?.id ?? "";

    sortKey = "filter:price";
    sortDirection = "asc";
    isSortDropdownOpen = false;
    isAddGroupMenuOpen = false;

    const resetFV: Record<string, Record<string, any>> = {};
    const resetGC: Record<string, boolean> = {};
    for (const group of currentFilterGroups) {
      if (group.id === "status_filters") continue;
      resetFV[group.id] = {};
      resetGC[group.id] = Boolean(group.hidden);
      if (Array.isArray(group.filters)) {
        for (const f of group.filters) {
          resetFV[group.id][f.id] = {};
        }
      }
    }
    filterValues = resetFV;
    groupCollapsed = resetGC;

    statGroups = [
      { id: "stat_group_default", type: "and", collapsed: false, filters: [] },
    ];

    autoSave();
  }

  function startResize(e: PointerEvent) {
    isResizing = true;
    e.preventDefault();
    window.addEventListener("pointermove", handleResize);
    window.addEventListener("pointerup", stopResize);
  }

  function handleResize(e: PointerEvent) {
    if (!isResizing) return;
    drawerWidth = Math.max(460, Math.min(window.innerWidth - 60, e.clientX));
  }

  function stopResize() {
    if (!isResizing) return;
    isResizing = false;
    window.removeEventListener("pointermove", handleResize);
    window.removeEventListener("pointerup", stopResize);
    try {
      window.localStorage.setItem(
        DRAWER_WIDTH_STORAGE_KEY,
        String(Math.round(drawerWidth)),
      );
    } catch {
      // Ignore storage access errors
    }
  }

  function handleFilterChange(
    groupId: string,
    filterId: string,
    field: string,
    val: any,
  ) {
    if (!filterValues[groupId]) filterValues[groupId] = {};
    if (!filterValues[groupId][filterId]) filterValues[groupId][filterId] = {};
    if (val === "" || val === null || val === undefined) {
      delete filterValues[groupId][filterId][field];
    } else {
      filterValues[groupId][filterId][field] = val;
    }
    filterValues = { ...filterValues };
  }

  function getPayloads() {
    const resolvedLeague = resolveValidLeague(league, rawLeagues, realm);
    const payloads = buildPayloads({
      initialPayload,
      statGroups,
      realm,
      statusOption,
      selectedItem,
      searchQuery,
      filterValues,
      groupCollapsed,
      renderedFilterGroups,
      allKnownFilterGroups,
      sortKey,
      sortDirection,
    });

    if (payloads.payload && resolvedLeague) {
      payloads.payload.league = resolvedLeague;
    }
    if (payloads.full_payload && resolvedLeague) {
      payloads.full_payload.league = resolvedLeague;
    }

    return payloads;
  }

  let autoSaveTimeout: ReturnType<typeof setTimeout>;
  function autoSave() {
    if (!hasHydrated || !isReadyForAutoSave) return;
    clearTimeout(autoSaveTimeout);
    autoSaveTimeout = setTimeout(() => saveWithoutSearch(), 60);
  }

  $: if (
    isReadyForAutoSave &&
    (title !== undefined ||
      realm !== undefined ||
      league !== undefined ||
      $currentLanguage !== undefined ||
      statusOption !== undefined ||
      sortKey !== undefined ||
      sortDirection !== undefined ||
      selectedItem !== undefined ||
      searchQuery !== undefined ||
      filterValues !== undefined ||
      groupCollapsed !== undefined ||
      statGroups !== undefined ||
      displayOptions !== undefined ||
      currency !== undefined ||
      searchOnLoad !== undefined)
  ) {
    autoSave();
  }

  function handleSearchAndClose() {
    clearTimeout(autoSaveTimeout);
    const resolvedLeague = resolveValidLeague(league, rawLeagues, realm);
    const { payload, full_payload } = getPayloads();
    dispatch("save_and_search", {
      title,
      displayName: computedDisplayName,
      realm,
      league: resolvedLeague,
      payload,
      full_payload,
      close: true,
      displayOptions,
      currency,
      searchOnLoad,
    });
    dispatch("close");
  }

  function handleSearchOnly() {
    clearTimeout(autoSaveTimeout);
    const resolvedLeague = resolveValidLeague(league, rawLeagues, realm);
    const { payload, full_payload } = getPayloads();
    dispatch("save_and_search", {
      title,
      displayName: computedDisplayName,
      realm,
      league: resolvedLeague,
      payload,
      full_payload,
      close: false,
      displayOptions,
      currency,
      searchOnLoad,
    });
  }

  export function saveWithoutSearch() {
    clearTimeout(autoSaveTimeout);
    const resolvedLeague = resolveValidLeague(league, rawLeagues, realm);
    const { payload, full_payload } = getPayloads();
    dispatch("save_only", {
      title,
      displayName: computedDisplayName,
      realm,
      league: resolvedLeague,
      payload,
      full_payload,
      displayOptions,
      currency,
      searchOnLoad,
    });
  }

  function handleCloseWithoutSearch() {
    saveWithoutSearch();
    dispatch("close");
  }

  onDestroy(() => {
    clearTimeout(autoSaveTimeout);
    if (typeof window !== "undefined") {
      window.removeEventListener("pointermove", handleResize);
      window.removeEventListener("pointerup", stopResize);
    }
  });

  function handleWindowClick(e: MouseEvent) {
    const target = e.target as HTMLElement;
    if (!target.closest(".autocomplete-wrapper")) isItemDropdownOpen = false;
    if (!target.closest(".add-group-menu-wrapper")) isAddGroupMenuOpen = false;
    if (!target.closest(".sort-combobox-wrapper")) isSortDropdownOpen = false;
    if (!target.closest(".top-custom-dropdown")) openTopDropdown = null;
  }

  function handleWindowKeyDown(e: KeyboardEvent) {
    const target =
      (e.target as HTMLElement) || (document.activeElement as HTMLElement);
    const isInsideDrawer = Boolean(target?.closest?.(".drawer"));

    if (e.key === "Escape") {
      if (isEditingTitle) {
        isEditingTitle = false;
        e.preventDefault();
        return;
      }
      if (openTopDropdown) {
        openTopDropdown = null;
        e.preventDefault();
        return;
      }
      if (isItemDropdownOpen) {
        isItemDropdownOpen = false;
        e.preventDefault();
        return;
      }
      if (isSortDropdownOpen) {
        isSortDropdownOpen = false;
        e.preventDefault();
        return;
      }
      if (isAddGroupMenuOpen) {
        isAddGroupMenuOpen = false;
        e.preventDefault();
        return;
      }
      e.preventDefault();
      handleCloseWithoutSearch();
      return;
    }

    if (e.key === "Enter" && isInsideDrawer) {
      if (isEditingTitle) {
        isEditingTitle = false;
        e.preventDefault();
        return;
      }
      if (isItemDropdownOpen || isSortDropdownOpen || openTopDropdown) {
        return;
      }
      e.preventDefault();
      if (e.shiftKey) handleSearchAndClose();
      else handleSearchOnly();
    }
  }

  $: activeRealmLabel =
    REALM_OPTIONS.find((r) => r.id === realm)?.text || "PoE";
  $: activeLeagueLabel =
    availableLeagues.find((l) => l.id.toString() === league)?.text ||
    league ||
    "League";
  $: activeStatusLabel =
    statusOptions.find((o) => o.id === statusOption)?.text ||
    statusOption ||
    "Status";
</script>

<svelte:window on:click={handleWindowClick} on:keydown={handleWindowKeyDown} />

<aside class="drawer" style="width: {drawerWidth}px;" on:wheel|stopPropagation>
  <div
    class="resize-handle"
    on:pointerdown={startResize}
    title="Drag to resize"
  ></div>

  <DrawerHeader
    bind:title
    bind:isEditingTitle
    {computedDisplayName}
    on:reset={handleResetForm}
    on:close={handleCloseWithoutSearch}
  />
  {#if $isLoading}
    <div class="loading-banner" role="status" aria-live="polite">
      <span class="loading-spinner"></span>
      <span>Fetching trade data...</span>
    </div>
  {/if}
  <form on:submit|preventDefault={handleSearchOnly}>
    <div class="scroll-area" on:wheel|stopPropagation>
      <div class="top-bar">
        <div class="top-row-1">
          <ItemSearchCombobox
            bind:this={itemComboboxRef}
            {allItemEntries}
            bind:selectedItem
            bind:searchQuery
            bind:isOpen={isItemDropdownOpen}
            on:select={(e) => handleUserItemSelect(e.detail)}
            on:clear={() => handleUserItemSelect(null)}
          />
        </div>

        <div class="top-row-2">
          <!-- Realm Custom Dropdown -->
          <div class="top-field flex-realm top-custom-dropdown">
            <button
              type="button"
              id="tile-realm"
              class="custom-dropdown-trigger"
              aria-label="Realm"
              aria-expanded={openTopDropdown === "realm"}
              on:click={() =>
                (openTopDropdown =
                  openTopDropdown === "realm" ? null : "realm")}
            >
              <span class="trigger-label">{activeRealmLabel}</span>
              <span class="trigger-arrow">▾</span>
            </button>
            {#if openTopDropdown === "realm"}
              <ul class="dropdown" on:wheel|stopPropagation>
                {#each REALM_OPTIONS as rOpt}
                  <li
                    class:selected={rOpt.id === realm}
                    on:mousedown|preventDefault={() => {
                      realm = rOpt.id;
                      openTopDropdown = null;
                    }}
                  >
                    {rOpt.text}
                  </li>
                {/each}
              </ul>
            {/if}
          </div>

          <!-- League Custom Dropdown -->
          <div class="top-field flex-league top-custom-dropdown">
            <button
              type="button"
              id="tile-league"
              class="custom-dropdown-trigger"
              aria-label="League"
              aria-expanded={openTopDropdown === "league"}
              on:click={() =>
                (openTopDropdown =
                  openTopDropdown === "league" ? null : "league")}
            >
              <span class="trigger-label">{activeLeagueLabel}</span>
              <span class="trigger-arrow">▾</span>
            </button>
            {#if openTopDropdown === "league" && availableLeagues.length > 0}
              <ul class="dropdown" on:wheel|stopPropagation>
                {#each availableLeagues as l}
                  <li
                    class:selected={l.id.toString() === league}
                    on:mousedown|preventDefault={() => {
                      league = l.id.toString();
                      openTopDropdown = null;
                    }}
                  >
                    {l.text}
                  </li>
                {/each}
              </ul>
            {/if}
          </div>

          <!-- Status Custom Dropdown -->
          {#if statusOptions.length > 0}
            <div class="top-field flex-status top-custom-dropdown">
              <button
                type="button"
                id="tile-status"
                class="custom-dropdown-trigger"
                aria-label="Status"
                aria-expanded={openTopDropdown === "status"}
                on:click={() =>
                  (openTopDropdown =
                    openTopDropdown === "status" ? null : "status")}
              >
                <span class="trigger-label">{activeStatusLabel}</span>
                <span class="trigger-arrow">▾</span>
              </button>
              {#if openTopDropdown === "status"}
                <ul class="dropdown" on:wheel|stopPropagation>
                  {#each statusOptions as opt}
                    <li
                      class:selected={opt.id === statusOption}
                      on:mousedown|preventDefault={() => {
                        statusOption = opt.id ?? "";
                        openTopDropdown = null;
                      }}
                    >
                      {opt.text}
                    </li>
                  {/each}
                </ul>
              {/if}
            </div>
          {/if}

          <div class="top-field flex-sort">
            <SortCombobox
              bind:sortKey
              bind:sortDirection
              bind:isOpen={isSortDropdownOpen}
              {allSortOptions}
            />
          </div>
        </div>
      </div>

      <div class="main-columns">
        <div class="left-column">
          <div class="groups-section">
            <div class="filter-groups">
              {#each renderedFilterGroups as group (group.id)}
                <FilterGroup
                  {group}
                  {realm}
                  values={filterValues[group.id] || {}}
                  collapsed={groupCollapsed[group.id] ?? true}
                  {uniqueItems}
                  on:toggle={() => {
                    groupCollapsed[group.id] = !groupCollapsed[group.id];
                    groupCollapsed = { ...groupCollapsed };
                  }}
                  on:change={(e) =>
                    handleFilterChange(
                      group.id,
                      e.detail.filterId,
                      e.detail.field,
                      e.detail.value,
                    )}
                />
              {/each}
            </div>
          </div>
          <DisplayOptionsGroup
            bind:displayOptions
            bind:currency
            bind:searchOnLoad
            {realm}
            on:change={autoSave}
          />
        </div>

        <StatGroupsSection
          bind:statGroups
          bind:isAddGroupMenuOpen
          {currentStatCatalog}
          realm={realm === "poe2" ? "poe2" : "poe"}
          on:deleteGroup={(e) => {
            statGroups = statGroups.filter((g) => g.id !== e.detail);
            if (sortKey === `group:${e.detail}`) sortKey = "filter:price";
          }}
          on:addGroup={(e) => {
            statGroups = [
              ...trimTrailingEmptyGroup(statGroups),
              {
                id: `stat_group_${Date.now()}`,
                type: e.detail,
                collapsed: false,
                filters: [],
              },
            ];
          }}
        />
      </div>
    </div>

    <div class="actions">
      <button
        type="button"
        class="btn-search-close"
        on:click={handleSearchAndClose}
        title="Shortcut: Shift + Enter"
      >
        Search & Close
      </button>
      <button
        type="button"
        class="primary"
        on:click={handleSearchOnly}
        title="Shortcut: Enter"
      >
        Search
      </button>
    </div>
  </form>
</aside>

<style>
  /* Base Drawer Container */
  .drawer {
    position: absolute;
    top: 0;
    left: 0;
    height: 100%;
    min-width: 460px;
    max-width: 95vw;
    background-color: #000000;
    border-right: 1px solid #777777;
    border-radius: 0px;
    z-index: 500;
    box-shadow: 6px 0 24px rgba(0, 0, 0, 0.85);
    display: flex;
    flex-direction: column;
    color: #d3d3d3;
    font-family: var(--font-styled);
    font-size: var(--font-size-sm);
    line-height: var(--leading-normal);
    box-sizing: border-box;
    overscroll-behavior: contain;
    container-type: inline-size;
    container-name: drawer;
  }

  .resize-handle {
    position: absolute;
    top: 0;
    right: -4px;
    width: 7px;
    height: 100%;
    cursor: col-resize;
    z-index: 1001;
    background: transparent;
    transition: background 0.15s ease;
  }

  .resize-handle:hover,
  .resize-handle:active {
    background: #777777;
  }

  form {
    display: flex;
    flex-direction: column;
    flex: 1;
    overflow: hidden;
    width: 100%;
  }

  .scroll-area {
    padding: 0.5rem;
    overflow-y: auto;
    overscroll-behavior: contain;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    flex: 1;
    width: 100%;
    box-sizing: border-box;
  }

  .scroll-area::-webkit-scrollbar {
    width: 6px;
  }
  .scroll-area::-webkit-scrollbar-track {
    background: #000000;
  }
  .scroll-area::-webkit-scrollbar-thumb {
    background: #555555;
  }

  .top-bar {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    background: transparent !important;
    padding: 0 !important;
    border: none !important;
    border-radius: 0px;
    width: 100%;
    box-sizing: border-box;
  }

  .top-row-1 {
    width: 100%;
  }

  .top-row-2 {
    display: flex;
    gap: 0.4rem;
    align-items: center;
    width: 100%;
    min-width: 0;
  }

  .top-field {
    display: flex;
    min-width: 0;
    position: relative;
  }

  .top-field:focus-within {
    z-index: 50;
  }

  .flex-realm {
    flex: 0 0 75px;
    min-width: 65px;
  }

  .flex-league {
    flex: 1.2 1 115px;
    min-width: 85px;
  }

  .flex-status {
    flex: 1.3 1 125px;
    min-width: 95px;
  }

  .flex-sort {
    flex: 1.4 1 135px;
    min-width: 110px;
  }

  .custom-dropdown-trigger {
    font-family: var(--font-styled) !important;
    font-size: var(--font-size-sm) !important;
    height: 26px !important;
    line-height: var(--leading-normal) !important;
    background-color: #000000 !important;
    border: 1px solid var(--color-mod-pseudo) !important;
    border-radius: 0px !important;
    color: #ffffff !important;
    padding: 1px 1.25rem 1px 6px !important;
    outline: none;
    min-width: 0;
    width: 100%;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    justify-content: flex-start;
    cursor: pointer;
    text-align: left;
  }

  .custom-dropdown-trigger:hover,
  .custom-dropdown-trigger:focus,
  .custom-dropdown-trigger[aria-expanded="true"] {
    border-color: #ffffff !important;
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

  .trigger-arrow {
    position: absolute;
    right: 4px;
    top: 50%;
    transform: translateY(-50%);
    color: #777777;
    font-size: 10px;
    line-height: 1;
    pointer-events: none;
  }

  .custom-dropdown-trigger:hover .trigger-arrow {
    color: #ffffff;
  }

  .top-custom-dropdown .dropdown {
    position: absolute;
    top: 100%;
    left: 0;
    right: 0;
    min-width: 100%;
    max-height: 260px;
    overflow-y: auto;
    overscroll-behavior: contain;
    margin: 2px 0 0 0;
    list-style: none;
    scrollbar-width: thin;
    scrollbar-color: #555555 #000000;
  }

  .main-columns {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 0.5rem;
    width: 100%;
    background: transparent !important;
    border: none !important;
    padding: 0 !important;
    box-sizing: border-box;
  }

  @container drawer (min-width: 820px) {
    .main-columns {
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      align-items: start;
    }
  }

  .groups-section,
  .filter-groups {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    width: 100%;
    min-width: 0;
    background: transparent !important;
    border: none !important;
    padding: 0 !important;
    box-sizing: border-box;
  }

  .filter-groups :global(.is-modified),
  .filter-groups :global([data-modified="true"]) {
    color: var(--selected-opt-color, #ffffff) !important;
    border-color: #ffffff !important;
  }

  .drawer :global(.combobox-dropdown),
  .drawer :global(.autocomplete-dropdown),
  .drawer :global(.dropdown-menu),
  .drawer :global(.sort-dropdown),
  .drawer :global(.popover-menu),
  .drawer :global(.dropdown) {
    background: #000000 !important;
    border: 1px solid #ffffff !important;
    border-radius: 0px !important;
    padding: 1px 0 !important;
    z-index: 1000 !important;
    box-sizing: border-box !important;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.85) !important;
  }

  .drawer :global(.combobox-option),
  .drawer :global(.autocomplete-option),
  .drawer :global(.dropdown-item),
  .drawer :global(.option-row),
  .drawer :global(.dropdown li) {
    font-family: var(--font-styled) !important;
    font-size: var(--font-size-sm) !important;
    color: var(--color-tier-neutral) !important;
    background: #000000 !important;
    padding: 1px 3px !important;
    line-height: var(--leading-normal) !important;
    cursor: pointer !important;
    border-radius: 0px !important;
    white-space: nowrap !important;
    overflow: hidden !important;
    text-overflow: ellipsis !important;
    display: flex;
    align-items: center;
    min-height: 18px;
  }

  .drawer :global(.combobox-option.selected),
  .drawer :global(.combobox-option[aria-selected="true"]),
  .drawer :global(.autocomplete-option.selected),
  .drawer :global(.dropdown-item.selected),
  .drawer :global(.dropdown li.selected) {
    background: #000000 !important;
    color: #ffffff !important;
  }

  .drawer :global(.combobox-option:hover),
  .drawer :global(.combobox-option:focus),
  .drawer :global(.autocomplete-option:hover),
  .drawer :global(.autocomplete-option:focus),
  .drawer :global(.dropdown-item:hover),
  .drawer :global(.dropdown-item:focus),
  .drawer :global(.option-row:hover),
  .drawer :global(.dropdown li:hover),
  .drawer :global(.dropdown li.highlighted) {
    background: #545454 !important;
    color: #ffffff !important;
  }

  .drawer :global(.dropdown li.unique) {
    color: var(--color-rarity-unique) !important;
  }

  .drawer :global(.dropdown li.unique:hover),
  .drawer :global(.dropdown li.unique.highlighted) {
    background: #545454 !important;
    color: #db792f !important;
  }

  .actions {
    padding: 0.5rem;
    background: #000000;
    border-top: 1px solid #777777;
    display: flex;
    gap: 0.5rem;
    flex-shrink: 0;
  }

  .actions button {
    font-family: var(--font-styled) !important;
    font-size: var(--font-size-sm);
    height: 26px;
    line-height: 1;
    flex: 1;
    padding: 2px 8px;
    border-radius: 0px !important;
    cursor: pointer;
    border: 1px solid var(--color-mod-pseudo);
    background: #000000;
    color: #ffffff;
    text-align: center;
    transition:
      background 0.1s ease,
      border-color 0.1s ease;
  }

  .actions button:hover,
  .actions button:focus {
    border-color: #ffffff;
    outline: none;
  }

  .actions button.btn-search-close {
    background: #000000;
    color: #ffffff;
    border-color: var(--color-mod-pseudo);
  }

  .actions button.primary {
    background-color: #000000 !important;
    border: 1px solid #ffffff !important;
    color: #ffffff !important;
  }

  .actions button.primary:hover,
  .actions button.primary:focus {
    background-color: #000000 !important;
    border-color: #ffffff !important;
    color: #ffffff !important;
  }

  .left-column {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    min-width: 0;
  }

  .loading-banner {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.4rem 0.6rem;
    background-color: #111111;
    border-bottom: 1px solid #777777;
    color: #ffffff;
    font-family: var(--font-styled);
    font-size: var(--font-size-sm);
    flex-shrink: 0;
  }

  .loading-spinner {
    width: 10px;
    height: 10px;
    border: 2px solid #555555;
    border-top-color: #ffffff;
    border-radius: 50%;
    display: inline-block;
    animation: drawer-spin 0.7s linear infinite;
  }

  @keyframes drawer-spin {
    to {
      transform: rotate(360deg);
    }
  }
</style>
