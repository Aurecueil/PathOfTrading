use std::env;
use std::fmt::Debug;
use std::net::{IpAddr, UdpSocket};
use std::process::Command;

const INTERFACE_PREFIXES: &[&str] = &["tun", "utun", "tap", "wg", "nordlynx", "tailscale", "zt"];

const FRIENDLY_KEYWORDS: &[&str] = &[
    "wireguard",
    "openvpn",
    "wintun",
    "vpn",
    "nordlynx",
    "proton",
    "mullvad",
    "tailscale",
    "zerotier",
    "cloudflare warp",
];

fn matches_vpn<T: Debug>(name: &str, friendly: Option<&str>, if_type: T) -> bool {
    // Removed "Ppp" to avoid flagging PPPoE home ISPs
    if format!("{:?}", if_type) == "Tunnel" {
        return true;
    }

    let name_lower = name.to_lowercase();
    if INTERFACE_PREFIXES.iter().any(|p| name_lower.starts_with(p)) {
        return true;
    }

    if let Some(f) = friendly {
        let friendly_lower = f.to_lowercase();
        if FRIENDLY_KEYWORDS
            .iter()
            .any(|kw| friendly_lower.contains(kw))
        {
            return true;
        }
    }

    false
}
fn egress_interface_for<'a>(
    bind_addr: &str,
    target: &str,
    interfaces: &'a [netdev::Interface],
) -> Option<&'a netdev::Interface> {
    let socket = UdpSocket::bind(bind_addr).ok()?;
    socket.connect(target).ok()?; // Pure local kernel lookup; sends 0 packets
    let local_ip = socket.local_addr().ok()?.ip();

    interfaces.iter().find(|iface| match local_ip {
        IpAddr::V4(v4) => iface.ipv4.iter().any(|net| net.addr() == v4),
        IpAddr::V6(v6) => iface.ipv6.iter().any(|net| net.addr() == v6),
    })
}
fn has_os_proxy() -> bool {
    let env_set = [
        "HTTP_PROXY",
        "HTTPS_PROXY",
        "ALL_PROXY",
        "http_proxy",
        "https_proxy",
        "all_proxy",
    ]
    .iter()
    .any(|var| env::var(var).map(|v| !v.trim().is_empty()).unwrap_or(false));

    if env_set {
        return true;
    }

    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        const KEY: &str = r"HKCU\Software\Microsoft\Windows\CurrentVersion\Internet Settings";

        let reg_check = |value: &str, needle: &str| -> bool {
            Command::new("reg")
                .args(["query", KEY, "/v", value])
                .creation_flags(CREATE_NO_WINDOW)
                .output()
                .map(|o| o.status.success() && String::from_utf8_lossy(&o.stdout).contains(needle))
                .unwrap_or(false)
        };

        // Check manual proxy and PAC script (AutoConfigURL)
        if reg_check("ProxyEnable", "0x1") || reg_check("AutoConfigURL", "REG_SZ") {
            return true;
        }
    }

    #[cfg(target_os = "macos")]
    if let Ok(out) = Command::new("scutil").arg("--proxy").output() {
        let stdout = String::from_utf8_lossy(&out.stdout);
        if stdout.contains("HTTPEnable : 1")
            || stdout.contains("HTTPSEnable : 1")
            || stdout.contains("SOCKSEnable : 1")
            || stdout.contains("ProxyAutoConfigEnable : 1")
        {
            return true;
        }
    }

    #[cfg(target_os = "linux")]
    if let Ok(out) = Command::new("gsettings")
        .args(["get", "org.gnome.system.proxy", "mode"])
        .output()
    {
        let stdout = String::from_utf8_lossy(&out.stdout);
        if stdout.contains("manual") || stdout.contains("auto") {
            return true;
        }
    }

    false
}

#[tauri::command]
pub fn is_vpn_active() -> bool {
    let interfaces = netdev::get_interfaces();

    // IPv4: 1.1.1.1 (0.0.0.0/1) & 208.67.222.222 (128.0.0.0/1)
    // IPv6: 2606:4700:4700::1111 (covers ::/0, ::/1, and 2000::/3 global unicast)
    let probes = [
        ("0.0.0.0:0", "1.1.1.1:80"),
        ("0.0.0.0:0", "208.67.222.222:80"),
        ("[::]:0", "[2606:4700:4700::1111]:80"),
    ];

    for (bind_addr, target) in probes {
        if let Some(iface) = egress_interface_for(bind_addr, target, &interfaces) {
            if matches_vpn(&iface.name, iface.friendly_name.as_deref(), iface.if_type) {
                return true;
            }
        }
    }

    has_os_proxy()
}
