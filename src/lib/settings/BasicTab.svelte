<script lang="ts">
  import { onMount } from "svelte";
  import { invoke } from "@tauri-apps/api/core";
  import {
    initItemData,
    isLoading,
    displayTiers,
    displayRune,
    displaySpecialModIcons,
    coloredFilters,
    filterIcons,
    showTooltips,
    compactMercenaryDisplay,
    tpHotkey,
    updateTpHotkey,
    canvasBgPath,
    canvasBgOpacity,
    doubleTitle,
    styleType,
    liveSoundEnabled,
    liveSoundGainDb,
    liveSoundCustomData,
    liveSoundCustomName,
    maskShaperBgWithCdnAlpha,
    enableShaperEffect,
    leaguesAll,
  } from "$lib/trade/tradeStore";
  import { REALM_OPTIONS, type League, type Realm } from "$lib/types/leagues";
  import type { TradeFetchResult } from "$lib/types/tradeItem";
  import {
    getCacheStats,
    clearAllCaches,
  } from "$lib/trade/utilis/imageService";
  import {
    previewLiveBlip,
    stopLiveBlips,
    livePreviewPlaying,
  } from "$lib/trade/utilis/liveSound";
  import { telemetryLevel, setTelemetryLevel } from "$lib/project/telemetry";
  import SelectCombobox from "$lib/settings/SelectCombobox.svelte";
  import SearchItemRow from "$lib/searchTile/SearchItemRow.svelte";
  import previewItemRaw from "./preview_item.json";

  const previewItemData = previewItemRaw as unknown as TradeFetchResult;

  const DEFAULT_HOTKEY = "CommandOrControl+Shift+T";

  const FRAME_STYLE_OPTIONS = [
    { id: 0, label: "Simple" },
    { id: 1, label: "Styled" },
  ] as const;

  const TELEMETRY_OPTIONS = [
    { id: 0, label: "None" },
    { id: 1, label: "Basic" },
  ] as const;

  const HISTORY_INTERVALS = [
    { id: 120, label: "2 hours" },
    { id: 360, label: "6 hours" },
    { id: 1200, label: "1 day" }, // 20 hours
    { id: 2400, label: "2 days" }, // 40 hours
  ] as const;

  const REALM_COMBO_OPTIONS = REALM_OPTIONS.map((r) => ({
    id: r.id,
    label: r.text,
  }));

  interface ScheduledRefreshInfo {
    realm: string;
    league: string;
    refresh_interval_mins: number;
    last_refreshed_unix: number | null;
    next_refresh_unix: number;
  }

  let {
    onStatus,
    isDraggingOpacity = $bindable(false),
    onOpacityDragChange,
  }: {
    onStatus: (m: string) => void;
    isDraggingOpacity?: boolean;
    onOpacityDragChange?: (dragging: boolean) => void;
  } = $props();

  const languages = [
    { id: "EN", label: "English (EN)" },
    { id: "BR", label: "Português (BR)" },
    { id: "RU", label: "Русский (RU)" },
    { id: "TH", label: "ไทย (TH)" },
    { id: "DE", label: "Deutsch (DE)" },
    { id: "FR", label: "Français (FR)" },
    { id: "ES", label: "Español (ES)" },
    { id: "JP", label: "日本語 (JP)" },
  ];

  let selected = $state("EN");
  let saved = $state("EN");
  let saving = $state(false);

  // Hotkey recording state
  let recordingHotkey = $state(false);
  let pendingBackendHotkey = $state("");
  let savingHotkey = $state(false);

  // Cache state
  let cacheCount = $state(0);
  let cacheSize = $state("0 B");
  let loadingCache = $state(true);
  let clearingCache = $state(false);

  // History schedules state
  let histRealm = $state<Realm>("poe2");
  let histLeague = $state<string>("");
  let histMinutes = $state<number>(120);
  let schedules = $state<ScheduledRefreshInfo[]>([]);
  let schedulesLoaded = $state(false);
  let savingSchedule = $state(false);
  const autoCancelingKeys = new Set<string>();

  const availableHistLeagues = $derived(
    ($leaguesAll || []).filter((l: League) => l.realm === histRealm),
  );

  const histLeagueOptions = $derived(
    availableHistLeagues.length === 0
      ? [{ id: "Standard", label: "Standard" }]
      : availableHistLeagues.map((l: League) => ({
          id: String(l.id),
          label: l.text || String(l.id),
        })),
  );

  $effect(() => {
    if (availableHistLeagues.length === 0) {
      if (!histLeague) histLeague = "Standard";
      return;
    }
    const valid = availableHistLeagues.some(
      (l: any) => String(l.id) === histLeague,
    );
    if (!histLeague || !valid) {
      histLeague = String(availableHistLeagues[0].id);
    }
  });

  // Auto-cancel schedules whose leagues no longer appear in $leaguesAll
  $effect(() => {
    const all = $leaguesAll;
    if (
      !schedulesLoaded ||
      !all ||
      all.length === 0 ||
      schedules.length === 0
    ) {
      return;
    }

    const expired = schedules.filter((s) => {
      const key = `${s.realm}::${s.league.toLowerCase()}`;
      if (autoCancelingKeys.has(key)) return false;
      return !all.some(
        (l: League) =>
          l.realm === s.realm &&
          String(l.id).toLowerCase() === s.league.toLowerCase(),
      );
    });

    if (expired.length === 0) return;

    (async () => {
      for (const s of expired) {
        const key = `${s.realm}::${s.league.toLowerCase()}`;
        autoCancelingKeys.add(key);
        try {
          await invoke("set_refresh", {
            realm: s.realm,
            league: s.league,
            minutes: 0,
          });
        } catch (err) {
          console.error("Failed to auto-cancel expired schedule:", err);
        } finally {
          autoCancelingKeys.delete(key);
        }
      }
      await loadSchedules();
      onStatus(`Auto-canceled ${expired.length} expired history schedule(s)`);
    })();
  });

  let fileInput: HTMLInputElement | undefined = $state();
  let soundFileInput: HTMLInputElement | undefined = $state();

  async function loadSchedules() {
    try {
      const res = await invoke<ScheduledRefreshInfo[]>(
        "get_scheduled_refreshes",
      );
      schedules = Array.isArray(res) ? res : [];
    } catch (err) {
      console.error("Failed to load history schedules:", err);
    } finally {
      schedulesLoaded = true;
    }
  }

  async function handleAddSchedule() {
    if (savingSchedule || !histLeague) return;
    savingSchedule = true;
    try {
      await invoke("set_refresh", {
        realm: histRealm,
        league: histLeague,
        minutes: Number(histMinutes),
      });
      await loadSchedules();
      onStatus(
        `Scheduled ${formatRealmLabel(histRealm)} / ${formatLeagueLabel(histRealm, histLeague)} (${formatIntervalLabel(histMinutes)})`,
      );
    } catch (err) {
      console.error("Failed to add history schedule:", err);
      onStatus("Failed to save history schedule");
    } finally {
      savingSchedule = false;
    }
  }

  async function handleDeleteSchedule(s: ScheduledRefreshInfo) {
    if (savingSchedule) return;
    savingSchedule = true;
    try {
      await invoke("set_refresh", {
        realm: s.realm,
        league: s.league,
        minutes: 0,
      });
      await loadSchedules();
      onStatus(
        `Removed schedule for ${formatRealmLabel(s.realm)} / ${formatLeagueLabel(s.realm, s.league)}`,
      );
    } catch (err) {
      console.error("Failed to delete history schedule:", err);
      onStatus("Failed to remove history schedule");
    } finally {
      savingSchedule = false;
    }
  }

  function formatRealmLabel(realm: string): string {
    return REALM_OPTIONS.find((r) => r.id === realm)?.text || realm;
  }

  function formatLeagueLabel(realm: string, leagueId: string): string {
    const found = ($leaguesAll || []).find(
      (l: League) =>
        l.realm === realm &&
        String(l.id).toLowerCase() === leagueId.toLowerCase(),
    );
    return found ? found.text || String(found.id) : leagueId;
  }

  function formatIntervalLabel(mins: number): string {
    const preset = HISTORY_INTERVALS.find((i) => i.id === mins);
    if (preset) return preset.label;
    if (mins % 60 === 0) return `${mins / 60} hours`;
    return `${mins} min`;
  }

  function handleTelemetrySelect(level: 0 | 1) {
    setTelemetryLevel(level);
    onStatus(`Telemetry set to ${level === 1 ? "Basic" : "None"}`);
  }

  function formatHotkeyDisplay(accel: string): string {
    if (!accel) return "";
    return accel
      .replace(/CommandOrControl/gi, "Ctrl")
      .replace(/Control/gi, "Ctrl")
      .replace(/Command/gi, "Cmd")
      .replace(/ArrowUp/gi, "Up")
      .replace(/ArrowDown/gi, "Down")
      .replace(/ArrowLeft/gi, "Left")
      .replace(/ArrowRight/gi, "Right");
  }

  function setSliderHolding(holding: boolean) {
    if (isDraggingOpacity === holding) return;
    isDraggingOpacity = holding;
    onOpacityDragChange?.(holding);
  }

  async function refreshCacheStats() {
    loadingCache = true;
    try {
      const stats = await getCacheStats();
      cacheCount = stats.count;
      cacheSize = stats.formattedSize;
    } catch (err) {
      console.error("Failed to load cache stats:", err);
    } finally {
      loadingCache = false;
    }
  }

  async function handleClearCache() {
    if (clearingCache || loadingCache) return;
    clearingCache = true;
    try {
      await clearAllCaches();
      await refreshCacheStats();
      onStatus("Image cache cleared");
    } catch (err) {
      console.error("Failed to clear image cache:", err);
      onStatus("Failed to clear image cache");
    } finally {
      clearingCache = false;
    }
  }

  onMount(() => {
    refreshCacheStats();
    loadSchedules();

    invoke<string>("get_language")
      .then((lang) => {
        if (lang) selected = saved = lang;
      })
      .catch((err) => {
        console.error("Failed to load language setting:", err);
      });

    const handleGlobalUp = () => {
      if (isDraggingOpacity) setSliderHolding(false);
    };
    window.addEventListener("pointerup", handleGlobalUp);
    window.addEventListener("pointercancel", handleGlobalUp);
    window.addEventListener("blur", handleGlobalUp);

    return () => {
      window.removeEventListener("pointerup", handleGlobalUp);
      window.removeEventListener("pointercancel", handleGlobalUp);
      window.removeEventListener("blur", handleGlobalUp);
    };
  });

  async function confirm() {
    if (saving || $isLoading) return;
    saving = true;
    try {
      await invoke("set_language", {
        language: selected,
        languageCode: selected,
      });
      saved = selected;
      await initItemData();
      onStatus(`Language updated to ${selected}`);
    } catch (err) {
      console.error("Failed to save language:", err);
      onStatus("Failed to save language");
    } finally {
      saving = false;
    }
  }

  function startRecordingHotkey() {
    if (savingHotkey) return;
    recordingHotkey = true;
    pendingBackendHotkey = "";
  }

  function cancelRecordingHotkey() {
    recordingHotkey = false;
    pendingBackendHotkey = "";
  }

  function handleHotkeyKeydown(e: KeyboardEvent) {
    if (!recordingHotkey) return;
    e.preventDefault();
    e.stopPropagation();

    if (e.key === "Escape") {
      cancelRecordingHotkey();
      return;
    }

    const parts: string[] = [];
    if (e.ctrlKey || e.metaKey) parts.push("CommandOrControl");
    if (e.altKey) parts.push("Alt");
    if (e.shiftKey) parts.push("Shift");

    const isModifierOnly = ["Control", "Shift", "Alt", "Meta"].includes(e.key);
    if (!isModifierOnly) {
      let key = e.key.length === 1 ? e.key.toUpperCase() : e.key;
      if (key === " ") key = "Space";
      parts.push(key);
    }

    pendingBackendHotkey = parts.join("+");
  }

  async function handleHotkeyKeyup(e: KeyboardEvent) {
    if (!recordingHotkey) return;
    e.preventDefault();
    e.stopPropagation();

    if (!pendingBackendHotkey) return;

    const segments = pendingBackendHotkey.split("+");
    const lastSegment = segments[segments.length - 1];
    const hasMainKey = !["CommandOrControl", "Alt", "Shift"].includes(
      lastSegment,
    );

    if (!hasMainKey) return;

    const targetHotkey = pendingBackendHotkey;
    recordingHotkey = false;
    pendingBackendHotkey = "";

    if (targetHotkey === $tpHotkey) return;

    savingHotkey = true;
    try {
      await updateTpHotkey(targetHotkey);
      onStatus(`Hotkey updated to ${formatHotkeyDisplay(targetHotkey)}`);
    } catch {
      onStatus("Failed to register hotkey");
    } finally {
      savingHotkey = false;
    }
  }

  async function resetHotkey() {
    if (savingHotkey || $tpHotkey === DEFAULT_HOTKEY) return;
    recordingHotkey = false;
    pendingBackendHotkey = "";
    savingHotkey = true;
    try {
      await updateTpHotkey(DEFAULT_HOTKEY);
      onStatus(`Hotkey reset to ${formatHotkeyDisplay(DEFAULT_HOTKEY)}`);
    } catch {
      onStatus("Failed to reset hotkey");
    } finally {
      savingHotkey = false;
    }
  }

  function handleBgFileSelect(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        canvasBgPath.set(reader.result);
        onStatus("Background image updated");
      }
    };
    reader.onerror = () => {
      onStatus("Failed to read image file");
    };
    reader.readAsDataURL(file);
    input.value = "";
  }

  function clearBgImage() {
    canvasBgPath.set("");
    onStatus("Background image cleared");
  }

  function handleSoundFileSelect(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    if (!file.type.startsWith("audio/")) {
      onStatus("Selected file is not an audio file");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        liveSoundCustomData.set(reader.result);
        liveSoundCustomName.set(file.name);
        onStatus(`Live blip set to ${file.name}`);
        previewLiveBlip();
      }
    };
    reader.onerror = () => onStatus("Failed to read sound file");
    reader.readAsDataURL(file);
  }

  function resetLiveSound() {
    liveSoundCustomData.set("");
    liveSoundCustomName.set("");
    onStatus("Live blip reset to default");
  }

  function clampGain(e: Event) {
    const el = e.currentTarget as HTMLInputElement;
    let v = parseFloat(el.value.replace(",", "."));
    if (!Number.isFinite(v)) v = $liveSoundGainDb;
    v = Math.min(96, Math.max(-96, v));
    liveSoundGainDb.set(v);
    el.value = String(v);
  }

  function gainKeydown(e: KeyboardEvent) {
    if (e.key === "Enter") (e.currentTarget as HTMLInputElement).blur();
  }
</script>

<div class="st-sections">
  <!-- 1. Language -->
  <div class="st-section">
    <h3 class="st-section-title">Language</h3>

    <div class="st-form-grid">
      <div class="st-grid-row">
        <label class="pb-check-text" for="language-select">Language</label>
        <div class="st-col-control">
          <SelectCombobox
            id="language-select"
            options={languages}
            bind:value={selected}
            disabled={saving || $isLoading}
            minWidth={150}
          />
          <button
            type="button"
            class="st-btn primary"
            onclick={confirm}
            disabled={saving || $isLoading || selected === saved}
          >
            {saving || $isLoading ? "Updating…" : "Confirm"}
          </button>
        </div>
      </div>
    </div>
  </div>

  <!-- 2. Item Display -->
  <div class="st-section">
    <h3 class="st-section-title">Item Display</h3>

    <div class="st-item-display-layout">
      <div class="st-item-display-controls">
        <div class="st-check-list">
          <label class="pb-check">
            <input type="checkbox" bind:checked={$displayTiers} />
            <span class="pb-box"></span>
            <span class="pb-check-text">Always display modifier tiers</span>
          </label>

          <label class="pb-check">
            <input type="checkbox" bind:checked={$displaySpecialModIcons} />
            <span class="pb-box"></span>
            <span class="pb-check-text">
              Non-rollable mod icons (work only with English)
            </span>
          </label>

          <!-- Inverted: checked = hide socketable modifiers = displayRune false -->
          <label class="pb-check">
            <input
              type="checkbox"
              checked={!$displayRune}
              onchange={(e) => displayRune.set(!e.currentTarget.checked)}
            />
            <span class="pb-box"></span>
            <span class="pb-check-text">Hide socketable modifiers</span>
          </label>

          <label class="pb-check">
            <input
              type="checkbox"
              bind:checked={() => !$doubleTitle, (v) => ($doubleTitle = !v)}
            />
            <span class="pb-box"></span>
            <span class="pb-check-text">Compact Item Names</span>
          </label>

          <label class="pb-check">
            <input type="checkbox" bind:checked={$compactMercenaryDisplay} />
            <span class="pb-box"></span>
            <span class="pb-check-text">Compact mercenary display</span>
          </label>

          <label class="pb-check">
            <input type="checkbox" bind:checked={$showTooltips} />
            <span class="pb-box"></span>
            <span class="pb-check-text">Show tooltips</span>
          </label>

          <label class="pb-check">
            <input type="checkbox" bind:checked={$enableShaperEffect} />
            <span class="pb-box"></span>
            <span class="pb-check-text">Animate Shaper BG</span>
          </label>

          {#if $enableShaperEffect}
            <!-- Inverted: checked = fill Shaper BG = maskShaperBgWithCdnAlpha false -->
            <label class="pb-check">
              <input
                type="checkbox"
                checked={!$maskShaperBgWithCdnAlpha}
                onchange={(e) =>
                  maskShaperBgWithCdnAlpha.set(!e.currentTarget.checked)}
              />
              <span class="pb-box"></span>
              <span class="pb-check-text">Fill Shaper BG</span>
            </label>
          {/if}
        </div>

        <div class="st-form-grid">
          <div class="st-grid-row">
            <label class="pb-check-text" for="frame-style-select">
              Frame Style
            </label>
            <div class="st-col-control">
              <SelectCombobox
                id="frame-style-select"
                options={FRAME_STYLE_OPTIONS}
                bind:value={$styleType}
                minWidth={120}
              />
            </div>
          </div>
        </div>
      </div>

      <div class="st-item-preview-pane" aria-label="Item display preview">
        <div class="st-item-preview-box">
          <SearchItemRow
            id={previewItemData.id}
            data={previewItemData}
            tileWidth={900}
            league="Hardcore"
          />
        </div>
      </div>
    </div>
  </div>

  <!-- 3. App Appearance -->
  <div class="st-section">
    <h3 class="st-section-title">App Appearance</h3>

    <div class="st-check-list">
      <label class="pb-check">
        <input type="checkbox" bind:checked={$filterIcons} />
        <span class="pb-box"></span>
        <span class="pb-check-text">Icons next to filter names</span>
      </label>

      <label class="pb-check">
        <input type="checkbox" bind:checked={$coloredFilters} />
        <span class="pb-box"></span>
        <span class="pb-check-text">Color-coded filter names</span>
      </label>
    </div>

    <div class="st-form-grid">
      <div class="st-grid-row st-align-top">
        <span class="pb-check-text st-label-pad">Background Image</span>
        <div class="st-col-stack">
          <div class="st-col-control">
            <input
              bind:this={fileInput}
              type="file"
              accept="image/*"
              style="display: none;"
              onchange={handleBgFileSelect}
            />
            <button
              type="button"
              class="st-btn"
              onclick={() => fileInput?.click()}
            >
              {$canvasBgPath ? "Change Image" : "Select Image"}
            </button>
            {#if $canvasBgPath}
              <button type="button" class="st-btn" onclick={clearBgImage}>
                Clear
              </button>
            {/if}
          </div>

          {#if $canvasBgPath}
            <div class="st-bg-preview-wrap">
              <img
                src={$canvasBgPath}
                alt="Background preview"
                class="st-bg-preview"
              />
            </div>
          {/if}
        </div>
      </div>

      <div class="st-grid-row">
        <label class="pb-check-text" for="bg-opacity-slider">
          Background Opacity
        </label>
        <div class="st-col-control">
          <input
            id="bg-opacity-slider"
            type="range"
            class="st-slider"
            min="0"
            max="1"
            step="0.01"
            bind:value={$canvasBgOpacity}
            onpointerdown={() => setSliderHolding(true)}
            onpointerup={() => setSliderHolding(false)}
            onpointercancel={() => setSliderHolding(false)}
            onkeydown={() => setSliderHolding(true)}
            onkeyup={() => setSliderHolding(false)}
            onblur={() => setSliderHolding(false)}
          />
          <span class="pb-check-text st-slider-val">
            {Math.round($canvasBgOpacity * 100)}%
          </span>
        </div>
      </div>
    </div>
  </div>

  <!-- 4. Live Search -->
  <div class="st-section">
    <h3 class="st-section-title">Live Search</h3>

    <div class="st-check-list">
      <label class="pb-check">
        <input type="checkbox" bind:checked={$liveSoundEnabled} />
        <span class="pb-box"></span>
        <span class="pb-check-text">Livesearch blip</span>
      </label>
    </div>

    <div class="st-form-grid">
      <div class="st-grid-row">
        <span class="pb-check-text">Livesearch Blip</span>
        <div class="st-col-control">
          <input
            bind:this={soundFileInput}
            type="file"
            accept="audio/*"
            style="display: none;"
            onchange={handleSoundFileSelect}
          />
          <span class="pb-check-text st-file-name" title={$liveSoundCustomName}>
            {$liveSoundCustomData
              ? $liveSoundCustomName || "Custom file"
              : "Default Bip"}
          </span>
          <button
            type="button"
            class="st-btn"
            onclick={() => soundFileInput?.click()}
          >
            Select…
          </button>
          {#if $liveSoundCustomData}
            <button type="button" class="st-btn" onclick={resetLiveSound}>
              Reset
            </button>
          {/if}
          <button type="button" class="st-btn" onclick={previewLiveBlip}>
            ▶ Preview
          </button>
          <button
            type="button"
            class="st-btn"
            onclick={stopLiveBlips}
            disabled={!$livePreviewPlaying}
          >
            ■ Stop
          </button>
        </div>
      </div>

      <div class="st-grid-row">
        <label class="pb-check-text" for="blip-gain-input">Blip Gain</label>
        <div class="st-col-control">
          <input
            id="blip-gain-input"
            type="text"
            inputmode="decimal"
            autocomplete="off"
            class="st-select st-db-input"
            value={$liveSoundGainDb}
            onchange={clampGain}
            onkeydown={gainKeydown}
          />
          <span class="pb-check-text">dB</span>
        </div>
      </div>

      <div class="st-grid-row">
        <label class="pb-check-text" for="tp-hotkey-box">Teleport Hotkey</label>
        <div class="st-col-control">
          <button
            id="tp-hotkey-box"
            type="button"
            class="st-select st-hotkey-box"
            class:recording={recordingHotkey}
            onclick={startRecordingHotkey}
            onblur={cancelRecordingHotkey}
            onkeydown={handleHotkeyKeydown}
            onkeyup={handleHotkeyKeyup}
            disabled={savingHotkey}
            title="Click and press keys to bind shortcut"
          >
            {#if recordingHotkey}
              {pendingBackendHotkey
                ? formatHotkeyDisplay(pendingBackendHotkey)
                : "Press keys…"}
            {:else}
              {formatHotkeyDisplay($tpHotkey)}
            {/if}
          </button>
          <button
            type="button"
            class="st-btn"
            onclick={resetHotkey}
            disabled={savingHotkey || $tpHotkey === DEFAULT_HOTKEY}
          >
            Reset
          </button>
        </div>
      </div>
    </div>
  </div>

  <!-- 5. History -->
  <div class="st-section">
    <h3 class="st-section-title">History background auto-refresh</h3>

    <div class="st-col-control">
      <SelectCombobox
        ariaLabel="History Realm"
        options={REALM_COMBO_OPTIONS}
        bind:value={histRealm}
        disabled={savingSchedule}
        minWidth={84}
      />

      <SelectCombobox
        ariaLabel="History League"
        options={histLeagueOptions}
        bind:value={histLeague}
        disabled={savingSchedule}
        minWidth={145}
      />

      <SelectCombobox
        ariaLabel="Refresh Interval"
        options={HISTORY_INTERVALS}
        bind:value={histMinutes}
        disabled={savingSchedule}
        minWidth={100}
      />

      <button
        type="button"
        class="st-btn primary"
        onclick={handleAddSchedule}
        disabled={savingSchedule || !histLeague}
      >
        Add
      </button>
    </div>

    {#if schedules.length > 0}
      <div class="st-schedule-list">
        {#each schedules as s (`${s.realm}::${s.league}`)}
          <div class="st-schedule-row">
            <span class="pb-check-text st-schedule-label">
              {formatRealmLabel(s.realm)} — {formatLeagueLabel(
                s.realm,
                s.league,
              )}
              ({formatIntervalLabel(s.refresh_interval_mins)})
            </span>
            <button
              type="button"
              class="st-btn"
              onclick={() => handleDeleteSchedule(s)}
              disabled={savingSchedule}
            >
              Delete
            </button>
          </div>
        {/each}
      </div>
    {/if}
  </div>

  <!-- 6. System -->
  <div class="st-section">
    <h3 class="st-section-title">System</h3>

    <div class="st-form-grid">
      <div class="st-grid-row">
        <label class="pb-check-text" for="telemetry-select">Telemetry</label>
        <div class="st-col-control">
          <SelectCombobox
            id="telemetry-select"
            options={TELEMETRY_OPTIONS}
            value={$telemetryLevel}
            minWidth={120}
            onchange={handleTelemetrySelect}
          />
        </div>
      </div>
    </div>

    <div class="st-row">
      <span class="pb-check-text">
        Image Cache:
        {#if loadingCache}
          Calculating…
        {:else}
          {cacheCount} {cacheCount === 1 ? "item" : "items"} ({cacheSize})
        {/if}
      </span>
      <button
        type="button"
        class="st-btn"
        onclick={handleClearCache}
        disabled={clearingCache || loadingCache || cacheCount === 0}
      >
        {clearingCache ? "Clearing…" : "Clear Cache"}
      </button>
    </div>
  </div>
</div>

<style>
  .st-sections {
    display: flex;
    flex-direction: column;
    gap: 18px;
    width: 100%;
  }

  .st-section {
    display: flex;
    flex-direction: column;
    gap: 10px;
    width: 100%;
  }

  .st-section-title {
    margin: 0;
    padding-bottom: 4px;
    border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    font-family: var(--font-styled-bold);
    font-size: var(--font-size-sm);
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: rgba(255, 255, 255, 0.6);
  }

  .st-item-display-layout {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
  }

  .st-item-display-controls {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .st-item-preview-pane {
    width: 900px;
    max-width: 100%;
    overflow-x: auto;
  }

  .st-item-preview-box {
    width: 900px;
    user-select: none;
  }

  .st-check-list {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .st-schedule-list {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .st-schedule-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 4px 8px;
    background: rgba(0, 0, 0, 0.3);
    border: 1px solid rgba(255, 255, 255, 0.1);
  }

  .st-schedule-label {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* 2-column compact layout where column 1 hugs the longest label */
  .st-form-grid {
    display: grid;
    grid-template-columns: max-content 1fr;
    column-gap: 18px;
    row-gap: 10px;
    align-items: center;
  }

  .st-grid-row {
    display: contents;
  }

  .st-align-top > .st-label-pad {
    align-self: start;
    padding-top: 6px;
  }

  .st-col-control {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
  }

  .st-col-stack {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
  }

  /* Hotkey capture box */
  .st-hotkey-box {
    min-width: 140px;
    text-align: center;
    cursor: pointer;
    user-select: none;
    font-family: inherit;
  }

  .st-hotkey-box.recording {
    outline: 1px solid rgba(255, 255, 255, 0.45);
    opacity: 0.9;
  }

  /* Small background image thumbnail */
  .st-bg-preview-wrap {
    border: 1px solid rgba(255, 255, 255, 0.14);
    border-radius: 4px;
    padding: 3px;
    background: rgba(0, 0, 0, 0.35);
    display: inline-flex;
  }

  .st-bg-preview {
    max-width: 140px;
    max-height: 78px;
    width: auto;
    height: auto;
    object-fit: contain;
    border-radius: 2px;
    display: block;
  }

  /* Range slider matching dark UI aesthetic */
  .st-slider {
    -webkit-appearance: none;
    appearance: none;
    width: 150px;
    height: 6px;
    background: rgba(255, 255, 255, 0.14);
    border: 1px solid rgba(255, 255, 255, 0.18);
    border-radius: 3px;
    outline: none;
    cursor: pointer;
  }

  .st-db-input {
    width: 70px;
    text-align: right;
    font-variant-numeric: tabular-nums;
  }

  .st-slider::-webkit-slider-thumb {
    -webkit-appearance: none;
    appearance: none;
    width: 14px;
    height: 14px;
    border-radius: 3px;
    background: #d8d8d8;
    border: 1px solid rgba(0, 0, 0, 0.6);
    cursor: grab;
    transition:
      background 0.12s ease,
      transform 0.1s ease;
  }

  .st-slider::-webkit-slider-thumb:hover {
    background: #ffffff;
  }

  .st-slider:active::-webkit-slider-thumb {
    cursor: grabbing;
    transform: scale(1.06);
  }

  .st-slider::-moz-range-thumb {
    width: 14px;
    height: 14px;
    border-radius: 3px;
    background: #d8d8d8;
    border: 1px solid rgba(0, 0, 0, 0.6);
    cursor: grab;
    transition:
      background 0.12s ease,
      transform 0.1s ease;
  }

  .st-slider-val {
    min-width: 38px;
    font-variant-numeric: tabular-nums;
  }
</style>
