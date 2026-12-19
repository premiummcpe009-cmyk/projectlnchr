# LiquidOS Launcher (ColorOS 16 × Liquid Glass)

Launcher Android hybrid yang dirancang khusus agar **sangat mudah diedit langsung lewat MT Manager** (cukup paste file HTML/CSS/JS/JSON dari AI ke dalam APK) lalu langsung di-sign dengan **MT Manager APK Signer**, tanpa perlu compile ulang atau edit smali!

Di sisi native (Kotlin), launcher ini memakai **shader AGSL Liquid Glass asli** dari file yang kamu berikan (Android 13+, dengan fallback blur + rim otomatis untuk Android di bawahnya), plus **wallpaper bawaan** dan **96 ikon dari `一加.zth`**.

---

## Fitur & Tampilan Bawaan

- **Grid homescreen 4×6** (4 kolom × 6 baris)
- **Halaman 1**: Widget jam besar ukuran **4×2** di atas + **8 ikon** di bawah (4 paling bawah + 4 tepat di atasnya)
- **Search pill button** bergaya ColorOS 16 tepat di atas dock
- **Dock 4 ikon** dengan efek **Liquid Glass transparan**
- **Shape ikon 60%** (`border-radius: 30%`, bisa diubah kapan saja di `config.json` atau lewat menu pengaturan launcher)
- **App Drawer**: swipe ke atas di homescreen atau tap tombol search
- **Slider Efek Liquid Glass (AGSL)**: tekan tahan area kosong homescreen → pilih **Slider Efek Liquid Glass (AGSL)**
- **Aset 100% dari kamu**:
  - `app/src/main/assets/wallpaper.jpg` ← dari `1000110819.png`
  - `app/src/main/assets/icons/*.png` ← 96 ikon dari `一加.zth` + `icon_map.json` otomatis
  - `app/src/main/java/com/helium/liquidlauncher/glass/` ← port dari `liquid glass.zip`

---

## 1. Cara Build APK dengan GitHub Actions

1. Ekstrak zip ini.
2. Buat repository baru di GitHub (public atau private).
3. Upload semua isi folder `LiquidOSLauncher/` ke root repository (**pastikan folder `.github/workflows/build.yml` ikut ter-upload**).
4. Buka tab **Actions** di repository GitHub kamu.
5. Workflow **Build LiquidOS Launcher APK** akan otomatis berjalan (bisa juga klik **Run workflow** manual).
6. Setelah centang hijau (±2–3 menit), download artifact:
   - `LiquidOS-Launcher-Debug-APK` (langsung bisa di-install & diedit)
   - `LiquidOS-Launcher-Release-Unsigned-APK` (unsigned, siap edit & sign di MT Manager)

---

## 2. Cara Edit & Tambah Fitur di MT Manager (Tanpa Compile!)

Semua UI, tata letak, warna, animasi, mapping ikon, dan plugin berada di folder **`assets/`** dalam kondisi **tidak dikompresi (`noCompress`)**, sehingga MT Manager bisa membukanya dengan cepat:

```text
APK/
└── assets/
    ├── wallpaper.jpg              <- ganti wallpaper bawaan tinggal replace file ini
    ├── icons/
    │   ├── *.png                  <- tambah / ganti ikon PNG di sini
    │   └── icon_map.json          <- atur pasangan nama paket / keyword -> file PNG
    └── www/
        ├── config.json            <- ubah grid, shape %, clock, dock, blur, teks
        ├── index.html             <- struktur halaman launcher
        ├── style.css              <- tema Liquid Glass, warna, ukuran, animasi
        ├── app.js                 <- mesin launcher & gestur
        └── plugins/
            ├── index.json         <- daftar plugin JS yang aktif
            ├── README.txt         <- panduan bikin plugin dari AI
            └── greeting-badge.js  <- contoh plugin baterai di bawah jam
```

### Langkah Edit & Sign di MT Manager:
1. Buka APK di **MT Manager** → tekan **View (Lihat)**.
2. Masuk ke `assets/www/` (atau `assets/icons/`).
3. Paste / replace file hasil editan AI (misalnya `style.css`, `index.html`, `config.json`, atau file plugin baru di `plugins/`).
4. Jika mengubah file di luar plugin (atau memakai unsigned APK), kembali ke daftar file, tekan tahan APK → **Function → Sign APK** (atau aktifkan **Auto-sign** saat menyimpan perubahan).
5. Install ulang APK dan jadikan **Default Home App**!

> **Bonus Sinkronisasi Shader:** Setiap elemen HTML yang punya class `glass-native` dan atribut `data-glass-id` + `data-glass-style` (`PANEL`, `SEARCH`, `CHIP`, `CIRCLE`, `SQUIRCLE`) otomatis disinkronkan posisinya ke **layer shader AGSL Liquid Glass asli** di Kotlin!

---

## 3. API untuk Plugin AI (`window.LiquidOS`)

Di file plugin JS mana pun dalam `assets/www/plugins/`, kamu bisa langsung memakai:
- `window.LiquidOS.config` — konfigurasi dari `config.json`
- `window.LiquidOS.apps` — daftar aplikasi terinstal
- `window.LiquidOS.bridge` — akses native `window.AndroidBridge` (launchApp, getAppIcon, getStatusInfo, openSystemSettings, vibrate, savePref, getPref, dll.)
- `window.LiquidOS.pluginLayer` — container overlay untuk widget custom
- `window.LiquidOS.clockSlot` — area tepat di bawah jam halaman 1
- `window.LiquidOS.syncGlass()` — refresh posisi shader Liquid Glass native
