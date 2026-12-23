// Cadangan profil lokal (fork Noah).
// Backup = snapshot SQLite accounts.db (profil, akun, chat, pengaturan,
// token chat langsung). File hanya ditulis ke lokasi pilihan pengguna /
// folder data aplikasi; tidak pernah dikirim ke server mana pun.
// Catatan batas: cookie sesi webview platform web tersimpan di folder
// webview terpisah dan tidak ikut file backup ini.

use rusqlite::{Connection, OpenFlags};
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager};

const PENDING_RESTORE_FILE: &str = "accounts.db.restore-pending";
const EXPECTED_USER_VERSION: i64 = 1;

fn timestamp_label() -> String {
  let secs = std::time::SystemTime::now()
    .duration_since(std::time::UNIX_EPOCH)
    .map(|d| d.as_secs())
    .unwrap_or(0);
  // Label waktu sederhana berbasis epoch agar tanpa dependensi tanggal.
  format!("{secs}")
}

fn app_data_dir(app: &AppHandle) -> Result<PathBuf, String> {
  app
    .path()
    .app_data_dir()
    .map_err(|e| format!("Folder data aplikasi tidak ditemukan: {e}"))
}

fn snapshot_database(source_db: &Path, dest: &Path) -> Result<u64, String> {
  if !source_db.is_file() {
    return Err("Data profil belum ada di perangkat ini.".to_string());
  }
  if let Some(parent) = dest.parent() {
    std::fs::create_dir_all(parent)
      .map_err(|e| format!("Folder tujuan tidak bisa dibuat: {e}"))?;
  }
  if dest.exists() {
    std::fs::remove_file(dest)
      .map_err(|e| format!("File cadangan lama tidak bisa ditimpa: {e}"))?;
  }
  let connection = Connection::open_with_flags(source_db, OpenFlags::SQLITE_OPEN_READ_ONLY)
    .map_err(|e| format!("Data profil tidak bisa dibaca: {e}"))?;
  connection
    .busy_timeout(std::time::Duration::from_secs(5))
    .map_err(|e| e.to_string())?;
  let dest_str = dest.to_string_lossy().to_string();
  connection
    .execute("VACUUM INTO ?1", rusqlite::params![dest_str])
    .map_err(|e| format!("Cadangan profil gagal dibuat: {e}"))?;
  drop(connection);
  validate_backup_file(dest)?;
  std::fs::metadata(dest)
    .map(|m| m.len())
    .map_err(|e| e.to_string())
}

fn validate_backup_file(path: &Path) -> Result<(), String> {
  let connection = Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_ONLY)
    .map_err(|_| "File itu bukan cadangan profil yang valid.".to_string())?;
  let check: String = connection
    .query_row("PRAGMA quick_check", [], |row| row.get(0))
    .map_err(|_| "File itu bukan cadangan profil yang valid.".to_string())?;
  if check != "ok" {
    return Err("File cadangan rusak (pemeriksaan integritas gagal).".to_string());
  }
  let version: i64 = connection
    .query_row("PRAGMA user_version", [], |row| row.get(0))
    .map_err(|_| "File itu bukan cadangan profil yang valid.".to_string())?;
  if version != EXPECTED_USER_VERSION {
    return Err(format!(
      "Versi data cadangan ({version}) tidak cocok dengan aplikasi ini."
    ));
  }
  let has_accounts: bool = connection
    .query_row(
      "SELECT EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND name='accounts')",
      [],
      |row| row.get(0),
    )
    .unwrap_or(false);
  if !has_accounts {
    return Err("File itu bukan cadangan profil aplikasi ini.".to_string());
  }
  Ok(())
}

/// Dipanggil sebelum SessionManager membuka database: bila ada file
/// pemulihan tertunda yang valid, tukar dengan database aktif dan simpan
/// database lama sebagai salinan pengaman.
pub fn apply_pending_restore(app_data_dir: &Path) {
  let pending = app_data_dir.join(PENDING_RESTORE_FILE);
  if !pending.is_file() {
    return;
  }
  if validate_backup_file(&pending).is_err() {
    let _ = std::fs::rename(
      &pending,
      app_data_dir.join(format!("accounts.db.restore-invalid-{}", timestamp_label())),
    );
    return;
  }
  let current = app_data_dir.join("accounts.db");
  if current.is_file() {
    let safety = app_data_dir.join(format!(
      "accounts.db.before-restore-{}",
      timestamp_label()
    ));
    if std::fs::rename(&current, &safety).is_err() {
      return;
    }
    // WAL lama tidak boleh menimpa database hasil pulihan.
    let _ = std::fs::remove_file(app_data_dir.join("accounts.db-wal"));
    let _ = std::fs::remove_file(app_data_dir.join("accounts.db-shm"));
  }
  let _ = std::fs::rename(&pending, &current);
}

/// Cadangan otomatis sebelum update dipasang. Kegagalan di sini tidak
/// boleh menggagalkan update, jadi pemanggil cukup mencatat hasilnya.
pub fn auto_backup_before_update(app: &AppHandle) -> Result<PathBuf, String> {
  let dir = app_data_dir(app)?;
  let backup_dir = dir.join("profile-backups");
  let dest = backup_dir.join(format!(
    "profil-sebelum-update-{}.db",
    timestamp_label()
  ));
  snapshot_database(&dir.join("accounts.db"), &dest)?;
  // Simpan 3 cadangan otomatis terakhir.
  if let Ok(entries) = std::fs::read_dir(&backup_dir) {
    let mut files: Vec<PathBuf> = entries
      .flatten()
      .map(|e| e.path())
      .filter(|p| {
        p.file_name()
          .map(|n| n.to_string_lossy().starts_with("profil-sebelum-update-"))
          .unwrap_or(false)
      })
      .collect();
    files.sort();
    while files.len() > 3 {
      let old = files.remove(0);
      let _ = std::fs::remove_file(old);
    }
  }
  Ok(dest)
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProfileBackupResult {
  pub path: String,
  pub size: u64,
  pub message: String,
}

pub async fn export_profile_backup(
  app: &AppHandle,
  webview: &tauri::Webview,
) -> Result<Option<ProfileBackupResult>, String> {
  let dir = app_data_dir(app)?;
  let filename = format!("xagent-cadangan-profil-{}.db", timestamp_label());
  #[cfg(desktop)]
  let dest = {
    use tauri_plugin_dialog::DialogExt;
    let (sender, receiver) = tokio::sync::oneshot::channel();
    let mut dialog = app
      .dialog()
      .file()
      .set_parent(&webview.window())
      .set_file_name(&filename)
      .add_filter("Cadangan profil Xagent", &["db"]);
    if let Ok(downloads) = app.path().download_dir() {
      dialog = dialog.set_directory(downloads);
    }
    dialog.save_file(move |path| {
      let _ = sender.send(path);
    });
    let picked = receiver
      .await
      .map_err(|_| "Pemilih file tidak bisa dibuka.".to_string())?;
    match picked {
      Some(path) => path
        .into_path()
        .map_err(|e| format!("Lokasi file tidak valid: {e}"))?,
      None => return Ok(None),
    }
  };
  #[cfg(not(desktop))]
  let dest = {
    let _ = webview;
    let downloads = app
      .path()
      .download_dir()
      .map_err(|_| "Folder Download tidak ditemukan di perangkat ini.".to_string())?;
    downloads.join(&filename)
  };
  let source = dir.join("accounts.db");
  let dest_clone = dest.clone();
  let size = tokio::task::spawn_blocking(move || snapshot_database(&source, &dest_clone))
    .await
    .map_err(|e| format!("Cadangan profil gagal: {e}"))??;
  Ok(Some(ProfileBackupResult {
    path: dest.to_string_lossy().to_string(),
    size,
    message: "Cadangan profil tersimpan. File ini berisi sesi akun, simpan aman dan jangan dibagikan."
      .to_string(),
  }))
}

pub async fn restore_profile_backup(
  app: &AppHandle,
  webview: &tauri::Webview,
) -> Result<Option<ProfileBackupResult>, String> {
  let dir = app_data_dir(app)?;
  #[cfg(desktop)]
  let source = {
    use tauri_plugin_dialog::DialogExt;
    let (sender, receiver) = tokio::sync::oneshot::channel();
    app
      .dialog()
      .file()
      .set_parent(&webview.window())
      .add_filter("Cadangan profil Xagent", &["db"])
      .pick_file(move |path| {
        let _ = sender.send(path);
      });
    let picked = receiver
      .await
      .map_err(|_| "Pemilih file tidak bisa dibuka.".to_string())?;
    match picked {
      Some(path) => path
        .into_path()
        .map_err(|e| format!("Lokasi file tidak valid: {e}"))?,
      None => return Ok(None),
    }
  };
  #[cfg(not(desktop))]
  let source = {
    let _ = webview;
    let downloads = app
      .path()
      .download_dir()
      .map_err(|_| "Folder Download tidak ditemukan di perangkat ini.".to_string())?;
    let mut candidates: Vec<PathBuf> = std::fs::read_dir(&downloads)
      .map_err(|_| "Folder Download tidak bisa dibaca.".to_string())?
      .flatten()
      .map(|e| e.path())
      .filter(|p| {
        p.file_name()
          .map(|n| {
            let name = n.to_string_lossy();
            name.starts_with("xagent-cadangan-profil-") && name.ends_with(".db")
          })
          .unwrap_or(false)
      })
      .collect();
    candidates.sort();
    match candidates.pop() {
      Some(path) => path,
      None => {
        return Err(
          "Tidak ada file xagent-cadangan-profil-*.db di folder Download. Cadangkan dulu atau salin file cadangan ke Download."
            .to_string(),
        )
      }
    }
  };
  let pending = dir.join(PENDING_RESTORE_FILE);
  let source_clone = source.clone();
  let size = tokio::task::spawn_blocking(move || -> Result<u64, String> {
    validate_backup_file(&source_clone)?;
    std::fs::copy(&source_clone, &pending)
      .map_err(|e| format!("File cadangan tidak bisa disiapkan: {e}"))
  })
  .await
  .map_err(|e| format!("Pemulihan profil gagal: {e}"))??;
  Ok(Some(ProfileBackupResult {
    path: source.to_string_lossy().to_string(),
    size,
    message:
      "Cadangan siap dipulihkan. Tutup lalu buka lagi aplikasi; profil lama saat ini disimpan sebagai salinan pengaman."
        .to_string(),
  }))
}
