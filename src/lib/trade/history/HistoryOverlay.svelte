<!-- src/lib/trade/history/HistoryOverlay.svelte -->
<script lang="ts">
  import { invoke } from "@tauri-apps/api/core";
  import SearchItemRow from "$lib/searchTile/SearchItemRow.svelte";
  import { leaguesAll } from "$lib/trade/tradeStore";
  import { REALM_OPTIONS, type League, type Realm } from "$lib/types/leagues";
  import type { TradeFetchResult } from "$lib/types/tradeItem";
  import { convertCurrency, pricingRevision } from "$lib/trade/pricing";

  let {
    open = false,
    onClose,
  }: {
    open: boolean;
    onClose: () => void;
  } = $props();

  interface HistoryPrice {
    amount: number;
    currency: string;
    type?: string;
  }

  interface HistoryItem {
    time: string;
    item_id: string;
    item: any;
    price?: HistoryPrice | null;
  }

  interface RefreshStatus {
    status: string;
    message: string | null;
    added_items: number;
  }

  interface HistoryFetchResponse {
    saves: HistoryItem[][];
    last_refreshed_unix: number | null;
    refresh_interval_mins: number | null;
    next_refresh_unix: number | null;
  }

  interface ExpiredLeagueInfo {
    realm: string;
    league: string;
  }

  interface EnrichedEntry {
    index: number;
    raw: HistoryItem;
    ts: number;
    divineValue: number | null;
    cumulativeDivine: number | null;
    tradeResult: TradeFetchResult;
  }

  interface AgeGroup {
    label: string;
    entries: EnrichedEntry[];
  }

  // ---------------------------------------------------------------------------
  // Sidebar & View State
  // ---------------------------------------------------------------------------
  let selectedRealm = $state<Realm>("poe2");
  let selectedLeague = $state<string>("");
  let expiredLeagues = $state<ExpiredLeagueInfo[]>([]);
  let openDropdown = $state<"realm" | "league" | "segment" | null>(null);

  let segments = $state<HistoryItem[][]>([]);
  let selectedSegmentIdx = $state<number>(0);
  let viewMode = $state<"list" | "timeline">("list");
  let summaryMode = $state<boolean>(false);
  let minDivineInput = $state<string>("");
  let maxDivineInput = $state<string>("");
  let selectedItemId = $state<string | null>(null);

  let lastRefreshedUnix = $state<number | null>(null);
  let isRefreshing = $state(false);
  let isFetching = $state(false);
  let statusMessage = $state<string>("");
  let statusError = $state<boolean>(false);

  // Timeline brush range [0..1] across [oldestTs .. nowTs]
  let rangeStart = $state<number>(0);
  let rangeEnd = $state<number>(1);
  let nowTs = $state<number>(Date.now());
  let draggingBrush = $state<"left" | "right" | "window" | null>(null);
  let dragOriginX = 0;
  let dragOriginStart = 0;
  let dragOriginEnd = 1;
  let overviewEl = $state<HTMLDivElement | null>(null);

  // Timeline hover tooltip state (renders full SearchItemRow)
  let hoveredEntry = $state<EnrichedEntry | null>(null);
  let hoverClientPos = $state<{ x: number; y: number }>({ x: 0, y: 0 });
  let tooltipEl = $state<HTMLDivElement | null>(null);

  // ---------------------------------------------------------------------------
  // Realm, League & Filter Parsing
  // ---------------------------------------------------------------------------
  function formatLeagueDisplayName(raw: string): string {
    return raw.replace(/\b\w/g, (ch) => ch.toUpperCase());
  }

  const availableLeagues = $derived(
    ($leaguesAll || []).filter((l: League) => l.realm === selectedRealm),
  );

  const realmExpiredLeagues = $derived.by(() => {
    const liveIds = new Set(
      availableLeagues.map((l) => String(l.id).toLowerCase()),
    );
    return expiredLeagues.filter(
      (e) =>
        e.realm.toLowerCase() === selectedRealm.toLowerCase() &&
        !liveIds.has(e.league.toLowerCase()),
    );
  });

  const activeRealmLabel = $derived(
    REALM_OPTIONS.find((r) => r.id === selectedRealm)?.text || selectedRealm,
  );

  const resolvedLeague = $derived.by(() => {
    const target = selectedLeague.toLowerCase();
    const liveFound = availableLeagues.find(
      (l: League) => String(l.id).toLowerCase() === target,
    );
    if (liveFound) return String(liveFound.id);

    const expiredFound = realmExpiredLeagues.find(
      (e) => e.league.toLowerCase() === target,
    );
    if (expiredFound) return expiredFound.league;

    if (availableLeagues.length > 0) return String(availableLeagues[0].id);
    if (realmExpiredLeagues.length > 0) return realmExpiredLeagues[0].league;
    return selectedLeague || "Standard";
  });

  const activeLeagueLabel = $derived.by(() => {
    const target = resolvedLeague.toLowerCase();
    const liveFound = availableLeagues.find(
      (l: League) => String(l.id).toLowerCase() === target,
    );
    if (liveFound) return liveFound.text || String(liveFound.id);

    const expiredFound = realmExpiredLeagues.find(
      (e) => e.league.toLowerCase() === target,
    );
    if (expiredFound) return formatLeagueDisplayName(expiredFound.league);

    return resolvedLeague || "Standard";
  });

  function parseFilterNumber(raw: unknown): number | null {
    const trimmed = String(raw ?? "")
      .trim()
      .replace(",", ".");
    if (!trimmed) return null;
    const n = Number(trimmed);
    return Number.isFinite(n) && n >= 0 ? n : null;
  }

  const parsedMinDivine = $derived(parseFilterNumber(minDivineInput));
  const parsedMaxDivine = $derived(parseFilterNumber(maxDivineInput));

  const hasPriceFilter = $derived(
    parsedMinDivine !== null || parsedMaxDivine !== null,
  );

  function matchesPriceFilter(
    divineValue: number | null,
    minDiv: number | null,
    maxDiv: number | null,
  ): boolean {
    if (minDiv === null && maxDiv === null) return true;
    if (divineValue === null || !Number.isFinite(divineValue)) return false;
    if (minDiv !== null && divineValue < minDiv) return false;
    if (maxDiv !== null && divineValue > maxDiv) return false;
    return true;
  }

  const historyAgeText = $derived.by(() => {
    if (!lastRefreshedUnix) return "Never updated";
    const diffSec = Math.max(
      0,
      Math.floor((nowTs - lastRefreshedUnix * 1000) / 1000),
    );
    if (diffSec < 60) return "Updated just now";
    const mins = Math.floor(diffSec / 60);
    if (mins < 60) return `Updated ${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `Updated ${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `Updated ${days}d ago`;
  });

  async function loadExpiredLeagues() {
    try {
      const res = await invoke<ExpiredLeagueInfo[]>("get_expired");
      expiredLeagues = Array.isArray(res) ? res : [];
    } catch (err) {
      console.error("Failed to fetch expired leagues:", err);
    }
  }

  // Keep relative timestamps updated only while overlay is open
  $effect(() => {
    if (!open) {
      hoveredEntry = null;
      openDropdown = null;
      return;
    }
    nowTs = Date.now();
    loadExpiredLeagues();
    const timer = setInterval(() => {
      nowTs = Date.now();
    }, 30_000);
    return () => clearInterval(timer);
  });

  $effect(() => {
    if (resolvedLeague && selectedLeague !== resolvedLeague) {
      selectedLeague = resolvedLeague;
    }
  });

  $effect(() => {
    if (!open) return;
    const r = selectedRealm;
    const l = resolvedLeague;
    if (r && l) {
      handleFetchFromBackend(true);
    }
  });

  $effect(() => {
    if (viewMode !== "timeline") {
      hoveredEntry = null;
    }
  });

  // ---------------------------------------------------------------------------
  // Data Enrichment & Divine Value Conversion
  // ---------------------------------------------------------------------------
  const CONVERT_FAILED = -9;

  function toDivineValue(
    price: HistoryPrice | null | undefined,
    league: string,
    realm: Realm,
    _rev: number,
  ): number | null {
    if (!price || typeof price.amount !== "number" || !price.currency) {
      return null;
    }
    if (price.currency === "divine") return price.amount;
    try {
      const converted = convertCurrency(
        price.amount,
        price.currency,
        "divine",
        league,
        realm,
      );
      return Number.isFinite(converted) && converted !== CONVERT_FAILED
        ? converted
        : null;
    } catch {
      return null;
    }
  }

  function toTradeFetchResult(entry: HistoryItem): TradeFetchResult {
    return {
      id: entry.item_id,
      item: entry.item,
      listing: {
        indexed: entry.time,
        account: { name: "" },
        price: entry.price
          ? {
              type: entry.price.type ?? "~price",
              amount: entry.price.amount,
              currency: entry.price.currency,
            }
          : undefined,
      },
    } as unknown as TradeFetchResult;
  }

  const activeSegment = $derived<HistoryItem[]>(
    segments[selectedSegmentIdx] ?? [],
  );

  // Independent of price filter inputs so typing never re-runs currency conversions
  const enrichedItems = $derived.by<EnrichedEntry[]>(() => {
    const rev = $pricingRevision;
    return activeSegment.map((raw, index) => {
      const parsed = Date.parse(raw.time);
      return {
        index,
        raw,
        ts: Number.isFinite(parsed) ? parsed : nowTs,
        divineValue: toDivineValue(
          raw.price,
          resolvedLeague,
          selectedRealm,
          rev,
        ),
        cumulativeDivine: null,
        tradeResult: toTradeFetchResult(raw),
      };
    });
  });

  const filteredItems = $derived.by<EnrichedEntry[]>(() => {
    const minDiv = parsedMinDivine;
    const maxDiv = parsedMaxDivine;
    const matching = enrichedItems
      .filter((e) => matchesPriceFilter(e.divineValue, minDiv, maxDiv))
      .map((e) => ({ ...e, cumulativeDivine: null as number | null }));

    const chronoOrder = matching
      .slice()
      .sort((a, b) => a.ts - b.ts || b.index - a.index);
    let running = 0;
    for (const item of chronoOrder) {
      if (item.divineValue !== null && Number.isFinite(item.divineValue)) {
        running += item.divineValue;
        item.cumulativeDivine = running;
      }
    }
    return matching;
  });

  // Progressive relative age buckets for List mode
  function getAgeBucketLabel(ts: number, currentNow: number): string {
    const diffMs = Math.max(0, currentNow - ts);
    const hours = diffMs / 3_600_000;
    if (hours < 1) return "< 1h ago";
    if (hours < 24) return `${Math.floor(hours)}h ago`;
    const days = hours / 24;
    if (days < 7) return `${Math.floor(days)}d ago`;
    if (days < 30) return `${Math.floor(days / 7)}w ago`;
    return `${Math.floor(days / 30)}mo ago`;
  }

  const groupedByAge = $derived.by<AgeGroup[]>(() => {
    const groups: AgeGroup[] = [];
    for (const entry of filteredItems) {
      const label = getAgeBucketLabel(entry.ts, nowTs);
      const last = groups[groups.length - 1];
      if (last && last.label === label) {
        last.entries.push(entry);
      } else {
        groups.push({ label, entries: [entry] });
      }
    }
    return groups;
  });

  const selectedEntry = $derived<EnrichedEntry | null>(
    filteredItems.find((e) => e.raw.item_id === selectedItemId) ??
      filteredItems[0] ??
      null,
  );

  function getPlottedValue(entry: EnrichedEntry): number | null {
    return summaryMode ? entry.cumulativeDivine : entry.divineValue;
  }

  // ---------------------------------------------------------------------------
  // Timeline Geometry, Icon Scaling & Vertical Min/Max Bounds
  // ---------------------------------------------------------------------------
  const fullTimeBounds = $derived.by(() => {
    if (enrichedItems.length === 0) {
      const end = nowTs;
      return { minTs: end - 3600_000, maxTs: end };
    }
    let min = Infinity;
    for (const e of enrichedItems) {
      if (e.ts < min) min = e.ts;
    }
    const max = Math.max(nowTs, min + 60_000);
    return { minTs: min, maxTs: max };
  });

  const visibleTimeBounds = $derived.by(() => {
    const span = fullTimeBounds.maxTs - fullTimeBounds.minTs;
    const minTs = fullTimeBounds.minTs + span * rangeStart;
    const maxTs = fullTimeBounds.minTs + span * rangeEnd;
    return {
      minTs,
      maxTs: Math.max(maxTs, minTs + 1000),
    };
  });

  const pricedItemsFull = $derived.by(() => {
    return filteredItems
      .map((entry) => ({
        entry,
        val: getPlottedValue(entry),
      }))
      .filter(
        (p): p is { entry: EnrichedEntry; val: number } =>
          p.val !== null && Number.isFinite(p.val),
      )
      .sort((a, b) => a.entry.ts - b.entry.ts || b.entry.index - a.entry.index);
  });

  const fullYBounds = $derived.by(() => {
    if (!summaryMode && hasPriceFilter) {
      let dataMin = Infinity;
      let dataMax = -Infinity;
      for (const p of pricedItemsFull) {
        if (p.val < dataMin) dataMin = p.val;
        if (p.val > dataMax) dataMax = p.val;
      }
      const floor = parsedMinDivine ?? (Number.isFinite(dataMin) ? dataMin : 0);
      const ceil =
        parsedMaxDivine ??
        (Number.isFinite(dataMax) ? dataMax : Math.max(floor + 1, 1));
      return {
        floor,
        ceiling: ceil > floor ? ceil : floor + 0.1,
      };
    }

    let maxVal = 0.1;
    for (const p of pricedItemsFull) {
      if (p.val > maxVal) maxVal = p.val;
    }
    return {
      floor: 0,
      ceiling: maxVal * 1.1,
    };
  });

  const visibleChartData = $derived.by(() => {
    const { minTs, maxTs } = visibleTimeBounds;
    const tSpan = maxTs - minTs || 1;
    const inRange = pricedItemsFull.filter(
      (p) => p.entry.ts >= minTs && p.entry.ts <= maxTs,
    );

    let yFloor = 0;
    let yCeiling = 0.1;

    if (!summaryMode && hasPriceFilter) {
      let dataMin = Infinity;
      let dataMax = -Infinity;
      for (const p of inRange) {
        if (p.val < dataMin) dataMin = p.val;
        if (p.val > dataMax) dataMax = p.val;
      }
      yFloor = parsedMinDivine ?? (Number.isFinite(dataMin) ? dataMin : 0);
      yCeiling =
        parsedMaxDivine ??
        (Number.isFinite(dataMax) ? dataMax : Math.max(yFloor + 1, 1));
      if (yCeiling <= yFloor) yCeiling = yFloor + 0.1;
    } else {
      let maxVal = 0.1;
      for (const p of inRange) {
        if (p.val > maxVal) maxVal = p.val;
      }
      yFloor = 0;
      yCeiling = maxVal * 1.1;
    }

    const ySpan = yCeiling - yFloor || 1;

    // Only keep points strictly inside both X and Y boundaries for icon rendering
    const insideBounds = inRange
      .map(({ entry, val }) => {
        const xPct = ((entry.ts - minTs) / tSpan) * 100;
        const yPct = ((val - yFloor) / ySpan) * 100;
        return { entry, val, xPct, yPct };
      })
      .filter(
        (p) => p.xPct >= 0 && p.xPct <= 100 && p.yPct >= 0 && p.yPct <= 100,
      );

    // Scale icon size (14px..27px) based on cheapest..most expensive visible item (capped at 200d)
    const MIN_ICON_PX = 14;
    const MAX_ICON_PX = 27;
    const MAX_CAP_DIVINES = 200;

    let minItemDiv = Infinity;
    let maxItemDiv = -Infinity;
    for (const p of insideBounds) {
      const dv = p.entry.divineValue;
      if (dv !== null && Number.isFinite(dv)) {
        if (dv < minItemDiv) minItemDiv = dv;
        if (dv > maxItemDiv) maxItemDiv = dv;
      }
    }

    const effectiveMinDiv = Number.isFinite(minItemDiv) ? minItemDiv : 0;
    const effectiveMaxDiv = Number.isFinite(maxItemDiv)
      ? Math.min(maxItemDiv, MAX_CAP_DIVINES)
      : 0;
    const itemDivSpan =
      effectiveMaxDiv > effectiveMinDiv ? effectiveMaxDiv - effectiveMinDiv : 0;

    const points = insideBounds.map(({ entry, val, xPct, yPct }) => {
      const dv = entry.divineValue ?? 0;
      const clampedDv = Math.min(
        Math.max(dv, effectiveMinDiv),
        MAX_CAP_DIVINES,
      );
      const sizeRatio =
        itemDivSpan > 0
          ? Math.sqrt((clampedDv - effectiveMinDiv) / itemDivSpan)
          : dv >= MAX_CAP_DIVINES
            ? 1
            : 0.4;
      const iconPx = Math.round(
        MIN_ICON_PX + sizeRatio * (MAX_ICON_PX - MIN_ICON_PX),
      );

      return {
        entry,
        val,
        xPct,
        yPct,
        iconPx,
      };
    });

    // Un-clamped polyline across all points so lines extend to out-of-bounds neighbors
    // and get clipped at the chart stage border by `.chart-line-svg { overflow: hidden; }`
    const polyline = pricedItemsFull
      .map(({ entry, val }) => {
        const rawX = ((entry.ts - minTs) / tSpan) * 100;
        const rawY = ((val - yFloor) / ySpan) * 100;
        return `${rawX.toFixed(3)},${(100 - rawY).toFixed(3)}`;
      })
      .join(" ");

    return {
      yFloor,
      yCeiling,
      points,
      polyline,
      totalLineCount: pricedItemsFull.length,
    };
  });

  const yTicks = $derived.by(() => {
    const { yFloor, yCeiling } = visibleChartData;
    const span = yCeiling - yFloor;
    return [0, 0.25, 0.5, 0.75, 1].map((ratio) => ({
      ratio,
      value: yFloor + span * ratio,
    }));
  });

  const xTicks = $derived.by(() => {
    const { minTs, maxTs } = visibleTimeBounds;
    return [0, 0.25, 0.5, 0.75, 1].map((ratio) => ({
      ratio,
      ts: minTs + (maxTs - minTs) * ratio,
    }));
  });

  const overviewGeometry = $derived.by(() => {
    if (pricedItemsFull.length === 0) {
      return { polyline: "", areaPath: "" };
    }
    const tSpan = fullTimeBounds.maxTs - fullTimeBounds.minTs || 1;
    const { floor, ceiling } = fullYBounds;
    const ySpan = ceiling - floor || 1;

    let firstX = "0.00";
    let lastX = "0.00";
    const coords = pricedItemsFull.map((p, idx) => {
      const xStr = (
        ((p.entry.ts - fullTimeBounds.minTs) / tSpan) *
        100
      ).toFixed(2);
      if (idx === 0) firstX = xStr;
      if (idx === pricedItemsFull.length - 1) lastX = xStr;
      const normY = Math.min(1, Math.max(0, (p.val - floor) / ySpan));
      const yStr = (100 - normY * 100).toFixed(2);
      return `${xStr},${yStr}`;
    });

    return {
      polyline: coords.join(" "),
      areaPath: `M ${firstX},100 L ${coords.join(" L ")} L ${lastX},100 Z`,
    };
  });

  // Floating tooltip position clamped inside viewport using measured card height
  const tooltipStyle = $derived.by(() => {
    const winW = typeof window !== "undefined" ? window.innerWidth : 1400;
    const winH = typeof window !== "undefined" ? window.innerHeight : 900;
    const cardW = tooltipEl?.offsetWidth || 680;
    const cardH = tooltipEl?.offsetHeight || 260;
    const left = Math.min(
      winW - cardW - 16,
      Math.max(16, hoverClientPos.x + 18),
    );
    const top = Math.min(
      winH - cardH - 16,
      Math.max(16, hoverClientPos.y - 40),
    );
    return `left: ${left}px; top: ${top}px;`;
  });

  // ---------------------------------------------------------------------------
  // Backend Commands
  // ---------------------------------------------------------------------------
  async function handleFetchFromBackend(silent = false) {
    const league = resolvedLeague;
    if (!league) return;
    isFetching = true;
    hoveredEntry = null;
    if (!silent) {
      statusError = false;
      statusMessage = "";
    }
    try {
      const res = await invoke<HistoryFetchResponse>("fetch", {
        realm: selectedRealm,
        league,
      });
      segments = Array.isArray(res?.saves) ? res.saves : [];
      lastRefreshedUnix = res?.last_refreshed_unix ?? null;
      selectedSegmentIdx = 0;
      nowTs = Date.now();
      rangeStart = 0;
      rangeEnd = 1;
      selectedItemId = segments[0]?.[0]?.item_id ?? null;

      if (!silent) {
        const total = segments.reduce((acc, s) => acc + s.length, 0);
        statusError = false;
        statusMessage = `Loaded ${total} item(s).`;
      }
    } catch (err) {
      statusError = true;
      statusMessage = `Fetch failed: ${String(err)}`;
    } finally {
      isFetching = false;
    }
  }

  async function handleRefreshBackend() {
    const league = resolvedLeague;
    if (!league || isRefreshing) return;
    isRefreshing = true;
    statusError = false;
    statusMessage = "Refreshing...";
    try {
      const res = await invoke<RefreshStatus>("refresh", {
        realm: selectedRealm,
        league,
      });
      if (res.status === "success") {
        statusError = false;
        statusMessage = `Refreshed (+${res.added_items} new).`;
        await handleFetchFromBackend(true);
      } else {
        statusError = true;
        statusMessage = res.message || `Status: ${res.status}`;
      }
    } catch (err) {
      statusError = true;
      statusMessage = `Refresh error: ${String(err)}`;
    } finally {
      isRefreshing = false;
    }
  }

  // ---------------------------------------------------------------------------
  // Formatting & Brush Interaction
  // ---------------------------------------------------------------------------
  function formatShortTime(ms: number): string {
    const d = new Date(ms);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function formatDivines(v: number): string {
    if (v >= 1000) return `${(v / 1000).toFixed(1)}k`;
    if (v >= 10) return v.toFixed(1);
    return v.toFixed(2);
  }

  function startBrushDrag(mode: "left" | "right" | "window", e: MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    hoveredEntry = null;
    draggingBrush = mode;
    dragOriginX = e.clientX;
    dragOriginStart = rangeStart;
    dragOriginEnd = rangeEnd;
  }

  function handleWindowMouseMove(e: MouseEvent) {
    if (!open || !draggingBrush || !overviewEl) return;
    const rect = overviewEl.getBoundingClientRect();
    if (rect.width <= 0) return;

    const delta = (e.clientX - dragOriginX) / rect.width;
    const minSpan = 0.02;

    if (draggingBrush === "left") {
      rangeStart = Math.max(
        0,
        Math.min(dragOriginEnd - minSpan, dragOriginStart + delta),
      );
    } else if (draggingBrush === "right") {
      rangeEnd = Math.min(
        1,
        Math.max(dragOriginStart + minSpan, dragOriginEnd + delta),
      );
    } else if (draggingBrush === "window") {
      const span = dragOriginEnd - dragOriginStart;
      let nextStart = dragOriginStart + delta;
      if (nextStart < 0) nextStart = 0;
      if (nextStart + span > 1) nextStart = 1 - span;
      rangeStart = nextStart;
      rangeEnd = nextStart + span;
    }
  }

  function handleWindowMouseUp() {
    draggingBrush = null;
  }

  function handleOverviewClick(e: MouseEvent) {
    if (draggingBrush || !overviewEl) return;
    const rect = overviewEl.getBoundingClientRect();
    const clickRatio = Math.max(
      0,
      Math.min(1, (e.clientX - rect.left) / rect.width),
    );
    const span = rangeEnd - rangeStart;
    let nextStart = clickRatio - span / 2;
    if (nextStart < 0) nextStart = 0;
    if (nextStart + span > 1) nextStart = 1 - span;
    rangeStart = nextStart;
    rangeEnd = nextStart + span;
  }

  function handlePointHover(entry: EnrichedEntry, e: MouseEvent) {
    if (draggingBrush) return;
    hoveredEntry = entry;
    hoverClientPos = { x: e.clientX, y: e.clientY };
  }

  function handleWindowClick(e: MouseEvent) {
    if (!open) return;
    const target = e.target as HTMLElement;
    if (!target.closest(".custom-dropdown-wrapper")) {
      openDropdown = null;
    }
  }

  function handleWindowKeyDown(e: KeyboardEvent) {
    if (!open) return;
    if (e.key === "Escape" && openDropdown) {
      openDropdown = null;
      e.preventDefault();
      e.stopPropagation();
    }
  }
</script>

<svelte:window
  onclick={handleWindowClick}
  onkeydown={handleWindowKeyDown}
  onmousemove={handleWindowMouseMove}
  onmouseup={handleWindowMouseUp}
/>

{#if open}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="history-overlay-backdrop" onclick={onClose}>
    <div
      class="history-overlay-modal"
      role="dialog"
      aria-label="Trade History"
      onclick={(e) => e.stopPropagation()}
    >
      <!-- LEFT SIDEBAR -->
      <aside class="pob-groupbox sidebar">
        <div class="sidebar-header">
          <div class="sidebar-title-wrap">
            <h2>Trade History</h2>
            <span class="history-age-badge">{historyAgeText}</span>
          </div>
          <button
            type="button"
            class="close-overlay-btn"
            onclick={onClose}
            title="Close (Esc)"
          >
            ✕
          </button>
        </div>

        <div class="sidebar-section">
          <span class="field-label">Realm</span>
          <div class="custom-dropdown-wrapper">
            <button
              type="button"
              class="custom-dropdown-trigger"
              aria-expanded={openDropdown === "realm"}
              onclick={() =>
                (openDropdown = openDropdown === "realm" ? null : "realm")}
            >
              <span class="trigger-label">{activeRealmLabel}</span>
              <span class="trigger-arrow">▾</span>
            </button>
            {#if openDropdown === "realm"}
              <ul class="dropdown">
                {#each REALM_OPTIONS as rOpt (rOpt.id)}
                  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
                  <li
                    class:selected={rOpt.id === selectedRealm}
                    onmousedown={(e) => {
                      e.preventDefault();
                      selectedRealm = rOpt.id;
                      openDropdown = null;
                    }}
                  >
                    {rOpt.text}
                  </li>
                {/each}
              </ul>
            {/if}
          </div>
        </div>

        <div class="sidebar-section">
          <span class="field-label">League</span>
          <div class="custom-dropdown-wrapper">
            <button
              type="button"
              class="custom-dropdown-trigger"
              aria-expanded={openDropdown === "league"}
              onclick={() =>
                (openDropdown = openDropdown === "league" ? null : "league")}
            >
              <span class="trigger-label">{activeLeagueLabel}</span>
              <span class="trigger-arrow">▾</span>
            </button>
            {#if openDropdown === "league"}
              <ul class="dropdown">
                {#if availableLeagues.length === 0 && realmExpiredLeagues.length === 0}
                  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
                  <li
                    class:selected={resolvedLeague === "Standard"}
                    onmousedown={(e) => {
                      e.preventDefault();
                      selectedLeague = "Standard";
                      openDropdown = null;
                    }}
                  >
                    Standard
                  </li>
                {:else}
                  {#each availableLeagues as l (l.id)}
                    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
                    <li
                      class:selected={String(l.id).toLowerCase() ===
                        resolvedLeague.toLowerCase()}
                      onmousedown={(e) => {
                        e.preventDefault();
                        selectedLeague = String(l.id);
                        openDropdown = null;
                      }}
                    >
                      {l.text || l.id}
                    </li>
                  {/each}

                  {#if realmExpiredLeagues.length > 0}
                    {#if availableLeagues.length > 0}
                      <li class="dropdown-divider" role="separator"></li>
                    {/if}
                    <li class="dropdown-section-header">Past Leagues:</li>
                    {#each realmExpiredLeagues as exp (exp.league)}
                      <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
                      <li
                        class:selected={exp.league.toLowerCase() ===
                          resolvedLeague.toLowerCase()}
                        onmousedown={(e) => {
                          e.preventDefault();
                          selectedLeague = exp.league;
                          openDropdown = null;
                        }}
                      >
                        {formatLeagueDisplayName(exp.league)}
                      </li>
                    {/each}
                  {/if}
                {/if}
              </ul>
            {/if}
          </div>
        </div>

        {#if segments.length > 1}
          <div class="sidebar-section">
            <span class="field-label">Saved Segment ({segments.length})</span>
            <div class="custom-dropdown-wrapper">
              <button
                type="button"
                class="custom-dropdown-trigger"
                aria-expanded={openDropdown === "segment"}
                onclick={() =>
                  (openDropdown =
                    openDropdown === "segment" ? null : "segment")}
              >
                <span class="trigger-label">
                  Save #{selectedSegmentIdx + 1} ({segments[selectedSegmentIdx]
                    ?.length ?? 0})
                </span>
                <span class="trigger-arrow">▾</span>
              </button>
              {#if openDropdown === "segment"}
                <ul class="dropdown">
                  {#each segments as seg, idx (idx)}
                    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
                    <li
                      class:selected={idx === selectedSegmentIdx}
                      onmousedown={(e) => {
                        e.preventDefault();
                        selectedSegmentIdx = idx;
                        selectedItemId = seg[0]?.item_id ?? null;
                        hoveredEntry = null;
                        rangeStart = 0;
                        rangeEnd = 1;
                        openDropdown = null;
                      }}
                    >
                      Save #{idx + 1} ({seg.length} items)
                    </li>
                  {/each}
                </ul>
              {/if}
            </div>
          </div>
        {/if}

        <div class="sidebar-section">
          <span class="field-label">Price Filter (Divine)</span>
          <div class="price-filter-row">
            <input
              type="text"
              inputmode="decimal"
              autocomplete="off"
              class="text-input price-filter-input"
              bind:value={minDivineInput}
              placeholder="Min"
            />
            <input
              type="text"
              inputmode="decimal"
              autocomplete="off"
              class="text-input price-filter-input"
              bind:value={maxDivineInput}
              placeholder="Max"
            />
            {#if hasPriceFilter}
              <button
                type="button"
                class="pob-button clear-filter-btn"
                title="Clear Price Filter"
                onclick={() => {
                  minDivineInput = "";
                  maxDivineInput = "";
                }}
              >
                ✕
              </button>
            {/if}
          </div>
        </div>

        <div class="sidebar-section">
          <span class="field-label">Display Mode</span>
          <div class="mode-toggle">
            <button
              type="button"
              class="pob-button mode-btn"
              class:active={viewMode === "list"}
              onclick={() => (viewMode = "list")}
            >
              List
            </button>
            <button
              type="button"
              class="pob-button mode-btn"
              class:active={viewMode === "timeline"}
              onclick={() => (viewMode = "timeline")}
            >
              Timeline
            </button>
          </div>
        </div>

        {#if viewMode === "timeline"}
          <div class="sidebar-section">
            <span class="field-label">Graph Value</span>
            <div class="mode-toggle">
              <button
                type="button"
                class="pob-button mode-btn"
                class:active={!summaryMode}
                onclick={() => (summaryMode = false)}
              >
                Single
              </button>
              <button
                type="button"
                class="pob-button mode-btn"
                class:active={summaryMode}
                onclick={() => (summaryMode = true)}
              >
                Summary
              </button>
            </div>
          </div>
        {/if}

        <div class="sidebar-spacer"></div>

        {#if statusMessage}
          <div class="status-box" class:is-error={statusError}>
            {statusMessage}
          </div>
        {/if}

        <div class="sidebar-section actions-stack">
          <button
            type="button"
            class="pob-button action-btn primary-action"
            disabled={isRefreshing}
            onclick={handleRefreshBackend}
          >
            {isRefreshing ? "Refreshing..." : "Refresh (API)"}
          </button>
          <button
            type="button"
            class="pob-button action-btn"
            disabled={isFetching}
            onclick={() => handleFetchFromBackend(false)}
          >
            {isFetching ? "Fetching..." : "Fetch (Local)"}
          </button>
        </div>
      </aside>

      <!-- MAIN WORKSPACE -->
      <main class="workspace">
        {#if enrichedItems.length === 0}
          <div class="pob-groupbox empty-workspace">
            <span>
              No saved history for <strong>{activeRealmLabel}</strong> —
              <strong>{activeLeagueLabel}</strong>.
            </span>
            <button
              type="button"
              class="pob-button primary-action"
              disabled={isRefreshing}
              onclick={handleRefreshBackend}
            >
              {isRefreshing ? "Refreshing..." : "Refresh History"}
            </button>
          </div>
        {:else if filteredItems.length === 0}
          <div class="pob-groupbox empty-workspace">
            <span>No items match the current Divine price filter.</span>
            <button
              type="button"
              class="pob-button"
              onclick={() => {
                minDivineInput = "";
                maxDivineInput = "";
              }}
            >
              Clear Filter
            </button>
          </div>
        {:else if viewMode === "list"}
          <!-- MODE 1: GROUPED AGE TIMELINE LIST (LEFT) + FULL ITEM (RIGHT) -->
          <div class="list-split">
            <section class="pob-groupbox list-column">
              <div class="age-timeline">
                {#each groupedByAge as group (group.label)}
                  <div class="age-group">
                    <div class="age-group-header">
                      <span class="age-node"></span>
                      <span class="age-label">{group.label}</span>
                      <span class="age-rule"></span>
                    </div>

                    <div class="age-group-items">
                      {#each group.entries as entry (entry.raw.item_id + "_" + entry.index)}
                        {@const isSelected =
                          selectedEntry?.raw.item_id === entry.raw.item_id}
                        <!-- svelte-ignore a11y_click_events_have_key_events -->
                        <!-- svelte-ignore a11y_no_static_element_interactions -->
                        <div
                          class="minimal-item-card"
                          class:selected={isSelected}
                          onclick={() => (selectedItemId = entry.raw.item_id)}
                        >
                          <SearchItemRow
                            id={entry.raw.item_id}
                            data={entry.tradeResult}
                            displayCurrency="divine"
                            realm={selectedRealm}
                            league={resolvedLeague}
                            tileWidth={360}
                            isTooltip={true}
                          />
                        </div>
                      {/each}
                    </div>
                  </div>
                {/each}
              </div>
            </section>

            <section class="pob-groupbox detail-column">
              {#if selectedEntry}
                <div class="detail-header">
                  <span>{getAgeBucketLabel(selectedEntry.ts, nowTs)}</span>
                  <span class="detail-id">
                    #{selectedEntry.raw.item_id.slice(0, 10)}
                  </span>
                </div>
                <div class="full-row-scroll">
                  <div class="full-row-host">
                    <SearchItemRow
                      id={selectedEntry.raw.item_id}
                      data={selectedEntry.tradeResult}
                      displayCurrency="divine"
                      realm={selectedRealm}
                      league={resolvedLeague}
                      tileWidth={920}
                      isTooltip={true}
                    />
                  </div>
                </div>
              {/if}
            </section>
          </div>
        {:else}
          <!-- MODE 2: FULL-WIDTH TIMELINE GRAPH (DIVINES) + RANGE SELECTOR -->
          <div class="timeline-vertical">
            <section class="pob-groupbox main-chart-box">
              <div class="chart-header">
                <div class="chart-title-group">
                  <span class="chart-title">
                    {summaryMode
                      ? "Cumulative Value (Divines)"
                      : "Item Value (Divines)"}
                  </span>
                  <span class="chart-age-pill">{historyAgeText}</span>
                </div>
                <span class="chart-range-label">
                  {formatShortTime(visibleTimeBounds.minTs)} → {formatShortTime(
                    visibleTimeBounds.maxTs,
                  )} ({visibleChartData.points.length} items)
                </span>
              </div>

              <div class="chart-layout">
                <div class="y-axis">
                  {#each yTicks.slice().reverse() as t (t.ratio)}
                    <span class="axis-label">{formatDivines(t.value)} div</span>
                  {/each}
                </div>

                <div class="chart-stage">
                  {#each yTicks as t (t.ratio)}
                    <div
                      class="grid-line-h"
                      style:bottom="{t.ratio * 100}%"
                    ></div>
                  {/each}

                  {#each xTicks as t (t.ratio)}
                    <div
                      class="grid-line-v"
                      style:left="{t.ratio * 100}%"
                    ></div>
                  {/each}

                  {#if visibleChartData.totalLineCount > 1}
                    <svg
                      viewBox="0 0 100 100"
                      preserveAspectRatio="none"
                      class="chart-line-svg"
                    >
                      <polyline
                        points={visibleChartData.polyline}
                        class="chart-connect-line"
                      />
                    </svg>
                  {/if}

                  <!-- Value-Scaled Bare Item Icons with Outline (No Box) -->
                  {#each visibleChartData.points as pt (pt.entry.raw.item_id + "_" + pt.entry.index)}
                    <button
                      type="button"
                      class="chart-point-icon-only"
                      style:left="{pt.xPct}%"
                      style:bottom="{pt.yPct}%"
                      onclick={() => (selectedItemId = pt.entry.raw.item_id)}
                      onmouseenter={(e) => handlePointHover(pt.entry, e)}
                      onmousemove={(e) => handlePointHover(pt.entry, e)}
                      onmouseleave={() => (hoveredEntry = null)}
                      aria-label={pt.entry.raw.item?.name ||
                        pt.entry.raw.item?.typeLine ||
                        "Trade item"}
                    >
                      {#if pt.entry.raw.item?.icon}
                        <img
                          src={pt.entry.raw.item.icon}
                          alt=""
                          class="bare-item-img"
                          style:max-width="{pt.iconPx}px"
                          style:max-height="{pt.iconPx}px"
                        />
                      {:else}
                        <span
                          class="bare-item-dot"
                          style:width="{Math.max(
                            5,
                            Math.round(pt.iconPx * 0.35),
                          )}px"
                          style:height="{Math.max(
                            5,
                            Math.round(pt.iconPx * 0.35),
                          )}px"
                        ></span>
                      {/if}
                    </button>
                  {/each}
                </div>
              </div>

              <div class="x-axis">
                {#each xTicks as t (t.ratio)}
                  <span class="axis-label">{formatShortTime(t.ts)}</span>
                {/each}
              </div>
            </section>

            <!-- Overview Mini-Graph Range Selector (No Points) -->
            <section class="pob-groupbox overview-box">
              <div class="overview-header">
                <span>Time Range (Oldest → Now)</span>
                {#if rangeStart > 0 || rangeEnd < 1}
                  <button
                    type="button"
                    class="pob-button reset-range-btn"
                    onclick={() => {
                      rangeStart = 0;
                      rangeEnd = 1;
                    }}
                  >
                    Reset Range
                  </button>
                {/if}
              </div>

              <!-- svelte-ignore a11y_click_events_have_key_events -->
              <!-- svelte-ignore a11y_no_static_element_interactions -->
              <div
                class="overview-track"
                bind:this={overviewEl}
                onclick={handleOverviewClick}
              >
                <svg
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  class="overview-svg"
                >
                  {#if overviewGeometry.areaPath}
                    <path d={overviewGeometry.areaPath} class="overview-area" />
                  {/if}
                  {#if overviewGeometry.polyline}
                    <polyline
                      points={overviewGeometry.polyline}
                      class="overview-line"
                    />
                  {/if}
                </svg>

                <div
                  class="brush-dim"
                  style:left="0%"
                  style:width="{rangeStart * 100}%"
                ></div>
                <div
                  class="brush-dim"
                  style:left="{rangeEnd * 100}%"
                  style:width="{(1 - rangeEnd) * 100}%"
                ></div>

                <div
                  class="brush-window"
                  style:left="{rangeStart * 100}%"
                  style:width="{(rangeEnd - rangeStart) * 100}%"
                  onmousedown={(e) => startBrushDrag("window", e)}
                >
                  <div
                    class="brush-handle left"
                    onmousedown={(e) => startBrushDrag("left", e)}
                  ></div>
                  <div
                    class="brush-handle right"
                    onmousedown={(e) => startBrushDrag("right", e)}
                  ></div>
                </div>
              </div>
            </section>
          </div>
        {/if}
      </main>
    </div>
  </div>

  <!-- Full Item Tooltip via SearchItemRow on Graph Point Hover -->
  {#if hoveredEntry && viewMode === "timeline"}
    <div class="item-hover-tooltip" bind:this={tooltipEl} style={tooltipStyle}>
      <SearchItemRow
        id={hoveredEntry.raw.item_id}
        data={hoveredEntry.tradeResult}
        displayCurrency="divine"
        realm={selectedRealm}
        league={resolvedLeague}
        tileWidth={920}
        isTooltip={true}
      />
    </div>
  {/if}
{/if}

<style>
  .history-overlay-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.8);
    display: flex;
    align-items: stretch;
    justify-content: stretch;
    padding: 8px;
    z-index: 1600;
  }

  .history-overlay-modal {
    width: 100%;
    height: 100%;
    max-width: none;
    display: flex;
    gap: 8px;
    padding: 8px;
    background-color: #040608;
    border: 1px solid #777777;
    box-shadow: 0 12px 40px rgba(0, 0, 0, 0.95);
    color: #d3d3d3;
    overflow: hidden;
  }

  .pob-groupbox {
    border: 1px solid #5a5a5a;
    border-radius: 0px;
    padding: 8px;
    background-color: #06080b;
    margin: 0;
  }

  /* --------------------------------------------------------------------------
     Left Sidebar
     -------------------------------------------------------------------------- */
  .sidebar {
    width: 216px;
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    gap: 10px;
    overflow-y: auto;
    background: #050608;
  }

  .sidebar-header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 8px;
    border-bottom: 1px solid #2c2f36;
    padding-bottom: 8px;
  }

  .sidebar-title-wrap {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .sidebar-header h2 {
    margin: 0;
    font-size: 15px;
    font-weight: bold;
    color: #e8e8e8;
    line-height: 1.1;
  }

  .history-age-badge {
    font-size: 11px;
    color: #8f96a3;
  }

  .close-overlay-btn {
    background: transparent;
    border: none;
    color: #888888;
    cursor: pointer;
    font-size: 13px;
    padding: 0 4px;
    line-height: 1;
  }

  .close-overlay-btn:hover {
    color: #ff5555;
  }

  .sidebar-section {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .sidebar-spacer {
    flex: 1;
  }

  .field-label {
    font-size: 11px;
    color: #9a9a9a;
  }

  .custom-dropdown-wrapper {
    position: relative;
    width: 100%;
  }

  .custom-dropdown-trigger {
    font-size: 12px;
    height: 26px;
    background-color: #000000;
    border: 1px solid #6b6b6b;
    border-radius: 0px;
    color: #ffffff;
    padding: 0 7px;
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    cursor: pointer;
    text-align: left;
  }

  .custom-dropdown-trigger:hover,
  .custom-dropdown-trigger[aria-expanded="true"] {
    border-color: #ffffff;
  }

  .trigger-label {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .trigger-arrow {
    color: #888888;
    font-size: 10px;
  }

  .dropdown {
    position: absolute;
    top: 100%;
    left: 0;
    right: 0;
    max-height: 240px;
    overflow-y: auto;
    margin: 2px 0 0 0;
    padding: 1px 0;
    list-style: none;
    background: #000000;
    border: 1px solid #ffffff;
    z-index: 1700;
  }

  .dropdown li {
    font-size: 12px;
    color: #9a9a9a;
    padding: 2px 7px;
    cursor: pointer;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .dropdown li.selected {
    color: #ffffff;
  }

  .dropdown li:hover {
    background: #484848;
    color: #ffffff;
  }

  .dropdown li.dropdown-divider {
    height: 1px;
    padding: 0;
    margin: 3px 6px;
    background: #333333;
    cursor: default;
    pointer-events: none;
  }

  .dropdown li.dropdown-section-header {
    font-size: 11px;
    font-style: italic;
    color: #777777;
    padding: 2px 7px 1px;
    cursor: default;
    pointer-events: none;
  }

  .text-input {
    background: #000000;
    border: 1px solid #6b6b6b;
    border-radius: 0px;
    color: #ffffff;
    height: 26px;
    padding: 0 7px;
    font-size: 12px;
    outline: none;
  }

  .text-input:hover,
  .text-input:focus {
    border-color: #ffffff;
  }

  .price-filter-row {
    display: flex;
    gap: 4px;
  }

  .price-filter-input {
    flex: 1;
    min-width: 0;
  }

  .clear-filter-btn {
    padding: 0 7px;
  }

  .pob-button {
    background: #0a0c10;
    border: 1px solid #6b6b6b;
    border-radius: 0px;
    color: #e6e6e6;
    height: 26px;
    padding: 0 10px;
    font-size: 12px;
    cursor: pointer;
    white-space: nowrap;
    transition:
      background 0.12s ease,
      border-color 0.12s ease,
      color 0.12s ease;
  }

  .pob-button:hover:not(:disabled) {
    background: #161b24;
    border-color: #ffffff;
    color: #ffffff;
  }

  .pob-button:disabled {
    opacity: 0.45;
    cursor: wait;
  }

  .primary-action {
    border-color: #9a8246;
    color: #f3dfb0;
  }

  .primary-action:hover:not(:disabled) {
    background: #1f1a0f;
    border-color: #e3c16f;
    color: #ffffff;
  }

  .mode-toggle {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 4px;
  }

  .mode-btn.active {
    background: #1a2230;
    border-color: #ffffff;
    color: #ffffff;
  }

  .actions-stack {
    gap: 6px;
  }

  .action-btn {
    width: 100%;
  }

  .status-box {
    padding: 5px 7px;
    background: #000000;
    border: 1px solid #353a42;
    font-size: 11px;
    color: #9cdcfe;
    word-break: break-word;
  }

  .status-box.is-error {
    border-color: #993333;
    color: #ff7b7b;
  }

  /* --------------------------------------------------------------------------
     Workspace & List Mode
     -------------------------------------------------------------------------- */
  .workspace {
    flex: 1;
    width: 100%;
    min-width: 0;
    display: flex;
    overflow: hidden;
  }

  .empty-workspace {
    flex: 1;
    width: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 10px;
    color: #888888;
    font-size: 13px;
  }

  .list-split {
    flex: 1;
    width: 100%;
    min-width: 0;
    display: flex;
    gap: 8px;
    overflow: hidden;
  }

  /* Kept strictly under 440px so SearchItemRow renders in minimal mode */
  .list-column {
    width: 422px;
    flex-shrink: 0;
    overflow-y: auto;
    padding: 8px;
    background: #040608;
  }

  .age-timeline {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .age-group {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .age-group-header {
    display: flex;
    align-items: center;
    gap: 8px;
    position: sticky;
    top: 0;
    z-index: 5;
    background: #040608;
    padding: 2px 0;
  }

  .age-node {
    width: 8px;
    height: 8px;
    background: #d4af37;
    border: 1px solid #ffffff;
    flex-shrink: 0;
  }

  .age-label {
    font-size: 11px;
    font-weight: bold;
    color: #d4af37;
    letter-spacing: 0.03em;
    white-space: nowrap;
  }

  .age-rule {
    flex: 1;
    height: 1px;
    background: #2c2f36;
  }

  .age-group-items {
    margin-left: 3px;
    padding-left: 11px;
    border-left: 1px solid #2c2f36;
    display: flex;
    flex-direction: column;
    gap: 5px;
  }

  .minimal-item-card {
    width: 100%;
    max-width: 382px;
    cursor: pointer;
    border: 1px solid transparent;
    transition: border-color 0.1s ease;
  }

  .minimal-item-card:hover {
    border-color: #666666;
  }

  .minimal-item-card.selected {
    border-color: #ffcc66;
    box-shadow: 0 0 0 1px rgba(255, 204, 102, 0.35);
  }

  .detail-column {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
    overflow: hidden;
  }

  .detail-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 12px;
    color: #b0b0b0;
    border-bottom: 1px solid #2c2f36;
    padding-bottom: 5px;
    flex-shrink: 0;
  }

  .detail-id {
    font-size: 11px;
    color: #666666;
  }

  .full-row-scroll {
    flex: 1;
    overflow: auto;
  }

  .full-row-host {
    min-width: 890px;
  }

  /* --------------------------------------------------------------------------
     Timeline Graph Mode (Full Width & Height)
     -------------------------------------------------------------------------- */
  .timeline-vertical {
    flex: 1;
    width: 100%;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
    overflow: hidden;
  }

  .main-chart-box {
    flex: 1;
    width: 100%;
    min-height: 240px;
    display: flex;
    flex-direction: column;
    gap: 6px;
    background: #040608;
  }

  .chart-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 12px;
    color: #c8c8c8;
  }

  .chart-title-group {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .chart-title {
    font-weight: bold;
    color: #e6e6e6;
  }

  .chart-age-pill {
    font-size: 11px;
    color: #8f96a3;
    border: 1px solid #2c2f36;
    padding: 1px 6px;
    background: #080b10;
  }

  .chart-range-label {
    font-size: 11px;
    color: #888888;
  }

  .chart-layout {
    flex: 1;
    min-height: 0;
    display: flex;
    gap: 8px;
    padding-top: 14px;
    padding-right: 18px;
  }

  .y-axis {
    width: 62px;
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    align-items: flex-end;
    padding-right: 4px;
  }

  .axis-label {
    font-size: 10px;
    color: #808690;
    white-space: nowrap;
  }

  .chart-stage {
    position: relative;
    flex: 1;
    border-left: 1px solid #555555;
    border-bottom: 1px solid #555555;
    background: #030406;
    overflow: visible;
  }

  .grid-line-h {
    position: absolute;
    left: 0;
    right: 0;
    height: 1px;
    background: rgba(255, 255, 255, 0.06);
    pointer-events: none;
  }

  .grid-line-v {
    position: absolute;
    top: 0;
    bottom: 0;
    width: 1px;
    background: rgba(255, 255, 255, 0.05);
    pointer-events: none;
  }

  .chart-line-svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
    z-index: 1;
    overflow: hidden;
  }

  .chart-connect-line {
    fill: none;
    stroke: rgba(212, 175, 55, 0.6);
    stroke-width: 1.5;
    vector-effect: non-scaling-stroke;
  }

  .x-axis {
    display: flex;
    justify-content: space-between;
    padding-left: 70px;
    padding-right: 18px;
  }

  /* Value-scaled bare image + outline only (no box) */
  .chart-point-icon-only {
    position: absolute;
    transform: translate(-50%, 50%);
    padding: 0;
    margin: 0;
    background: transparent;
    border: none;
    cursor: pointer;
    z-index: 2;
    display: flex;
    align-items: center;
    justify-content: center;
    filter: drop-shadow(0 0 1px rgba(255, 255, 255, 0.85))
      drop-shadow(0 0 2px rgba(0, 0, 0, 0.95));
    transition:
      transform 0.1s ease,
      filter 0.1s ease;
  }

  .chart-point-icon-only:hover {
    z-index: 10;
    transform: translate(-50%, 50%) scale(1.25);
    filter: drop-shadow(0 0 2px #ffffff) drop-shadow(0 0 4px rgba(0, 0, 0, 1));
  }

  .bare-item-img {
    width: auto;
    height: auto;
    object-fit: contain;
    display: block;
    pointer-events: none;
  }

  .bare-item-dot {
    background: #d4af37;
    border: 1px solid #ffffff;
  }

  /* Full SearchItemRow Hover Tooltip */
  .item-hover-tooltip {
    position: fixed;
    z-index: 2200;
    width: 680px;
    max-width: 90vw;
    pointer-events: none;
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.95);
    background: #06080b;
  }

  /* Overview Mini-Graph Range Selector */
  .overview-box {
    width: 100%;
    height: 82px;
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
    background: #040608;
  }

  .overview-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 11px;
    color: #888888;
  }

  .reset-range-btn {
    height: 18px;
    padding: 0 6px;
    font-size: 10px;
  }

  .overview-track {
    position: relative;
    flex: 1;
    background: #030406;
    border: 1px solid #3c4048;
    cursor: crosshair;
    user-select: none;
    overflow: hidden;
  }

  .overview-svg {
    width: 100%;
    height: 100%;
    display: block;
    pointer-events: none;
  }

  .overview-area {
    fill: rgba(212, 175, 55, 0.16);
  }

  .overview-line {
    fill: none;
    stroke: #d4af37;
    stroke-width: 1.5;
    vector-effect: non-scaling-stroke;
  }

  .brush-dim {
    position: absolute;
    top: 0;
    bottom: 0;
    background: rgba(0, 0, 0, 0.68);
    pointer-events: none;
  }

  .brush-window {
    position: absolute;
    top: 0;
    bottom: 0;
    border-top: 1px solid #ffffff;
    border-bottom: 1px solid #ffffff;
    background: rgba(255, 255, 255, 0.05);
    cursor: grab;
  }

  .brush-window:active {
    cursor: grabbing;
  }

  .brush-handle {
    position: absolute;
    top: 0;
    bottom: 0;
    width: 7px;
    background: #7f7f7f;
    border: 1px solid #ffffff;
    cursor: ew-resize;
  }

  .brush-handle.left {
    left: -1px;
  }

  .brush-handle.right {
    right: -1px;
  }
</style>
