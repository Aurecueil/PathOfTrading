use reqwest::header::USER_AGENT;
use reqwest::redirect::Policy;
use reqwest::{Client, Url};

const MAX_IMAGE_BYTES: usize = 2 * 1024 * 1024; // 2 MB
const ALLOWED_HOSTS: [&str; 3] = [
    "repoe-fork.github.io",
    "www.pathofexile.com",
    "web.poecdn.com",
];

#[tauri::command]
pub async fn fetch_image_bytes(url: String) -> Result<Vec<u8>, String> {
    let parsed = Url::parse(&url).map_err(|_| "Invalid URL".to_string())?;

    if parsed.scheme() != "https" {
        return Err("Only HTTPS URLs are allowed".to_string());
    }

    let host = parsed.host_str().unwrap_or("");
    if !ALLOWED_HOSTS.contains(&host) {
        return Err(format!("Host not allowed: {host}"));
    }

    // Disable redirects so a whitelisted URL cannot redirect to an external host
    let client = Client::builder()
        .redirect(Policy::none())
        .build()
        .map_err(|e| format!("Failed to build HTTP client: {e}"))?;

    let mut res = client
        .get(parsed)
        .header(USER_AGENT, "Aurecueil.PathOfTrading (dc:aurecueil)")
        .send()
        .await
        .map_err(|e| format!("Network request failed: {e}"))?;

    let status = res.status();
    if !status.is_success() {
        return Err(format!("CDN returned error status: {status}"));
    }

    // Fast-fail if Content-Length exceeds 2 MB
    if let Some(len) = res.content_length() {
        if len > MAX_IMAGE_BYTES as u64 {
            return Err("Image exceeds maximum allowed size of 2 MB".to_string());
        }
    }

    // Stream chunks and abort immediately if total bytes exceed 2 MB
    let mut buffer = Vec::new();
    while let Some(chunk) = res
        .chunk()
        .await
        .map_err(|e| format!("Failed to read image byte stream: {e}"))?
    {
        if buffer.len() + chunk.len() > MAX_IMAGE_BYTES {
            return Err("Image exceeds maximum allowed size of 2 MB".to_string());
        }
        buffer.extend_from_slice(&chunk);
    }

    Ok(buffer)
}
