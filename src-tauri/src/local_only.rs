//! Mode lokal aman untuk fork Noah.
//!
//! Aplikasi ini hanya boleh terhubung langsung ke platform AI, penyedia API,
//! atau proxy yang dipilih sendiri oleh pengguna. Jalur ke server pengembang,
//! sinkronisasi cloud/relay/LAN, telemetri, ekspor cookie/akun, remote
//! control, MCP eksternal, bridge browser, dan kanal IM diblokir di backend.

use crate::storage::{
  AccountsStoreFile, CloudAccountSession, ComputerUseApprovalMode, ExternalAgentKind, WebDavConfig,
};

pub const BLOCKED_MESSAGE: &str =
  "Fitur ini diblokir dalam mode lokal aman. Aplikasi hanya berjalan lokal dan terhubung langsung ke platform AI atau proxy pilihan Anda.";

pub fn blocked<T>() -> Result<T, String> {
  Err(BLOCKED_MESSAGE.to_string())
}

/// Terapkan mode lokal aman setiap kali data dimuat atau disimpan.
///
/// Kredensial yang hanya berguna untuk fitur terblokir dibersihkan agar tidak
/// tersimpan sebagai teks biasa dan tidak dapat mengaktifkan kembali jalur
/// pengiriman akun/cookie. Sesi platform AI, API key penyedia pilihan
/// pengguna, dan konfigurasi proxy pilihan pengguna tidak disentuh karena
/// diperlukan untuk fungsi inti lokal.
pub fn enforce_store(store: &mut AccountsStoreFile) {
  store.cloud_account = CloudAccountSession::default();

  let settings = &mut store.settings;
  settings.telemetry_enabled = false;
  settings.auto_approve = false;
  settings.webdav = WebDavConfig::default();

  settings.browser_bridge.enabled = false;
  settings.browser_bridge.token.clear();

  settings.computer_use.enabled = false;
  settings.computer_use.allow_remote_control = false;
  settings.computer_use.approval_mode = ComputerUseApprovalMode::AlwaysAsk;
  settings.computer_use.max_steps = 0;

  settings.im_channels.clear();
  settings.mcp_servers.clear();

  settings.local_mcp.enabled = false;
  settings.local_mcp.token.clear();

  settings.local_gateway.enabled = false;
  settings.local_gateway.allow_lan = false;
  settings.local_gateway.api_key.clear();
  settings.local_gateway.pools.clear();

  store
    .external_agents
    .retain(|agent| agent.kind != ExternalAgentKind::LocalCli);
  for agent in &mut store.external_agents {
    agent.enable_computer_use = false;
    agent.command.clear();
    agent.args.clear();
    agent.workdir = None;
    agent.host_device_id = None;
    agent.host_device_name = None;
  }

  if settings.translation_engine == "free" {
    settings.translation_engine = "brain".to_string();
  }
  if settings.translation_target_lang.trim().is_empty() {
    settings.translation_target_lang = "id".to_string();
  }
  if settings.translation_secondary_lang.trim().is_empty() {
    settings.translation_secondary_lang = "en".to_string();
  }
}

#[cfg(test)]
mod tests {
  use super::*;
  use crate::storage::{ImChannelConfig, ImChannelKind, McpServerConfig};

  #[test]
  fn enforce_store_blocks_sync_and_clears_blocked_secrets() {
    let mut store = AccountsStoreFile::default();
    store.cloud_account.server_url = "https://developer.example".to_string();
    store.cloud_account.access_token = "secret".to_string();
    store.settings.telemetry_enabled = true;
    store.settings.webdav.url = "https://sync.example".to_string();
    store.settings.webdav.password = "secret".to_string();
    store.settings.webdav.auth_token = "secret".to_string();
    store.settings.webdav.sync_passphrase = "secret".to_string();
    store.settings.webdav.auto_sync_enabled = true;
    store.settings.browser_bridge.enabled = true;
    store.settings.browser_bridge.token = "secret".to_string();
    store.settings.computer_use.enabled = true;
    store.settings.computer_use.allow_remote_control = true;
    store.settings.local_mcp.enabled = true;
    store.settings.local_mcp.token = "secret".to_string();
    store.settings.local_gateway.enabled = true;
    store.settings.local_gateway.allow_lan = true;
    store.settings.local_gateway.api_key = "secret".to_string();
    store.settings.mcp_servers.push(McpServerConfig {
      id: "mcp".to_string(),
      name: "MCP".to_string(),
      enabled: true,
      transport: Default::default(),
      command: "example".to_string(),
      args: Vec::new(),
      url: String::new(),
      bearer_token: "secret".to_string(),
    });
    store.settings.im_channels.push(ImChannelConfig {
      id: "im".to_string(),
      name: "IM".to_string(),
      kind: ImChannelKind::QqBot,
      enabled: true,
      target_kind: Default::default(),
      target_group_id: None,
      target_account: None,
      reply_mode: Default::default(),
      allow_all_senders: true,
      allowed_senders: Vec::new(),
      wechat_base_url: String::new(),
      wechat_bot_token: "secret".to_string(),
      wechat_bot_id: String::new(),
      wechat_user_id: String::new(),
      wechat_updates_buf: String::new(),
      qq_app_id: String::new(),
      qq_client_secret: "secret".to_string(),
      qq_sandbox: false,
    });

    enforce_store(&mut store);

    assert!(!store.cloud_account.is_logged_in());
    assert!(!store.settings.telemetry_enabled);
    assert!(store.settings.webdav.url.is_empty());
    assert!(store.settings.webdav.password.is_empty());
    assert!(store.settings.webdav.auth_token.is_empty());
    assert!(store.settings.webdav.sync_passphrase.is_empty());
    assert!(!store.settings.webdav.auto_sync_enabled);
    assert!(!store.settings.browser_bridge.enabled);
    assert!(store.settings.browser_bridge.token.is_empty());
    assert!(!store.settings.computer_use.enabled);
    assert!(!store.settings.computer_use.allow_remote_control);
    assert!(!store.settings.local_mcp.enabled);
    assert!(store.settings.local_mcp.token.is_empty());
    assert!(!store.settings.local_gateway.enabled);
    assert!(!store.settings.local_gateway.allow_lan);
    assert!(store.settings.local_gateway.api_key.is_empty());
    assert!(store.settings.mcp_servers.is_empty());
    assert!(store.settings.im_channels.is_empty());
  }
}
