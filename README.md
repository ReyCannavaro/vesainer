# Vesainer

Asisten desainer AI pribadi untuk membuat **feed media sosial (foto & carousel) + caption** yang konsisten dengan **Brand Identity**, dilengkapi **Local Visual Annotation Studio** untuk revisi berbasis kotak/lingkaran langsung di atas gambar.

## Arsitektur Singkat
- **Hybrid Rendering**: Foto asli brand (atau elemen foto pendukung) dipadukan dengan layout HTML/CSS yang dirender menjadi PNG resolusi tinggi (`1080×1350`) lewat Chrome/Edge lokal (`scripts/render.mjs`).
- **Brand Memory (`brands/<slug>/`)**: Menyimpan `BRAND.md`, `brand.json`, katalog aset (`assets/index.json`), dan histori versi tiap post (`v1`, `v2`, ...).
- **Local Visual Studio (`studio/`)**: Web app lokal ultra-ringan (zero framework bloat) yang otomatis terbuka di browser default untuk menandai area gambar (kotak/lingkaran), menulis catatan revisi, edit caption, dan mengirim hasilnya kembali ke agent.

## Cara Pakai Sehari-hari
1. **Setup Brand Baru**: Prompt ke agent *"Buat brand baru <nama brand>"* dan taruh aset (logo, foto produk, font) ke `brands/<slug>/assets/`.
2. **Buat Feed + Caption**: Jelaskan konsep ide postinganmu ke agent. Agent akan membuat `brief.md`, merancang `v1/`, dan merender PNG + `caption.md`.
3. **Review & Revisi Visual**: Minta agent review/revisi. Agent otomatis menjalankan Studio Web Lokal di browser default-mu:
   - Tandai area bermasalah dengan **Kotak** atau **Lingkaran** + tulis catatan (misal *"kurang terang"*, *"font kekecilan"*).
   - Klik **Kirim Revisi ke Agent** — agent otomatis menerima `feedback.json` beserta gambar beranotasi dan langsung membuat versi `v2/`.

## Skills Terpasang (`.agents/skills/`)
- **Core Designer Workflow**: `brand-setup`, `create-feed`, `revise-feed`
- **Anti-Slop & Polish Suite**: `antislop`, `antislop-ui`, `antislop-copywriting`, `antislop-human`, `antislop-layoutmobile`, `antislop-pixel`, `antislop-code`, `unslop`

## Perintah Manual (Opsional)
```powershell
# Render semua slide-*.html di folder versi menjadi PNG
node scripts/render.mjs --dir "brands/<slug>/posts/<post>/v1"

# Jalankan Studio Web UI secara manual
node studio/server.mjs --brand "<slug>" --post "<post>" --open
```
