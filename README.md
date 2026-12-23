# Xtenzu (Pengelola Akun Multi-Agen)

> **Fork lokal aman Noah:** fork ini hanya untuk menjalankan aplikasi secara lokal dan terhubung langsung ke platform AI, penyedia API, atau proxy yang dipilih pengguna. Sinkronisasi cloud/relay/LAN/WebDAV/Gist, akun/server pengembang, telemetri, sponsor/lotere, updater upstream, ekspor cookie/akun, remote control/computer use, MCP eksternal/lokal, bridge/extension browser, kanal IM, CLI lokal, dan overlay Pro tertutup diblokir di backend. **Jangan memakai installer/APK rilis resmi upstream untuk fork ini** karena binary resmi dapat berisi modul Pro tertutup dan server pengembang yang tidak ada di source publik. Gunakan hanya build dari fork `boyptr46-cyber/Xagent`. Bahasa Indonesia adalah bahasa bawaan.

**Bahasa Indonesia** | [English](README.en.md)

[![Rilis](https://img.shields.io/github/v/release/boyptr46-cyber/Xagent?style=flat-square&label=Release)](https://github.com/boyptr46-cyber/Xagent/releases)
[![Platform](https://img.shields.io/badge/Platforms-macOS%20%7C%20Windows%20%7C%20Android%20%7C%20iOS-2ea44f?style=flat-square)](#unduh--instal)
[![Lisensi](https://img.shields.io/badge/License-Apache--2.0-blue?style=flat-square)](LICENSE)


[Mulai Cepat](#mulai-cepat-3-menit) · [Fitur Inti](#fitur-inti) · [Pratinjau Antarmuka](#pratinjau-antarmuka) · [Unduh & Instal](#unduh--instal) · [Pengembangan Lokal](#pengembangan-lokal)

<!-- SPONSORS:START -->
<!-- SPONSORS:END -->


---

**Xtenzu** adalah ruang kerja multi-akun AI lintas platform yang dibangun dengan Tauri 2 (macOS / Windows / Android / iOS). Masukkan akun AI dari banyak platform ke dalam satu aplikasi, masing-masing masuk secara terpisah tanpa tercampur, dan bisa diajak berkolaborasi dalam grup, dipisah IP-nya, serta disinkronkan ke ponsel.

## Mulai Cepat 3 Menit

1. **Instal dan buka**: Unduh paket instalasi yang sesuai dari [Releases](https://github.com/boyptr46-cyber/Xagent/releases). Jika macOS menampilkan peringatan “rusak”, seret aplikasi ke folder Applications lalu jalankan `xattr -rd com.apple.quarantine /Applications/Xtenzu.app`; pada Windows, klik “Info selengkapnya → Tetap jalankan” pada jendela yang muncul.
2. **Tambah akun pertama**: Pilih platform di sebelah kiri → klik **「+ Tambah」** di kanan atas untuk masuk. Jika masuk Google terblokir, masuk dulu di Chrome lalu ekspor Cookie dan tempel untuk mengimpornya.
3. **Aktifkan fitur lanjutan sesuai kebutuhan**: Banyak akun dan khawatir IP tercampur → gunakan **pool proxy** bawaan; ingin memakai di ponsel → pasang build fork yang sama dan masuk lagi di ponsel (sinkronisasi diblokir); ingin beberapa AI bekerja bersama → **buat grup**.

> Langkah bergambar lengkap (termasuk impor Cookie, pool proxy, skrip Clash Verge, sinkronisasi mandiri, kontrol komputer, dan MCP) ada di **[README fork ini](https://github.com/boyptr46-cyber/Xagent)**.

## Platform yang Didukung

| Platform | Keterangan |
| --- | --- |
| **Muse · Meta** | Isolasi terpisah, koneksi langsung protokol asli, pengembalian media kaya, sinkronisasi kuota dan email |
| **Hark** | Isolasi terpisah, koneksi langsung protokol asli, masuk OAuth browser, sinkronisasi kuota harian/bulanan |
| **Cue · Manus** | Protokol streaming asli, multi-peran (Agent resmi tersinkron + peran kustom tanpa obrolan tercampur), sinkronisasi poin |
| **Xiaodou · Doubao** | Koneksi langsung protokol murni (kode verifikasi nomor ponsel / pindai kode / Cookie) |
| **ChatGPT · Dot** | Masuk OAuth resmi, saluran asli, sinkronisasi batas 5 jam / mingguan dan Credits |
| **Gemini · Google** | Mendukung akses lewat impor Cookie |
| **Situs kustom / API / CLI** | Preset bawaan ChatGPT, Claude, Gemini, DeepSeek, Kimi, Grok, juga mendukung situs AI mana pun dan API yang kompatibel dengan OpenAI |

## Fitur Inti

- **Isolasi multi-akun & kuota real-time**: Kontainer isolasi asli sistem, status masuk tetap terjaga setelah pembaruan (`v0.8+` penyimpanan lokal SQLite); tampilan ringkas sisa kuota dan waktu pengaturan ulang (desktop: arahkan kursor 2 detik untuk memperluas detail), mendukung alih sekali klik antara obrolan ringan ↔ jendela web.
- **Obrolan grup multi-AI & penguraian media**: Mendukung 4 mode **diskusi paralel / alur tinjauan / relai A2A / komandan memberi tugas** dan `@saluran` untuk alih akun otomatis; mendukung unggah video besar dengan seret-letakkan (potongan 500MB), ekstraksi teks dan pratinjau sebaris PDF / Word / Excel, unduh video lintas perangkat sekali klik (seluler langsung menyimpan ke album sistem).
- **Ruang kerja kreasi / kanvas tak terbatas (Pro)**: Mendukung pembuatan video dari banyak gambar referensi, durasi video kustom (hingga 30 dtk+), dan AI juga dapat langsung membuat serta menggerakkan alur kerja kanvas dalam obrolan tunggal/grup.
- **Kirim massal sekali klik (desktop + seluler)**: Tab khusus 「Kirim Massal Sekali Klik」 di halaman pengaturan (seluler: langsung dari halaman 「Saya」), otomatis menyembunyikan saluran yang belum masuk, mendukung prompt preset/kustom yang dikirim bersamaan ke semua akun yang sudah masuk di saluran terpilih.
- **Pool proxy empat platform (sing-box bawaan)**: macOS / Windows / iOS / Android semuanya mendukung penguraian langganan, pengujian konektivitas langsung menurut platform tujuan seperti Muse / Hark / Cue dan RTT nyata koneksi panas, melewati TUN sistem, pergantian IP dinamis Resin dan relai tingkat kedua; desktop kompatibel dengan multi-port Clash Verge.
- **Sinkronisasi (DIBLOKIR di fork lokal aman)**: Mendukung transfer langsung pindai kode di jaringan lokal (kedaluwarsa 3 menit), relai terenkripsi Cloudflare opsional, sinkronisasi real-time WebSocket mandiri Docker / CF Workers, WebDAV dan cadangan terenkripsi `.maam`, sinkronisasi lengkap Cookie sub-domain Meta (penggabungan hanya menambah, tidak menghapus).
- **Layanan MCP lokal & kontrol komputer (DIBLOKIR di fork lokal aman)**: Desktop memiliki layanan MCP autentikasi Bearer `127.0.0.1` bawaan (tidak mengekspos Cookie), Agent eksternal dapat menanyakan/memanggil tiap akun yang sudah masuk dan alur kerja kanvas; mendukung 10 alat desktop, persetujuan risiko tinggi, berhenti darurat `Cmd/Ctrl+Shift+Esc`, dan kontrol komputer jarak jauh dari ponsel.
- **Ekstensi · saluran pesan (DIBLOKIR di fork lokal aman) · pengalaman lintas perangkat**: Ekstensi pendamping bilah samping Chrome / Edge (pembaruan panas otomatis), bot WeChat iLink / QQ, buku catatan global Markdown; tema gelap dan tampilan Liquid Glass di empat platform, terjemahan gratis, penyelarasan halaman 16KB Android dan popup sistem Bahasa Mandarin di iOS.

## Pratinjau Antarmuka

<p align="center">
  <img src="docs/screenshots/desktop-v05-overview.png" alt="Antarmuka utama desktop" width="90%" />
</p>

<p align="center">
  <img src="docs/screenshots/desktop-group-chat.png" alt="Obrolan grup multi-AI" width="49%" />
  <img src="docs/screenshots/desktop-v05-proxy-pool.png" alt="Pool proxy router bawaan" width="49%" />
</p>

<p align="center">
  <img src="docs/screenshots/android-muse-accounts.png" alt="Akun dan kuota seluler" width="210" />
  <img src="docs/screenshots/android-muse-chat.png" alt="Percakapan terpisah seluler" width="210" />
  <img src="docs/screenshots/desktop-v05-cue-roles.png" alt="Multi-peran Cue" width="380" />
</p>

## Unduh & Instal

Buka [GitHub Releases](https://github.com/boyptr46-cyber/Xagent/releases) untuk mengunduh (instalasi timpa mempertahankan semua akun):

| Platform | File | Keterangan |
| --- | --- | --- |
| macOS | `account-manager-macos-universal.dmg` | Apple Silicon & Intel (macOS 14+); seret dulu ke `/Applications`, jika terblokir jalankan `xattr -rd com.apple.quarantine /Applications/Xtenzu.app` |
| Windows | `account-manager-windows-x64-setup.exe` | x64 (Win 10 / 11); jika SmartScreen muncul klik 「Info selengkapnya → Tetap jalankan」, Win10 versi ringkas perlu memasang WebView2 |
| Android | `account-manager-android-universal-release.apk` | Android 7.0+ (penyelarasan halaman 16KB, kompatibel Android 15/16); izinkan instalasi dari sumber tidak dikenal, mendukung verifikasi pembaruan dalam aplikasi |
| iOS | `account-manager-ios-unsigned.ipa` | Paket belum ditandatangani iOS 17.0+ (popup sistem Bahasa Mandarin Sederhana), perlu tanda tangan sendiri dengan Sideloadly / SideStore / AltStore |
| Ekstensi browser | `account-manager-browser-extension.zip` | Chrome / Edge aktifkan mode pengembang, ekstrak, lalu seret masuk |

> Server sinkronisasi tidak digunakan di fork lokal aman ini.

## Pengembangan Lokal

Lingkungan: Node.js 22+, Rust 1.85+, Go 1.25+ (sing-box seluler), Android SDK/NDK 26+ (Android), macOS + Xcode (iOS).

```bash
npm ci
npm run tauri -- dev
npm run tauri -- build
bash scripts/build-ios-ipa.sh
```

## Referensi & Lisensi

- Proyek referensi: [qybaihe/botark](https://github.com/qybaihe/botark) (gagasan protokol asli), [Resinat/Resin](https://github.com/Resinat/Resin) (perutean proxy lengket).
- Sumber terbuka berdasarkan [Apache-2.0](LICENSE), terima kasih kepada komunitas [LINUX DO](https://linux.do/). Repositori ini adalah versi komunitas sumber terbuka yang dapat dibangun secara mandiri; Releases resmi mungkin menyertakan modul ekstensi Pro sumber tertutup tambahan.
