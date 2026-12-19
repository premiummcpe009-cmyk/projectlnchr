=== CARA NAMBAH FITUR BARU DI MT MANAGER (TANPA COMPILE ULANG!) ===

1. Minta AI membuatkan plugin JavaScript untuk LiquidOS Launcher.
   Contoh prompt ke AI:
   "Buatkan file plugin JS untuk LiquidOS Launcher yang menampilkan pill info
   baterai & RAM di bawah widget jam menggunakan window.LiquidOS API."

2. Buka APK di MT Manager -> pilih "View" (Lihat) -> masuk ke:
   assets/www/plugins/

3. Paste file JS baru (misalnya: battery-pill.js) ke folder tersebut.

4. Edit file assets/www/plugins/index.json lalu tambahkan nama file baru:
   {
     "enabled": [
       "greeting-badge.js",
       "battery-pill.js"
     ]
   }

5. Simpan, keluar, centang "Auto-sign" (atau Sign manual dengan APK Signer MT Manager),
   lalu install ulang APK!

API yang tersedia di window.LiquidOS:
- LiquidOS.config           -> objek dari config.json
- LiquidOS.apps             -> daftar aplikasi terinstal
- LiquidOS.bridge           -> akses langsung ke window.AndroidBridge (Kotlin)
- LiquidOS.pluginLayer      -> elemen DOM <div id="plugin-layer">
- LiquidOS.clockSlot        -> elemen DOM di bawah widget jam
- LiquidOS.openDrawer()     -> buka app drawer
- LiquidOS.closeDrawer()    -> tutup app drawer
- LiquidOS.syncGlass()      -> update ulang shader Liquid Glass native
- LiquidOS.getStatus()      -> { battery, charging, sdk, statusBarHeight, navBarHeight }
