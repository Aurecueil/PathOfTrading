use crate::auth::env::load_secret;
use crate::trade::{is_cloudflare_response, SharedRateLimiter};
use reqwest::header::{CONTENT_TYPE, COOKIE, USER_AGENT};
use reqwest::{Client, Response};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::{HashMap, HashSet};
use std::path::PathBuf;
use std::sync::Arc;
use std::time::Duration;
use tauri::{AppHandle, Manager, State};
use time::format_description::well_known::Rfc3339;
use time::OffsetDateTime;
use tokio::sync::{Mutex, Notify};

const AUTO_REFRESH_STAGGER: Duration = Duration::from_secs(30);
const MIN_REFRESH_MINUTES: u64 = 60;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HistoryItem {
    pub time: String,
    pub item_id: String,
    pub item: Value,
    #[serde(default)]
    pub price: Option<Value>,
}

#[derive(Debug, Deserialize)]
struct HistoryApiResponse {
    #[serde(default)]
    result: Vec<HistoryItem>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
struct LeagueHistoryStore {
    saves: Vec<Vec<HistoryItem>>,
    #[serde(default)]
    last_used_idx: Option<usize>,
    #[serde(default)]
    refresh_interval_mins: Option<u64>,
    #[serde(default)]
    last_refreshed_unix: Option<u64>,
    #[serde(default)]
    expired: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
struct PersistedHistory {
    leagues: HashMap<String, LeagueHistoryStore>,
    #[serde(default)]
    live_leagues: HashMap<String, Vec<String>>,
}

#[derive(Debug, Clone, Serialize)]
pub struct ExpiredLeagueInfo {
    pub realm: String,
    pub league: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct RefreshStatus {
    pub status: String,
    pub message: Option<String>,
    pub added_items: usize,
}
#[derive(Debug, Clone, Serialize)]
pub struct HistoryFetchResponse {
    pub saves: Vec<Vec<HistoryItem>>,
    pub last_refreshed_unix: Option<u64>,
    pub refresh_interval_mins: Option<u64>,
    pub next_refresh_unix: Option<u64>,
}

#[derive(Debug, Clone, Serialize)]
pub struct ScheduledRefreshInfo {
    pub realm: String,
    pub league: String,
    pub refresh_interval_mins: u64,
    pub last_refreshed_unix: Option<u64>,
    pub next_refresh_unix: u64,
}

fn league_key(realm: &str, league: &str) -> String {
    format!(
        "{}::{}",
        realm.trim().to_lowercase(),
        league.trim().to_lowercase()
    )
}

fn now_unix() -> u64 {
    OffsetDateTime::now_utc().unix_timestamp().max(0) as u64
}

fn parse_ts(s: &str) -> Option<OffsetDateTime> {
    OffsetDateTime::parse(s, &Rfc3339).ok()
}

fn oldest_ts(items: &[HistoryItem]) -> Option<OffsetDateTime> {
    items.iter().filter_map(|i| parse_ts(&i.time)).min()
}

fn has_credentials() -> bool {
    ["poesessid", "poetoken"].iter().all(|k| {
        load_secret(k)
            .ok()
            .flatten()
            .is_some_and(|s| !s.trim().is_empty())
    })
}

async fn fetch_history_trade(realm: &str, league: &str) -> Result<Response, String> {
    let poesessid = load_secret("poesessid")?
        .filter(|s| !s.trim().is_empty())
        .ok_or_else(|| "Missing poesessid".to_string())?;
    let poetoken = load_secret("poetoken")?
        .filter(|s| !s.trim().is_empty())
        .ok_or_else(|| "Missing poetoken".to_string())?;

    let mut cookies = vec![
        format!("POESESSID={poesessid}"),
        format!("poetoken={poetoken}"),
    ];
    if let Some(cf) = load_secret("cf_clearance")?.filter(|s| !s.trim().is_empty()) {
        cookies.push(format!("cf_clearance={cf}"));
    }

    let endpoint = crate::trade::get_endpoint();
    let trade_path = if realm == "poe2" { "trade2" } else { "trade" };
    let poe_platform = match realm {
        "xbox" => "xbox/",
        "sony" => "sony/",
        _ => "",
    };
    let url = format!("{endpoint}/api/{trade_path}/history/{poe_platform}{league}");

    Client::new()
        .get(&url)
        .header(CONTENT_TYPE, "application/json")
        .header(USER_AGENT, "Aurecueil.PathOfTrading (dc:aurecueil)")
        .header("X-Requested-With", "XMLHttpRequest")
        .header(COOKIE, cookies.join("; "))
        .send()
        .await
        .map_err(|e| format!("HTTP request error: {e}"))
}

impl LeagueHistoryStore {
    fn candidate_order(&self) -> Vec<usize> {
        let last = self.last_used_idx.filter(|&i| i < self.saves.len());
        let mut order = Vec::with_capacity(self.saves.len());
        if let Some(idx) = last {
            order.push(idx);
        }
        order.extend((0..self.saves.len()).filter(|&i| Some(i) != last));
        order
    }
    fn merge_batch(&mut self, incoming: Vec<HistoryItem>) -> usize {
        if incoming.is_empty() {
            return 0;
        }
        if self.saves.is_empty() {
            let count = incoming.len();
            self.saves.push(incoming);
            self.last_used_idx = Some(0);
            return count;
        }

        let order = self.candidate_order();
        let incoming_ids: HashSet<&str> = incoming.iter().map(|i| i.item_id.as_str()).collect();

        // 1. ID overlap: prepend unseen incoming entries to the matching save
        for &idx in &order {
            if self.saves[idx]
                .iter()
                .any(|item| incoming_ids.contains(item.item_id.as_str()))
            {
                let existing = &mut self.saves[idx];
                let existing_ids: HashSet<String> =
                    existing.iter().map(|i| i.item_id.clone()).collect();
                let mut new_entries: Vec<HistoryItem> = incoming
                    .into_iter()
                    .filter(|item| !existing_ids.contains(&item.item_id))
                    .collect();
                let added = new_entries.len();
                if added > 0 {
                    new_entries.extend(std::mem::take(existing));
                    *existing = new_entries;
                }
                self.last_used_idx = Some(idx);
                return added;
            }
        }

        // 2. Time overlap: if oldest fetched item is newer than oldest in save, merge into it
        if let Some(incoming_oldest) = oldest_ts(&incoming) {
            for &idx in &order {
                if oldest_ts(&self.saves[idx]).is_some_and(|oldest| incoming_oldest > oldest) {
                    let added = incoming.len();
                    let existing = &mut self.saves[idx];
                    let mut merged = incoming;
                    merged.extend(std::mem::take(existing));
                    merged.sort_by(|a, b| parse_ts(&b.time).cmp(&parse_ts(&a.time)));
                    *existing = merged;
                    self.last_used_idx = Some(idx);
                    return added;
                }
            }
        }

        // 3. Disjoint older history: store as a separate save list
        let added = incoming.len();
        self.saves.push(incoming);
        self.last_used_idx = Some(self.saves.len() - 1);
        added
    }
}

#[derive(Clone)]
pub struct TradeHistoryManager {
    state: Arc<Mutex<PersistedHistory>>,
    storage_path: Arc<Mutex<Option<PathBuf>>>,
    limiter: Arc<SharedRateLimiter>,
    wake_notify: Arc<Notify>,
}

impl TradeHistoryManager {
    pub fn new() -> Self {
        Self {
            state: Arc::new(Mutex::new(PersistedHistory::default())),
            storage_path: Arc::new(Mutex::new(None)),
            limiter: Arc::new(SharedRateLimiter::account_only(
                Arc::new(Notify::new()),
                true,
            )),
            wake_notify: Arc::new(Notify::new()),
        }
    }
    pub async fn set_live_leagues(&self, live_by_realm: HashMap<String, Vec<String>>) {
        let mut normalized_live: HashMap<String, Vec<String>> = HashMap::new();
        let mut live_keys: HashSet<String> = HashSet::new();

        for (realm, leagues) in live_by_realm {
            let norm_realm = realm.trim().to_lowercase();
            let mut norm_leagues = Vec::with_capacity(leagues.len());
            for league in leagues {
                let norm_league = league.trim().to_lowercase();
                if !norm_league.is_empty() {
                    live_keys.insert(league_key(&norm_realm, &norm_league));
                    norm_leagues.push(norm_league);
                }
            }
            normalized_live.insert(norm_realm, norm_leagues);
        }

        {
            let mut guard = self.state.lock().await;
            guard.live_leagues = normalized_live;

            guard.leagues.retain(|key, store| {
                if live_keys.contains(key) {
                    store.expired = false;
                    true
                } else {
                    store.expired = true;
                    store.refresh_interval_mins = None;
                    // Keep only if there is saved history; otherwise forget it
                    store.saves.iter().any(|batch| !batch.is_empty())
                }
            });
        }

        self.save_to_disk().await;
        self.wake_notify.notify_one();
    }

    pub async fn get_expired(&self) -> Vec<ExpiredLeagueInfo> {
        let guard = self.state.lock().await;
        let mut expired = Vec::new();

        for (key, store) in &guard.leagues {
            if store.expired && store.saves.iter().any(|batch| !batch.is_empty()) {
                if let Some((realm, league)) = key.split_once("::") {
                    expired.push(ExpiredLeagueInfo {
                        realm: realm.to_string(),
                        league: league.to_string(),
                    });
                }
            }
        }

        expired.sort_by(|a, b| a.realm.cmp(&b.realm).then_with(|| a.league.cmp(&b.league)));
        expired
    }
    pub fn start(&self, app: AppHandle) {
        let this = self.clone();
        tauri::async_runtime::spawn(async move {
            if let Ok(dir) = app.path().app_data_dir() {
                let _ = tokio::fs::create_dir_all(&dir).await;
                let path = dir.join("trade_history.json");
                if let Ok(bytes) = tokio::fs::read(&path).await {
                    match serde_json::from_slice::<PersistedHistory>(&bytes) {
                        Ok(mut loaded) => {
                            // Normalize existing keys to lowercase so prior saves match
                            loaded.leagues = loaded
                                .leagues
                                .into_iter()
                                .map(|(k, v)| (k.to_lowercase(), v))
                                .collect();
                            *this.state.lock().await = loaded;
                        }
                        Err(e) => eprintln!("Failed to parse trade_history.json: {e}"),
                    }
                }
                *this.storage_path.lock().await = Some(path);
            }
            this.run_auto_refresh_loop().await;
        });
    }

    async fn save_to_disk(&self) {
        let Some(path) = self.storage_path.lock().await.clone() else {
            return;
        };
        let serialized = serde_json::to_vec(&*self.state.lock().await).ok();
        if let Some(bytes) = serialized {
            let tmp = path.with_extension("json.tmp");
            if tokio::fs::write(&tmp, &bytes).await.is_ok() {
                let _ = tokio::fs::rename(&tmp, &path).await;
            }
        }
    }

    async fn run_auto_refresh_loop(&self) {
        loop {
            let now = now_unix();
            let mut due = Vec::new();
            let mut next_wait = 60u64;

            {
                let guard = self.state.lock().await;
                for (key, store) in &guard.leagues {
                    let Some(mins) = store.refresh_interval_mins.filter(|&m| m > 0) else {
                        continue;
                    };
                    let due_at = store
                        .last_refreshed_unix
                        .unwrap_or(0)
                        .saturating_add(mins.max(MIN_REFRESH_MINUTES) * 60);

                    if now >= due_at {
                        if let Some((realm, league)) = key.split_once("::") {
                            due.push((realm.to_string(), league.to_string()));
                        }
                    } else {
                        next_wait = next_wait.min(due_at - now);
                    }
                }
            }

            if !due.is_empty() {
                for (idx, (realm, league)) in due.into_iter().enumerate() {
                    if idx > 0 {
                        tokio::time::sleep(AUTO_REFRESH_STAGGER).await;
                    }
                    if !has_credentials() {
                        break;
                    }
                    let _ = self.execute_refresh(&realm, &league).await;
                }
                continue;
            }

            tokio::select! {
                _ = self.wake_notify.notified() => {},
                _ = tokio::time::sleep(Duration::from_secs(next_wait.max(1))) => {},
            }
        }
    }

    pub async fn execute_refresh(&self, realm: &str, league: &str) -> RefreshStatus {
        if !has_credentials() {
            return RefreshStatus {
                status: "error".to_string(),
                message: Some("Missing poesessid or poetoken".to_string()),
                added_items: 0,
            };
        }

        self.limiter.wait_for_slot(None).await;
        self.limiter.record(None).await;

        let resp = match fetch_history_trade(realm, league).await {
            Ok(r) => r,
            Err(e) => {
                return RefreshStatus {
                    status: "error".to_string(),
                    message: Some(e),
                    added_items: 0,
                };
            }
        };

        let status = resp.status();
        let headers = resp.headers().clone();
        self.limiter.reconcile(&headers).await;

        let text = resp.text().await.unwrap_or_default();
        if is_cloudflare_response(status, &headers, &text) {
            return RefreshStatus {
                status: "error".to_string(),
                message: Some("Cloudflare challenge".to_string()),
                added_items: 0,
            };
        }

        let parsed_val: Option<Value> = serde_json::from_str(&text).ok();
        let error_code = parsed_val
            .as_ref()
            .and_then(|j| j.get("error"))
            .and_then(|e| e.get("code"))
            .and_then(|c| c.as_i64());

        if status.as_u16() == 429 || error_code == Some(3) {
            let retry_secs = headers
                .get("retry-after")
                .and_then(|v| v.to_str().ok())
                .and_then(|s| s.parse::<u64>().ok())
                .unwrap_or(5);
            self.limiter
                .set_penalty(Duration::from_secs(retry_secs) + Duration::from_millis(500))
                .await;
            return RefreshStatus {
                status: "error".to_string(),
                message: Some(format!("Rate limited (retry after {retry_secs}s)")),
                added_items: 0,
            };
        }

        if let Some(err) = parsed_val.as_ref().and_then(|j| j.get("error")) {
            return RefreshStatus {
                status: "error".to_string(),
                message: Some(err.to_string()),
                added_items: 0,
            };
        }

        if !status.is_success() {
            return RefreshStatus {
                status: "error".to_string(),
                message: Some(format!("HTTP Error {status}: {text}")),
                added_items: 0,
            };
        }

        let parsed: HistoryApiResponse = match serde_json::from_str(&text) {
            Ok(p) => p,
            Err(e) => {
                return RefreshStatus {
                    status: "error".to_string(),
                    message: Some(format!("Invalid JSON: {e}")),
                    added_items: 0,
                };
            }
        };

        let key = league_key(realm, league);
        let added_items = {
            let mut guard = self.state.lock().await;
            let entry = guard.leagues.entry(key).or_default();
            let added = entry.merge_batch(parsed.result);
            entry.last_refreshed_unix = Some(now_unix());
            added
        };

        self.save_to_disk().await;

        RefreshStatus {
            status: "success".to_string(),
            message: None,
            added_items,
        }
    }

    pub async fn set_refresh(&self, realm: &str, league: &str, minutes: u64) {
        let key = league_key(realm, league);
        {
            let mut guard = self.state.lock().await;
            let entry = guard.leagues.entry(key).or_default();
            entry.refresh_interval_mins = if minutes == 0 {
                None
            } else {
                Some(minutes.max(MIN_REFRESH_MINUTES))
            };
        }
        self.save_to_disk().await;
        self.wake_notify.notify_one();
    }

    pub async fn get_history(&self, realm: &str, league: &str) -> HistoryFetchResponse {
        let key = league_key(realm, league);
        let guard = self.state.lock().await;
        match guard.leagues.get(&key) {
            Some(s) => {
                let next_refresh_unix = s.refresh_interval_mins.filter(|&m| m > 0).map(|mins| {
                    s.last_refreshed_unix
                        .unwrap_or(0)
                        .saturating_add(mins.max(MIN_REFRESH_MINUTES) * 60)
                });
                HistoryFetchResponse {
                    saves: s.saves.clone(),
                    last_refreshed_unix: s.last_refreshed_unix,
                    refresh_interval_mins: s.refresh_interval_mins,
                    next_refresh_unix,
                }
            }
            None => HistoryFetchResponse {
                saves: Vec::new(),
                last_refreshed_unix: None,
                refresh_interval_mins: None,
                next_refresh_unix: None,
            },
        }
    }

    pub async fn get_scheduled_refreshes(&self) -> Vec<ScheduledRefreshInfo> {
        let guard = self.state.lock().await;
        let mut list = Vec::new();
        for (key, store) in &guard.leagues {
            let Some(mins) = store.refresh_interval_mins.filter(|&m| m > 0) else {
                continue;
            };
            let Some((realm, league)) = key.split_once("::") else {
                continue;
            };
            let effective_mins = mins.max(MIN_REFRESH_MINUTES);
            let next_refresh_unix = store
                .last_refreshed_unix
                .unwrap_or(0)
                .saturating_add(effective_mins * 60);

            list.push(ScheduledRefreshInfo {
                realm: realm.to_string(),
                league: league.to_string(),
                refresh_interval_mins: effective_mins,
                last_refreshed_unix: store.last_refreshed_unix,
                next_refresh_unix,
            });
        }
        list.sort_by(|a, b| a.realm.cmp(&b.realm).then_with(|| a.league.cmp(&b.league)));
        list
    }
}

#[tauri::command]
pub async fn refresh(
    history: State<'_, TradeHistoryManager>,
    realm: String,
    league: String,
) -> Result<RefreshStatus, String> {
    Ok(history.execute_refresh(&realm, &league).await)
}

#[tauri::command]
pub async fn set_refresh(
    history: State<'_, TradeHistoryManager>,
    realm: String,
    league: String,
    minutes: u64,
) -> Result<(), String> {
    history.set_refresh(&realm, &league, minutes).await;
    Ok(())
}

#[tauri::command]
pub async fn fetch(
    history: State<'_, TradeHistoryManager>,
    realm: String,
    league: String,
) -> Result<HistoryFetchResponse, String> {
    Ok(history.get_history(&realm, &league).await)
}
#[tauri::command]
pub async fn get_scheduled_refreshes(
    history: State<'_, TradeHistoryManager>,
) -> Result<Vec<ScheduledRefreshInfo>, String> {
    Ok(history.get_scheduled_refreshes().await)
}
#[tauri::command]
pub async fn set_live_leagues(
    history: State<'_, TradeHistoryManager>,
    live_leagues: HashMap<String, Vec<String>>,
) -> Result<(), String> {
    history.set_live_leagues(live_leagues).await;
    Ok(())
}

#[tauri::command]
pub async fn get_expired(
    history: State<'_, TradeHistoryManager>,
) -> Result<Vec<ExpiredLeagueInfo>, String> {
    Ok(history.get_expired().await)
}
