<!-- src/lib/layout/MenuTabBar.svelte -->
<script lang="ts">
  import { onMount, tick } from "svelte";
  import { page } from "$app/stores";
  import { invoke } from "@tauri-apps/api/core";
  import { listen } from "@tauri-apps/api/event";
  import {
    openTabs,
    workspaceState,
    openProject,
    closeProject,
    navigateToProjectsHome,
    createNewProject,
    triggerSaveActiveProject,
    getActiveSharePayload,
    encodeSharePayloadToCode,
    updateActiveProjectDefaults,
    showToast,
    openExternalUrl,
  } from "$lib/project/projects.svelte";
  import { leaguesAll } from "$lib/trade/tradeStore";
  import type { League, Realm } from "$lib/types/leagues";
  import SettingsOverlay from "$lib/settings/SettingsOverlay.svelte";
  import { openSettings } from "$lib/settings/settingsState.svelte";
  import { authState } from "$lib/trade/tradeStore";
  import { t } from "$lib/translation/text";
  import { updaterState, renderMarkdown } from "$lib/update.svelte";
  import { telemetryLevel, setTelemetryLevel } from "$lib/project/telemetry";
  import Check from "$lib/settings/color/Check.svelte";
  import {
    importFromTradeInput,
    registerDeepLinks,
  } from "$lib/project/tradeImport";
  import HistoryOverlay from "$lib/trade/history/HistoryOverlay.svelte";

  let telemetryModalOpen = $state(false);
  let telemetryChoice = $state<0 | 1>(1); // default: Basic
  let telemetryDetailsOpen = $state(false);
  let teleTick = $state(0);
  let historyOverlayOpen = $state(false);

  let tradeImportOpen = $state(false);
  let tradeImportText = $state("");
  let tradeImportError = $state<string | null>(null);
  let tradeImportBusy = $state(false);
  let tradeInputEl: HTMLInputElement | null = null;

  function openTradeImportModal() {
    closeFileMenu();
    tradeImportText = "";
    tradeImportError = null;
    tradeImportOpen = true;
    tick().then(() => tradeInputEl?.focus());
  }

  async function submitTradeImport() {
    if (tradeImportBusy || !tradeImportText.trim()) return;
    tradeImportBusy = true;
    tradeImportError = null;
    try {
      await importFromTradeInput(tradeImportText);
      tradeImportOpen = false;
    } catch (err) {
      tradeImportError = err instanceof Error ? err.message : String(err);
    } finally {
      tradeImportBusy = false;
    }
  }

  function pickTelemetry(level: 0 | 1) {
    telemetryChoice = level;
    teleTick++;
  }

  const LOGIN_NOTICE_DELAY_SECS = 5;
  const VPN_LOGIN_NOTICE_DELAY_SECS = 10;
  const VPN_RISK_DELAY_SECS = 15;
  const VPN_DOCS_URL =
    "https://github.com/Aurecueil/PathOfTrading/blob/main/docs/vpn.md";

  let fileMenuOpen = $state(false);
  let realmLeagueExpanded = $state(false);
  let menuContainerEl: HTMLDivElement | null = null;

  // Account state
  let accountMenuOpen = $state(false);
  let accountContainerEl: HTMLDivElement | null = null;
  let isLoggedIn = $state(false);
  let accountName = $state<string | null>(null);
  let loginModalOpen = $state(false);
  let proceedCountdown = $state(0);
  let isVpnDetected = $state(false);
  let vpnRiskModalOpen = $state(false);
  let vpnRiskCountdown = $state(0);
  let sessionExpiredOpen = $state(false);

  const currentPathname = $derived($page.url.pathname);
  const isInsideProject = $derived(
    Boolean(currentPathname.startsWith("/projects/")),
  );

  const availableProjectLeagues = $derived(
    ($leaguesAll || []).filter(
      (l: League) => l.realm === workspaceState.activeProjectRealm,
    ),
  );

  // "Proceed & Login" is locked for 5s normally, or 10s when VPN is detected
  $effect(() => {
    if (!loginModalOpen) return;
    proceedCountdown = isVpnDetected
      ? VPN_LOGIN_NOTICE_DELAY_SECS
      : LOGIN_NOTICE_DELAY_SECS;
    const id = setInterval(() => {
      proceedCountdown = Math.max(0, proceedCountdown - 1);
      if (proceedCountdown === 0) clearInterval(id);
    }, 1000);
    return () => clearInterval(id);
  });

  // "RISK MY ACC" is locked for 15s each time the VPN risk notice opens
  $effect(() => {
    if (!vpnRiskModalOpen) return;
    vpnRiskCountdown = VPN_RISK_DELAY_SECS;
    const id = setInterval(() => {
      vpnRiskCountdown = Math.max(0, vpnRiskCountdown - 1);
      if (vpnRiskCountdown === 0) clearInterval(id);
    }, 1000);
    return () => clearInterval(id);
  });

  async function refreshAuthStatus() {
    try {
      const status = await invoke<{
        logged_in: boolean;
        username: string | null;
      }>("get_poe_auth_status");
      isLoggedIn = status.logged_in;
      accountName = status.username;

      authState.set(status.logged_in);

      if (isLoggedIn && !accountName) {
        invoke<string>("refresh_poetoken_background")
          .then(() => {
            invoke<{ logged_in: boolean; username: string | null }>(
              "get_poe_auth_status",
            )
              .then((updated) => {
                isLoggedIn = updated.logged_in;
                accountName = updated.username;
                authState.set(updated.logged_in);
              })
              .catch(() => {});
          })
          .catch(() => {
            // Background refresh failed -> show the Session Ended popup
            checkSessionExpired(true);
          });
      }
    } catch (err) {
      console.error("Failed to check PoE auth status:", err);
    }
  }
  function triggerSessionExpiredModal() {
    isLoggedIn = false;
    accountName = null;
    authState.set(false);
    closeFileMenu();
    closeAccountMenu();
    loginModalOpen = false;
    vpnRiskModalOpen = false;
    sessionExpiredOpen = true;
  }

  async function checkSessionExpired(forceOpen = false) {
    try {
      const expired = await invoke<boolean>("consume_session_expired");
      if (expired || forceOpen) {
        triggerSessionExpiredModal();
      }
    } catch (err) {
      console.error("Failed to check session expiry:", err);
      if (forceOpen) triggerSessionExpiredModal();
    }
  }
  onMount(() => {
    refreshAuthStatus();
    checkSessionExpired();
    const offDeepLinks = registerDeepLinks();
    const unlistenSuccess = listen("poe_auth_success", () => {
      refreshAuthStatus();
      sessionExpiredOpen = false;
      showToast("Logged in to Path of Exile");
    });

    const unlistenLogout = listen("poe_auth_logout", () => {
      isLoggedIn = false;
      accountName = null;
      accountMenuOpen = false;
      authState.set(false);
    });

    const unlistenExpired = listen("poe_session_expired", () => {
      checkSessionExpired(true);
    });
    if ($telemetryLevel === null) {
      telemetryChoice = 1;
      telemetryDetailsOpen = false;
      telemetryModalOpen = true;
    }
    return () => {
      unlistenSuccess.then((fn) => fn());
      unlistenLogout.then((fn) => fn());
      unlistenExpired.then((fn) => fn());
      offDeepLinks.then((fn) => fn());
    };
  });
  function closeTelemetryModal() {
    // Closing without confirming saves nothing; level stays unset
    telemetryModalOpen = false;
  }

  function confirmTelemetry() {
    setTelemetryLevel(telemetryChoice);
    telemetryModalOpen = false;
  }
  function closeFileMenu() {
    fileMenuOpen = false;
    realmLeagueExpanded = false;
  }

  function closeAccountMenu() {
    accountMenuOpen = false;
  }

  function handleWindowClick(e: MouseEvent) {
    const target = e.target as Node;
    if (fileMenuOpen && menuContainerEl && !menuContainerEl.contains(target)) {
      closeFileMenu();
    }
    if (
      accountMenuOpen &&
      accountContainerEl &&
      !accountContainerEl.contains(target)
    ) {
      closeAccountMenu();
    }
  }

  function handleWindowKeydown(e: KeyboardEvent) {
    if (e.key === "Escape") {
      if (fileMenuOpen) closeFileMenu();
      if (accountMenuOpen) closeAccountMenu();
      if (loginModalOpen) loginModalOpen = false;
      if (vpnRiskModalOpen) vpnRiskModalOpen = false;
      if (sessionExpiredOpen) sessionExpiredOpen = false;
      if (tradeImportOpen) tradeImportOpen = false;
      if (historyOverlayOpen) historyOverlayOpen = false;
      if (telemetryModalOpen) closeTelemetryModal();
      if (updaterState.whatsNewModalOpen) {
        updaterState.whatsNewModalOpen = false;
      }
    } else if (e.key === "Enter" && telemetryModalOpen) {
      // Let focused buttons (e.g. the details toggle) handle Enter themselves
      if (e.target instanceof HTMLButtonElement) return;
      e.preventDefault();
      confirmTelemetry();
    }
  }

  async function detectVpn(): Promise<boolean> {
    try {
      const active = await invoke<boolean>("is_vpn_active");
      isVpnDetected = Boolean(active);
      return isVpnDetected;
    } catch (err) {
      console.error("Failed to check VPN status:", err);
      isVpnDetected = false;
      return false;
    }
  }

  async function handleLoginClick() {
    await detectVpn();
    loginModalOpen = true;
  }

  async function startLogin() {
    try {
      await invoke("open_poe_login");
    } catch (err) {
      console.error("Failed to open PoE login window:", err);
      showToast("Failed to open login window");
    }
  }

  async function confirmLogin() {
    if (proceedCountdown > 0) return;
    loginModalOpen = false;
    if (isVpnDetected) {
      vpnRiskModalOpen = true;
      return;
    }
    await startLogin();
  }

  async function confirmVpnRiskLogin() {
    if (vpnRiskCountdown > 0) return;
    vpnRiskModalOpen = false;
    await startLogin();
  }

  async function reloginFromExpired() {
    sessionExpiredOpen = false;
    const vpnActive = await detectVpn();
    if (vpnActive) {
      vpnRiskModalOpen = true;
      return;
    }
    await startLogin();
  }

  async function handleLogoutClick() {
    closeAccountMenu();
    try {
      await invoke("logout_poe");
      isLoggedIn = false;
      accountName = null;
      showToast("Logged out of Path of Exile");
      authState.set(false);
    } catch (err) {
      console.error("Failed to log out:", err);
      showToast("Failed to log out");
    }
  }

  function handleMenuRealmChange(nextRealm: "pc" | "poe2" | "xbox" | "sony") {
    const list = ($leaguesAll || []).filter(
      (l: League) => l.realm === nextRealm,
    );
    let nextLeague = workspaceState.activeProjectLeague;
    if (
      list.length > 0 &&
      !list.some((l: any) => String(l.id) === nextLeague)
    ) {
      nextLeague = String(list[0].id);
    }
    updateActiveProjectDefaults(nextRealm, nextLeague);
  }

  function handleMenuLeagueChange(e: Event) {
    const nextLeague = (e.currentTarget as HTMLSelectElement).value;
    updateActiveProjectDefaults(workspaceState.activeProjectRealm, nextLeague);
  }

  async function handleNewProjectMenu() {
    closeFileMenu();
    const defaultLeague =
      availableProjectLeagues.length > 0
        ? String(availableProjectLeagues[0].id)
        : "Standard";
    const created = await createNewProject({
      name: "",
      realm: "pc",
      league: defaultLeague,
    });
    openProject({
      id: created.id,
      name: created.name,
      realm: created.realm,
    });
  }

  function handleOpenProjectsPage() {
    closeFileMenu();
    navigateToProjectsHome();
  }

  function handleOpenSettingsMenu() {
    closeFileMenu();
    openSettings();
  }

  async function handleSaveMenu() {
    closeFileMenu();
    const saved = await triggerSaveActiveProject();
    if (saved) showToast("Project saved");
  }

  function openImportModal(mode: "elements" | "new-project") {
    closeFileMenu();
    workspaceState.importModalMode = mode;
    workspaceState.importModalOpen = true;
  }

  async function handleCopyProjectShareCode(onlySelected: boolean = false) {
    closeFileMenu();
    const payload = getActiveSharePayload(onlySelected);
    if (!payload || !payload.items.length) {
      showToast(
        onlySelected
          ? "No elements selected to copy"
          : "Project has no elements to export",
      );
      return;
    }
    try {
      const code = await encodeSharePayloadToCode(payload);
      await navigator.clipboard.writeText(code);
      showToast(
        onlySelected
          ? `Copied share code for ${payload.items.length} selected item(s)`
          : `Copied share code for project (${payload.items.length} items + camera)`,
      );
    } catch (err) {
      console.error("Failed to copy share code:", err);
      showToast("Failed to generate share code");
    }
  }

  function handleTabClick(
    e: MouseEvent,
    tab: { id: string; name: string; realm: Realm },
  ) {
    e.preventDefault();
    if (workspaceState.activeProjectId === tab.id && isInsideProject) return;
    openProject(tab);
  }
</script>

<svelte:window onclick={handleWindowClick} onkeydown={handleWindowKeydown} />

<div class="menubar-row">
  <div class="menu-item-container" bind:this={menuContainerEl}>
    <button
      type="button"
      class="menu-btn"
      class:active={fileMenuOpen}
      aria-expanded={fileMenuOpen}
      onclick={() => {
        fileMenuOpen = !fileMenuOpen;
        if (fileMenuOpen) closeAccountMenu();
        if (!fileMenuOpen) realmLeagueExpanded = false;
      }}
    >
      {$t("file")}
    </button>

    {#if fileMenuOpen}
      <div class="dropdown-menu" role="presentation">
        <button
          type="button"
          class="dropdown-item"
          onclick={handleNewProjectMenu}
        >
          <span>{$t("new_project")}</span>
          <kbd>Ctrl+N</kbd>
        </button>
        <button
          type="button"
          class="dropdown-item"
          onclick={handleOpenProjectsPage}
        >
          <span>{$t("prject_selection")}</span>
          <kbd>Ctrl+O</kbd>
        </button>
        <div class="divider"></div>
        <button
          type="button"
          class="dropdown-item"
          disabled={!isInsideProject}
          onclick={handleSaveMenu}
        >
          <span>{$t("save_project")}</span>
          <kbd>Ctrl+S</kbd>
        </button>

        <button
          type="button"
          class="dropdown-item expandable-trigger"
          disabled={!isInsideProject}
          onclick={() => (realmLeagueExpanded = !realmLeagueExpanded)}
        >
          <span>{$t("project_realm_league")}</span>
          <span class="chevron">{realmLeagueExpanded ? "▾" : "▸"}</span>
        </button>

        {#if realmLeagueExpanded && isInsideProject}
          <div class="submenu-panel">
            <div class="submenu-row">
              <span class="submenu-label">Realm</span>
              <div class="realm-toggle-group">
                <button
                  type="button"
                  class="realm-opt"
                  class:selected={workspaceState.activeProjectRealm === "pc"}
                  onclick={() => handleMenuRealmChange("pc")}
                >
                  PoE
                </button>
                <button
                  type="button"
                  class="realm-opt"
                  class:selected={workspaceState.activeProjectRealm === "xbox"}
                  onclick={() => handleMenuRealmChange("xbox")}
                >
                  PoE (xbox)
                </button>
                <button
                  type="button"
                  class="realm-opt"
                  class:selected={workspaceState.activeProjectRealm === "sony"}
                  onclick={() => handleMenuRealmChange("sony")}
                >
                  PoE (sony)
                </button>
                <button
                  type="button"
                  class="realm-opt"
                  class:selected={workspaceState.activeProjectRealm === "poe2"}
                  onclick={() => handleMenuRealmChange("poe2")}
                >
                  PoE 2
                </button>
              </div>
            </div>

            <div class="submenu-row">
              <span class="submenu-label">League</span>
              <select
                class="submenu-select"
                value={workspaceState.activeProjectLeague}
                onchange={handleMenuLeagueChange}
              >
                {#if availableProjectLeagues.length === 0}
                  <option value={workspaceState.activeProjectLeague}>
                    {workspaceState.activeProjectLeague || "Standard"}
                  </option>
                {:else}
                  {#each availableProjectLeagues as l (l.id)}
                    <option value={String(l.id)}>
                      {l.text || l.id}
                    </option>
                  {/each}
                {/if}
              </select>
            </div>
          </div>
        {/if}

        <div class="divider"></div>
        <button
          type="button"
          class="dropdown-item"
          disabled={!isInsideProject}
          onclick={() => openImportModal("elements")}
        >
          <span>{$t("import_elements_from_code")}</span>
        </button>
        <button
          type="button"
          class="dropdown-item"
          onclick={() => openImportModal("new-project")}
        >
          <span>{$t("import_project_from_code")}</span>
        </button>
        <div class="divider"></div>
        <button
          type="button"
          class="dropdown-item"
          onclick={openTradeImportModal}
        >
          <span>Import from trade link</span>
        </button>
        <div class="divider"></div>
        <button
          type="button"
          class="dropdown-item"
          disabled={!isInsideProject}
          onclick={() => handleCopyProjectShareCode(false)}
        >
          <span>{$t("copy_project_code")}</span>
        </button>
        <button
          type="button"
          class="dropdown-item"
          disabled={!isInsideProject}
          onclick={() => handleCopyProjectShareCode(true)}
        >
          <span>{$t("copy_selected_elements_code")}</span>
        </button>
        <div class="divider"></div>
        <button
          type="button"
          class="dropdown-item"
          onclick={() => {
            closeFileMenu();
            historyOverlayOpen = true;
          }}
        >
          <span>Trade History</span>
        </button>
        <div class="divider"></div>
        <button
          type="button"
          class="dropdown-item"
          onclick={handleOpenSettingsMenu}
        >
          <span>{$t("settings")}</span>
        </button>
      </div>
    {/if}
  </div>

  <nav class="tabs">
    {#each openTabs.filter((t) => !t.isSettings) as tab (tab.id)}
      <div
        class="tab"
        class:active-tab={isInsideProject &&
          workspaceState.activeProjectId === tab.id}
      >
        <a href={`/projects/${tab.id}`} onclick={(e) => handleTabClick(e, tab)}>
          <img
            src={`/${encodeURIComponent(tab.realm.toLowerCase())}.png`}
            alt={tab.realm || "pc"}
            class="tab-realm-icon"
          />
          <span>{tab.name?.trim() || "New Project"}</span>
          {#if tab.dirty}
            <span class="dirty-dot" title="Unsaved changes">●</span>
          {/if}
        </a>
        <button
          class="tab-close-btn"
          type="button"
          title="Close tab"
          onclick={(e) => {
            e.stopPropagation();
            closeProject(tab.id, currentPathname);
          }}
        >
          ×
        </button>
      </div>
    {/each}
  </nav>

  <!-- Right Side Controls: Update / What's New (Left of Login) + Account Button -->
  <div class="right-controls">
    {#if updaterState.updateAvailable}
      {#if updaterState.isUpdating}
        <div
          class="update-progress-pill"
          title={updaterState.updateDownloaded
            ? "Restarting..."
            : `Downloading v${updaterState.updateVersion}: ${updaterState.updateProgress}%`}
        >
          <div
            class="update-progress-fill"
            style="width: {updaterState.updateProgress}%"
          ></div>
          <span class="update-progress-label">
            {updaterState.updateDownloaded
              ? "Restarting..."
              : `Downloading ${updaterState.updateProgress}%`}
          </span>
        </div>
      {:else}
        <button
          type="button"
          class="menu-btn update-download-btn"
          onclick={() => updaterState.downloadAndInstallUpdate()}
          title={`Download Update v${updaterState.updateVersion}`}
        >
          Download v{updaterState.updateVersion}
        </button>
      {/if}
    {:else if updaterState.whatsNew}
      <button
        type="button"
        class="menu-btn whats-new-btn"
        class:active={updaterState.whatsNewModalOpen}
        onclick={() => (updaterState.whatsNewModalOpen = true)}
      >
        What's New
      </button>
    {/if}

    <!-- Top-Right Account Button -->
    <div
      class="menu-item-container account-container"
      bind:this={accountContainerEl}
    >
      {#if !isLoggedIn}
        <button
          type="button"
          class="menu-btn account-btn"
          onclick={handleLoginClick}
        >
          Log In
        </button>
      {:else}
        <button
          type="button"
          class="menu-btn account-btn logged-in"
          class:active={accountMenuOpen}
          aria-expanded={accountMenuOpen}
          onclick={() => {
            accountMenuOpen = !accountMenuOpen;
            if (accountMenuOpen) closeFileMenu();
          }}
        >
          <span>{accountName || "Logged In"}</span>
          <span class="chevron">{accountMenuOpen ? "▴" : "▾"}</span>
        </button>

        {#if accountMenuOpen}
          <div class="dropdown-menu account-dropdown" role="presentation">
            <button
              type="button"
              class="dropdown-item logout-item"
              onclick={handleLogoutClick}
            >
              <span>Log Out</span>
            </button>
          </div>
        {/if}
      {/if}
    </div>
  </div>
</div>

<!-- Settings overlay (opened via File > Settings) -->
<SettingsOverlay />
<HistoryOverlay
  open={historyOverlayOpen}
  onClose={() => (historyOverlayOpen = false)}
/>
{#if tradeImportOpen}
  <div
    class="modal-backdrop"
    role="presentation"
    onclick={() => (tradeImportOpen = false)}
  >
    <div
      class="modal-card"
      role="dialog"
      aria-label="Import from trade link"
      onclick={(e) => e.stopPropagation()}
    >
      <div class="modal-header">
        <h3 class="modal-title">Import from trade link</h3>
        <button
          type="button"
          class="modal-close-btn"
          onclick={() => (tradeImportOpen = false)}
          title="Close (Esc)"
        >
          ✕
        </button>
      </div>
      <div class="modal-content">
        <input
          class="trade-input"
          type="text"
          placeholder="https://www.pathofexile.com/trade/search/Standard/..."
          bind:this={tradeInputEl}
          bind:value={tradeImportText}
          onkeydown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              submitTradeImport();
            }
          }}
        />
        <p class="small-text">Paste the trade link.</p>
        {#if tradeImportError}<p class="import-error">
            {tradeImportError}
          </p>{/if}
      </div>
      <div class="modal-actions">
        <button
          type="button"
          class="btn-secondary"
          onclick={() => (tradeImportOpen = false)}
        >
          Cancel
        </button>
        <button
          type="button"
          class="btn-primary"
          disabled={tradeImportBusy || !tradeImportText.trim()}
          onclick={submitTradeImport}
        >
          {tradeImportBusy ? "Importing..." : "Import"}
        </button>
      </div>
    </div>
  </div>
{/if}
<!-- What's New Modal -->
{#if updaterState.whatsNewModalOpen && updaterState.whatsNew}
  <div
    class="modal-backdrop"
    role="presentation"
    onclick={() => (updaterState.whatsNewModalOpen = false)}
  >
    <div
      class="modal-card whats-new-card"
      role="dialog"
      aria-label="What's New"
      onclick={(e) => e.stopPropagation()}
    >
      <div class="modal-header">
        <h3 class="modal-title">
          version {updaterState.whatsNew.version}
        </h3>
        <button
          type="button"
          class="modal-close-btn"
          onclick={() => (updaterState.whatsNewModalOpen = false)}
          title="Close (Esc)"
        >
          ✕
        </button>
      </div>

      <div class="modal-content markdown-notes">
        {#if updaterState.whatsNew.body}
          {@html renderMarkdown(updaterState.whatsNew.body)}
        {:else}
          <p class="small-text">No patch notes provided for this version.</p>
        {/if}
      </div>

      <div class="modal-actions">
        <button
          type="button"
          class="btn-primary"
          onclick={() => (updaterState.whatsNewModalOpen = false)}
        >
          Close
        </button>
      </div>
    </div>
  </div>
{/if}
<!-- Telemetry choice (first launch) -->
{#if telemetryModalOpen}
  <div class="modal-backdrop" role="presentation" onclick={closeTelemetryModal}>
    <div
      class="modal-card"
      role="dialog"
      aria-label="Telemetry"
      onclick={(e) => e.stopPropagation()}
    >
      <div class="modal-header">
        <h3 class="modal-title">Telemetry</h3>
        <button
          type="button"
          class="modal-close-btn"
          onclick={closeTelemetryModal}
          title="Close (Esc)"
        >
          ✕
        </button>
      </div>

      <div class="tele-options">
        {#key teleTick}
          <div class="tele-option" class:selected={telemetryChoice === 0}>
            <Check
              checked={telemetryChoice === 0}
              label="None"
              onchange={() => pickTelemetry(0)}
            />
          </div>

          <div class="tele-option" class:selected={telemetryChoice === 1}>
            <Check
              checked={telemetryChoice === 1}
              label="Basic"
              onchange={() => pickTelemetry(1)}
            />
            <button
              type="button"
              class="tele-expand-btn"
              aria-expanded={telemetryDetailsOpen}
              onclick={() => (telemetryDetailsOpen = !telemetryDetailsOpen)}
            >
              <span class="chevron">{telemetryDetailsOpen ? "▾" : "▸"}</span>
              Details
            </button>
            {#if telemetryDetailsOpen}
              <p class="tele-details">Fully anonymous, for CCU only.</p>
            {/if}
          </div>
        {/key}
      </div>

      <div class="tele-footer">
        <span class="tele-footer-text">
          You can change this later in Settings.
        </span>
        <button type="button" class="btn-primary" onclick={confirmTelemetry}>
          Confirm
        </button>
      </div>
    </div>
  </div>
{/if}
<!-- Notice Modal for Login -->
{#if loginModalOpen}
  <div
    class="modal-backdrop"
    role="presentation"
    onclick={() => (loginModalOpen = false)}
  >
    <div
      class="modal-card"
      role="dialog"
      aria-label="Login Notice"
      onclick={(e) => e.stopPropagation()}
    >
      <div class="modal-header">
        <h3 class="modal-title">Notice</h3>
        <button
          type="button"
          class="modal-close-btn"
          onclick={() => (loginModalOpen = false)}
          title="Close"
        >
          ✕
        </button>
      </div>

      <div class="modal-content">
        <h4>TOU-grayzone</h4>
        <p>
          Login function is technically breaks <a
            href="https://www.pathofexile.com/legal/terms-of-use-and-privacy-policy"
            target="_blank"
            rel="noreferrer"
            onclick={(e) => {
              e.preventDefault();
              openExternalUrl(
                "https://www.pathofexile.com/legal/terms-of-use-and-privacy-policy",
              );
            }}
          >
            GGG TOU
          </a> section 7i, but isnt actively punnished if not abused.
        </p>
        {#if isVpnDetected}
          <p class="vpn-warning-line">
            <span class="vpn-red">VPN</span> or other
            <span class="vpn-red">proxy via public IP</span> has
            <span class="vpn-red">high risk</span> of
            <span class="vpn-red">Trade Ban</span>
            <a
              href={VPN_DOCS_URL}
              target="_blank"
              rel="noreferrer"
              onclick={(e) => {
                e.preventDefault();
                openExternalUrl(VPN_DOCS_URL);
              }}
            >
              Learn More
            </a>
          </p>
        {/if}
        <p class="small-text">You use the login feature at your own risk.</p>
        <p class="small-text">
          Login is only required to use "Live Search" and "Teleport to hideout".
        </p>

        <h4>Data Safety</h4>
        <p>
          All you data is kept locally. You can verify truthfulness of this
          claim by checking <a
            href="https://github.com/Aurecueil/PathOfTrading"
            target="_blank"
            rel="noreferrer"
            onclick={(e) => {
              e.preventDefault();
              openExternalUrl("https://github.com/Aurecueil/PathOfTrading");
            }}
          >
            source code.
          </a>
        </p>
      </div>

      <div class="modal-actions">
        <button
          type="button"
          class="btn-secondary"
          onclick={() => (loginModalOpen = false)}
        >
          Cancel
        </button>
        <button
          type="button"
          class="btn-primary"
          disabled={proceedCountdown > 0}
          onclick={confirmLogin}
        >
          {proceedCountdown > 0
            ? `Proceed & Login (${proceedCountdown})`
            : "Proceed & Login"}
        </button>
      </div>
    </div>
  </div>
{/if}

<!-- Second Confirmation Modal for VPN / Proxy Risk -->
{#if vpnRiskModalOpen}
  <div
    class="modal-backdrop"
    role="presentation"
    onclick={() => (vpnRiskModalOpen = false)}
  >
    <div
      class="modal-card"
      role="dialog"
      aria-label="VPN Trade Ban Warning"
      onclick={(e) => e.stopPropagation()}
    >
      <div class="modal-header">
        <h3 class="modal-title vpn-red">Warning</h3>
        <button
          type="button"
          class="modal-close-btn"
          onclick={() => (vpnRiskModalOpen = false)}
          title="Close"
        >
          ✕
        </button>
      </div>

      <div class="modal-content vpn-risk-content">
        <p>
          Using the app with <span class="vpn-red">VPN</span> or other
          <span class="vpn-red">IP proxy</span> carries
          <span class="vpn-red">HIGH risk</span> of
          <span class="vpn-red">TRADE BAN</span>,
          <a
            href={VPN_DOCS_URL}
            target="_blank"
            rel="noreferrer"
            onclick={(e) => {
              e.preventDefault();
              openExternalUrl(VPN_DOCS_URL);
            }}
          >
            Learn More
          </a>
        </p>
        <p>It is recommended that u do not use the app with them.</p>
        <p>
          You are doing this at you <span class="vpn-red">OWN RISK</span>
        </p>
      </div>

      <div class="modal-actions">
        <button
          type="button"
          class="btn-green"
          onclick={() => (vpnRiskModalOpen = false)}
        >
          Cancel
        </button>
        <button
          type="button"
          class="btn-red"
          disabled={vpnRiskCountdown > 0}
          onclick={confirmVpnRiskLogin}
        >
          {vpnRiskCountdown > 0
            ? `RISK MY ACC (${vpnRiskCountdown})`
            : "RISK MY ACC"}
        </button>
      </div>
    </div>
  </div>
{/if}

<!-- Session ended (Cloudflare blocked the session and it was logged out) -->
{#if sessionExpiredOpen}
  <div
    class="modal-backdrop"
    role="presentation"
    onclick={() => (sessionExpiredOpen = false)}
  >
    <div
      class="modal-card"
      role="dialog"
      aria-label="Session ended"
      onclick={(e) => e.stopPropagation()}
    >
      <div class="modal-header">
        <h3 class="modal-title">Session ended</h3>
        <button
          type="button"
          class="modal-close-btn"
          onclick={() => (sessionExpiredOpen = false)}
          title="Close"
        >
          ✕
        </button>
      </div>

      <div class="modal-content">
        <p>Your session has ended, you need to relogin.</p>
        <p class="small-text">
          Until then, searches keep working without an account.
        </p>
      </div>

      <div class="modal-actions">
        <button
          type="button"
          class="btn-secondary"
          onclick={() => (sessionExpiredOpen = false)}
        >
          Close
        </button>
        <button type="button" class="btn-primary" onclick={reloginFromExpired}>
          Log In
        </button>
      </div>
    </div>
  </div>
{/if}

<style>
  .menubar-row {
    min-height: 28px;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 3px 6px;
    background: #040608;
    border-bottom: 1px solid #777777;
    font-family: var(--font-styled);
    font-size: var(--font-size-sm);
    line-height: var(--leading-normal);
  }

  .menu-item-container {
    position: relative;
    flex-shrink: 0;
  }

  .right-controls {
    margin-left: auto;
    display: flex;
    align-items: center;
    gap: 6px;
    flex-shrink: 0;
  }

  /* Base Trigger Buttons & Tabs */
  .menu-btn,
  .tab {
    font-family: var(--font-styled);
    display: inline-flex;
    align-items: center;
    gap: 5px;
    height: 22px;
    padding: 2px 8px;
    background-color: #050505;
    border: 1px solid #777777;
    border-radius: 0px;
    color: #d3d3d3;
    font-size: var(--font-size-sm);
    line-height: 1;
    cursor: pointer;
    flex-shrink: 0;
    text-decoration: none;
    font-weight: 400;
  }

  .menu-btn:hover,
  .tab:hover {
    background-color: #111111;
    border-color: var(--colour-value-default, #ffffff);
    color: var(--colour-value-default, #ffffff);
  }

  .menu-btn.active,
  .tab.active-tab {
    background-color: #2a2a2a;
    border-color: var(--colour-value-default, #ffffff);
    color: var(--colour-value-default, #ffffff);
  }

  /* Green Download Button */
  .update-download-btn {
    background-color: #0d2812;
    border-color: #38a149;
    color: #7ee787;
  }

  .update-download-btn:hover {
    background-color: #153e1c;
    border-color: #6fdd8b;
    color: var(--colour-value-default, #ffffff);
  }

  /* Inline Progress Bar replacing Download Button */
  .update-progress-pill {
    position: relative;
    height: 22px;
    min-width: 130px;
    background: #050505;
    border: 1px solid #38a149;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 0 8px;
    overflow: hidden;
  }

  .update-progress-fill {
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
    background: #1f632b;
    transition: width 0.15s ease;
    z-index: 0;
  }

  .update-progress-label {
    position: relative;
    z-index: 1;
    font-size: var(--font-size-sm);
    color: var(--colour-value-default, #ffffff);
    white-space: nowrap;
  }

  .tabs {
    display: flex;
    align-items: center;
    gap: 4px;
    flex: 1;
    min-width: 0;
    overflow-x: auto;
  }

  .tabs::-webkit-scrollbar {
    height: 4px;
  }

  .tab a {
    color: inherit;
    text-decoration: none;
    font-size: var(--font-size-sm);
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }

  .tab-realm-icon {
    width: 14px;
    height: 14px;
    object-fit: contain;
    flex-shrink: 0;
  }

  .dirty-dot {
    color: #ff5555;
    font-size: 10px;
  }

  .tab .tab-close-btn {
    background: transparent;
    border: none;
    color: #888888;
    cursor: pointer;
    padding: 0 0 0 2px;
    font-size: var(--font-size-default);
    line-height: 1;
    display: inline-flex;
    align-items: center;
  }

  .tab .tab-close-btn:hover {
    color: #ff5555;
  }

  .dropdown-menu {
    position: absolute;
    top: 100%;
    left: 0;
    min-width: 240px;
    background: #000000;
    border: 1px solid var(--colour-value-default, #ffffff);
    border-radius: 0px;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.85);
    padding: 1px 0;
    display: flex;
    flex-direction: column;
    z-index: 1100;
  }

  .dropdown-menu.account-dropdown {
    left: auto;
    right: 0;
    min-width: 160px;
  }

  .dropdown-item {
    font-family: var(--font-styled);
    display: flex;
    justify-content: space-between;
    align-items: center;
    background: #000000;
    border: none;
    border-radius: 0px;
    color: var(--color-tier-neutral);
    padding: 2px 6px;
    font-size: var(--font-size-sm);
    line-height: var(--leading-normal);
    cursor: pointer;
    text-align: left;
  }

  .dropdown-item:hover:not(:disabled),
  .dropdown-item:focus:not(:disabled) {
    background: #545454;
    color: var(--colour-value-default, #ffffff);
  }

  .dropdown-item:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }

  .dropdown-item kbd {
    font-family: var(--font-monospace);
    font-size: 11px;
    color: #888888;
  }

  .chevron {
    font-size: 11px;
    color: #888888;
  }

  .submenu-panel {
    background: #050505;
    border-top: 1px solid #777777;
    border-bottom: 1px solid #777777;
    padding: 4px 6px;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .submenu-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .submenu-label {
    font-size: var(--font-size-sm);
    color: #888888;
  }

  .realm-toggle-group {
    display: flex;
    gap: 4px;
  }

  .realm-opt {
    font-family: var(--font-styled);
    background: #000000;
    border: 1px solid #777777;
    border-radius: 0px;
    color: #d3d3d3;
    font-size: var(--font-size-sm);
    padding: 1px 6px;
    cursor: pointer;
  }

  .realm-opt.selected {
    background: #2a2a2a;
    border-color: var(--colour-value-default, #ffffff);
    color: var(--colour-value-default, #ffffff);
    font-family: var(--font-styled-bold);
    font-weight: 700;
  }

  .submenu-select {
    font-family: var(--font-styled);
    background: #000000;
    border: 1px solid #777777;
    border-radius: 0px;
    color: var(--colour-value-default, #ffffff);
    font-size: var(--font-size-sm);
    padding: 1px 4px;
    width: 145px;
    flex-shrink: 0;
    outline: none;
  }

  .submenu-select option {
    background: #000000;
    color: var(--colour-value-default, #ffffff);
  }

  .divider {
    height: 1px;
    background: #777777;
    margin: 2px 0;
  }

  .logout-item {
    color: #ff6666;
  }

  .logout-item:hover:not(:disabled) {
    background: #545454;
    color: #ff6666;
  }

  /* Modals */
  .modal-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.75);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 2000;
    font-family: var(--font-styled);
  }

  .modal-card {
    width: 440px;
    max-width: 92vw;
    background: #050505;
    border: 1px solid #777777;
    border-radius: 0px;
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 10px;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.9);
    color: #d3d3d3;
  }

  .whats-new-card {
    width: 480px;
    max-height: 80vh;
  }

  .modal-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    border-bottom: 1px solid #333333;
    padding-bottom: 4px;
  }

  .modal-title {
    margin: 0;
    font-family: var(--font-styled-bold);
    font-size: var(--font-size-default);
    font-weight: 700;
    color: #e0e0e0;
    line-height: var(--leading-normal);
  }

  .modal-close-btn {
    font-family: var(--font-styled);
    background: transparent;
    border: none;
    border-radius: 0px;
    color: #888888;
    cursor: pointer;
    font-size: var(--font-size-sm);
    padding: 0 4px;
    line-height: 1;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .modal-close-btn:hover {
    color: #ff5555;
    background: transparent;
  }

  .modal-content {
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: var(--font-size-sm);
    color: #d3d3d3;
    line-height: 1.4;
  }

  .markdown-notes {
    max-height: 320px;
    overflow-y: auto;
    padding-right: 4px;
    user-select: text;
  }

  .markdown-notes :global(h1),
  .markdown-notes :global(h2),
  .markdown-notes :global(h3) {
    color: var(--colour-value-default, #ffffff);
    margin: 6px 0 2px 0;
    font-family: var(--font-styled-bold);
    font-size: var(--font-size-default);
    border-bottom: 1px solid #222222;
    padding-bottom: 2px;
  }

  .markdown-notes :global(ul) {
    margin: 4px 0;
    padding-left: 18px;
  }

  .markdown-notes :global(code) {
    background: #151515;
    border: 1px solid #333333;
    padding: 1px 4px;
    font-family: var(--font-monospace);
    font-size: 11px;
    color: #e0e0e0;
  }

  .modal-content h4 {
    margin: 4px 0 0 0;
    font-family: var(--font-styled-bold);
    font-size: var(--font-size-default);
    color: var(--colour-value-default, #ffffff);
    font-weight: 700;
  }

  .modal-content p {
    margin: 0;
  }

  .modal-content a {
    color: #66b2ff;
    text-decoration: underline;
  }

  .modal-content a:hover {
    color: #99ccff;
  }

  .modal-content .small-text {
    font-size: var(--font-size-sm);
    color: var(--color-tier-neutral);
  }

  .vpn-warning-line,
  .vpn-risk-content {
    color: var(--colour-value-default, #ffffff);
  }

  .vpn-risk-content {
    gap: 10px;
  }

  .vpn-red {
    color: #ff4d4d;
    font-family: var(--font-styled-bold);
    font-weight: 700;
  }

  .modal-actions {
    display: flex;
    justify-content: flex-end;
    gap: 6px;
    margin-top: 4px;
  }

  .btn-primary,
  .btn-secondary,
  .btn-green,
  .btn-red {
    font-family: var(--font-styled);
    font-size: var(--font-size-sm);
    height: 26px;
    line-height: 1;
    padding: 0 10px;
    border-radius: 0px;
    font-weight: 400;
    cursor: pointer;
    background: #000000;
    border: 1px solid var(--color-mod-pseudo);
    color: var(--colour-value-default, #ffffff);
    white-space: nowrap;
    transition:
      background 0.1s ease,
      border-color 0.1s ease,
      color 0.1s ease;
  }

  .btn-primary {
    border-color: var(--colour-value-default, #ffffff);
  }

  .btn-primary:hover:not(:disabled),
  .btn-primary:focus:not(:disabled),
  .btn-secondary:hover,
  .btn-secondary:focus {
    background: #111111;
    border-color: var(--colour-value-default, #ffffff);
    color: var(--colour-value-default, #ffffff);
    outline: none;
  }

  .btn-primary:disabled {
    opacity: 0.4;
    border-color: var(--color-mod-pseudo);
    cursor: not-allowed;
  }

  .btn-green {
    color: #7ee787;
  }

  .btn-green:hover,
  .btn-green:focus {
    background: #111111;
    border-color: var(--colour-value-default, #ffffff);
    color: #7ee787;
    outline: none;
  }

  .btn-red {
    color: #ff4d4d;
    font-family: var(--font-styled-bold);
    font-weight: 700;
  }

  .btn-red:hover:not(:disabled),
  .btn-red:focus:not(:disabled) {
    background: #111111;
    border-color: var(--colour-value-default, #ffffff);
    color: #ff4d4d;
    outline: none;
  }

  .btn-red:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }

  .tele-options {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 4px 2px;
  }

  .tele-option {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 2px;
  }

  .tele-option :global(.pb-check-text) {
    color: #888888;
  }

  .tele-option.selected :global(.pb-check-text) {
    color: var(--colour-value-default, #ffffff);
  }

  .tele-expand-btn {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    background: transparent;
    border: none;
    color: #888888;
    font-family: var(--font-styled);
    font-size: var(--font-size-sm);
    cursor: pointer;
    padding: 0 0 0 24px;
  }

  .tele-expand-btn:hover {
    color: var(--colour-value-default, #ffffff);
  }

  .tele-details {
    margin: 0;
    padding-left: 24px;
    font-size: var(--font-size-sm);
    color: var(--color-tier-neutral);
  }

  .tele-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    border-top: 1px solid #333333;
    padding-top: 8px;
  }

  .tele-footer-text {
    font-size: var(--font-size-sm);
    color: var(--color-tier-neutral);
  }

  .trade-input {
    font-family: var(--font-styled);
    background: #000000;
    border: 1px solid #777777;
    border-radius: 0;
    color: var(--colour-value-default, #ffffff);
    font-size: var(--font-size-sm);
    padding: 4px 6px;
    outline: none;
    width: 100%;
    user-select: text;
  }

  .trade-input:focus {
    border-color: var(--colour-value-default, #ffffff);
  }

  .import-error {
    color: #ff6666;
    font-size: var(--font-size-sm);
  }
</style>
