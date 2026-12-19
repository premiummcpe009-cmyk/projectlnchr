/**
 * LiquidOS Launcher Engine (ColorOS 16 × Transparent Liquid Glass)
 * -----------------------------------------------------------------
 * Dirancang agar mudah diedit langsung di MT Manager:
 * - Ubah layout / grid / shape / teks -> edit config.json
 * - Ganti tampilan / animasi            -> edit style.css / index.html
 * - Tambah fitur baru dari AI          -> paste file .js ke plugins/ & daftar di plugins/index.json
 * - Ganti ikon                         -> taruh PNG di assets/icons/ & edit icon_map.json
 */

(function () {
  const bridge = window.AndroidBridge || null;
  const isAndroid = !!bridge;

  if (!isAndroid) {
    document.body.classList.add("web-preview");
  }

  // Fallback mock apps for desktop/mobile browser preview
  const MOCK_APPS = [
    { label: "Telepon", packageName: "com.android.dialer" },
    { label: "Pesan", packageName: "com.android.mms" },
    { label: "Browser", packageName: "com.android.chrome" },
    { label: "Kamera", packageName: "com.android.camera" },
    { label: "WhatsApp", packageName: "com.whatsapp" },
    { label: "Instagram", packageName: "com.instagram.android" },
    { label: "Telegram", packageName: "org.telegram.messenger" },
    { label: "Spotify", packageName: "com.spotify.music" },
    { label: "Galeri", packageName: "com.coloros.gallery3d" },
    { label: "File Manager", packageName: "com.coloros.filemanager" },
    { label: "Jam", packageName: "com.android.deskclock" },
    { label: "Setelan", packageName: "com.android.settings" },
    { label: "Kalkulator", packageName: "com.android.calculator2" },
    { label: "Catatan", packageName: "com.coloros.note" },
    { label: "Cuaca", packageName: "com.coloros.weather2" },
    { label: "Kontak", packageName: "com.android.contacts" },
    { label: "Gmail", packageName: "com.google.android.gm" },
    { label: "Facebook", packageName: "com.facebook.katana" },
    { label: "Discord", packageName: "com.discord" },
    { label: "Twitter", packageName: "com.twitter.android" },
    { label: "DANA", packageName: "id.dana" },
    { label: "GoPay", packageName: "com.gojek.gopay" },
    { label: "ZArchiver", packageName: "ru.zdevs.zarchiver" },
    { label: "Shizuku", packageName: "moe.shizuku.privileged.api" },
    { label: "Terabox", packageName: "com.dubox.drive" },
    { label: "WPS Office", packageName: "cn.wps.moffice_eng" },
    { label: "TikTok", packageName: "com.ss.android.ugc.trill" },
    { label: "Perekam", packageName: "com.android.soundrecorder" }
  ];

  const DEFAULT_CONFIG = {
    gridCols: 4,
    gridRows: 6,
    clock: { enabled: true, spanCols: 4, spanRows: 2, format24h: true, showSeconds: false, showDate: true, showGlassCard: true },
    icon: { shapePercent: 60, sizePx: 58, dockSizePx: 58, showLabels: true, showDockLabels: false, useIconPack: true },
    dock: { count: 4, showSearchAbove: true, searchPlaceholder: "Cari aplikasi..." },
    homePage1: { iconCount: 8, rowsFromBottom: 2, preferredApps: ["whatsapp", "instagram", "telegram", "spotify", "gallery", "file", "clock", "settings"] },
    preferredDockApps: ["phone", "message", "browser", "camera"],
    glass: { nativeAgslSync: true, cssBlurPx: 18, cssSaturate: 1.45, dockRadiusPx: 32, searchRadiusPx: 26, clockRadiusPx: 28 }
  };

  let config = DEFAULT_CONFIG;
  let iconMap = { byPackage: {}, byKeyword: {} };
  let allApps = [];
  let currentPage = 0;
  let totalPages = 1;
  let clockSlotEl = null;
  let selectedApp = null;
  let nativeSyncTimer = null;

  // Helpers for reading prefs (localStorage on browser, SharedPreferences on Android)
  function getPref(key, def) {
    if (isAndroid) {
      try { return bridge.getPref(key, String(def)); } catch (_) { return String(def); }
    }
    const v = localStorage.getItem("liquidos_" + key);
    return v !== null ? v : String(def);
  }

  function savePref(key, val) {
    if (isAndroid) {
      try { bridge.savePref(key, String(val)); } catch (_) {}
    } else {
      localStorage.setItem("liquidos_" + key, String(val));
    }
  }

  async function readAssetJson(path, fallback) {
    try {
      if (isAndroid && bridge.getAssetText) {
        const raw = bridge.getAssetText(path);
        if (raw && raw.trim()) return JSON.parse(raw);
      }
      const res = await fetch(path.replace(/^www\//, "./"));
      if (res.ok) return await res.json();
    } catch (_) {}
    return fallback;
  }

  function getStatusInfo() {
    if (isAndroid) {
      try { return JSON.parse(bridge.getStatusInfo()); } catch (_) {}
    }
    return { battery: 88, charging: false, sdk: 34, statusBarHeight: 34, navBarHeight: 18 };
  }

  // Convert shapePercent (0..100) to CSS border-radius (0..50%)
  function shapePercentToRadius(pct) {
    const clamped = Math.max(0, Math.min(100, Number(pct) || 60));
    return (clamped * 0.5) + "%";
  }

  function applyVisualVars() {
    const root = document.documentElement.style;
    const status = getStatusInfo();
    root.setProperty("--status-bar-h", (status.statusBarHeight || 34) + "px");
    root.setProperty("--nav-bar-h", (status.navBarHeight || 18) + "px");
    root.setProperty("--grid-cols", config.gridCols || 4);
    root.setProperty("--grid-rows", config.gridRows || 6);
    root.setProperty("--icon-size", (config.icon?.sizePx || 58) + "px");
    root.setProperty("--dock-icon-size", (config.icon?.dockSizePx || 58) + "px");

    const savedShape = Number(getPref("icon_shape", config.icon?.shapePercent ?? 60));
    root.setProperty("--icon-radius", shapePercentToRadius(savedShape));

    const showLabels = getPref("show_labels", config.icon?.showLabels !== false ? "true" : "false") === "true";
    document.body.classList.toggle("hide-labels", !showLabels);
    document.body.classList.toggle("show-dock-labels", !!config.icon?.showDockLabels);

    root.setProperty("--glass-blur", (config.glass?.cssBlurPx || 18) + "px");
    root.setProperty("--glass-sat", String(config.glass?.cssSaturate || 1.45));
    root.setProperty("--dock-radius", (config.glass?.dockRadiusPx || 32) + "px");
    root.setProperty("--search-radius", (config.glass?.searchRadiusPx || 26) + "px");
    root.setProperty("--clock-radius", (config.glass?.clockRadiusPx || 28) + "px");

    const useNativeGlass = isAndroid && !!config.glass?.nativeAgslSync && (status.sdk || 0) >= 26;
    document.body.classList.toggle("native-agsl-active", useNativeGlass);

    // Search row visibility
    const searchRow = document.getElementById("search-row");
    if (searchRow) {
      searchRow.classList.toggle("hidden", config.dock?.showSearchAbove === false);
    }

    // Update settings modal badges
    const valLabels = document.getElementById("val-labels");
    if (valLabels) valLabels.textContent = showLabels ? "Aktif" : "Mati";
    const valShape = document.getElementById("val-shape");
    if (valShape) valShape.textContent = savedShape + "%";
    const clockGlass = getPref("clock_glass", config.clock?.showGlassCard !== false ? "true" : "false") === "true";
    const valClockGlass = document.getElementById("val-clock-glass");
    if (valClockGlass) valClockGlass.textContent = clockGlass ? "Aktif" : "Transparan";
    const useSysWall = getPref("use_system_wallpaper", "false") === "true";
    const valWall = document.getElementById("val-wallpaper");
    if (valWall) valWall.textContent = useSysWall ? "Wallpaper HP" : "Aset Bawaan";
  }

  // Resolve icon pack PNG path from assets/icons/
  function resolvePackIcon(app) {
    if (!config.icon?.useIconPack) return null;
    const pkg = (app.packageName || "").toLowerCase();
    const label = (app.label || "").toLowerCase();

    if (iconMap.byPackage && iconMap.byPackage[app.packageName]) {
      return "../icons/" + iconMap.byPackage[app.packageName];
    }
    if (iconMap.byPackage) {
      for (const [k, v] of Object.entries(iconMap.byPackage)) {
        if (k.toLowerCase() === pkg) return "../icons/" + v;
      }
    }
    if (iconMap.byKeyword) {
      for (const [kw, file] of Object.entries(iconMap.byKeyword)) {
        if (label.includes(kw.toLowerCase()) || pkg.includes(kw.toLowerCase())) {
          return "../icons/" + file;
        }
      }
    }
    return null;
  }

  function createIconElement(app, index, animateBloom) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "app-item" + (animateBloom ? " bloom-in" : "");
    btn.dataset.pkg = app.packageName;
    if (animateBloom) {
      btn.style.animationDelay = Math.min(180, (index % 8) * 28) + "ms";
    }

    const wrap = document.createElement("div");
    wrap.className = "app-icon-wrap";

    const packSrc = resolvePackIcon(app);
    if (packSrc) {
      const img = document.createElement("img");
      img.src = packSrc;
      img.alt = app.label;
      img.loading = "lazy";
      wrap.appendChild(img);
    } else if (isAndroid) {
      const img = document.createElement("img");
      img.alt = app.label;
      wrap.appendChild(img);
      // Async fetch real app icon via AndroidBridge
      setTimeout(() => {
        try {
          const uri = bridge.getAppIcon(app.packageName);
          if (uri) img.src = uri;
        } catch (_) {}
      }, 0);
    } else {
      const fb = document.createElement("div");
      fb.className = "app-icon-fallback";
      fb.textContent = (app.label || "?").slice(0, 1).toUpperCase();
      wrap.appendChild(fb);
    }

    const label = document.createElement("span");
    label.className = "app-label";
    label.textContent = app.label;

    btn.appendChild(wrap);
    btn.appendChild(label);

    // Tap to launch
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (isAndroid) {
        bridge.vibrate(14);
        bridge.launchApp(app.packageName);
      } else {
        alert("Membuka: " + app.label + " (" + app.packageName + ")");
      }
    });

    // Long press for app context menu
    let pressTimer = null;
    btn.addEventListener("touchstart", () => {
      pressTimer = setTimeout(() => {
        if (isAndroid) bridge.vibrate(25);
        openAppMenu(app, packSrc);
      }, 520);
    }, { passive: true });
    btn.addEventListener("touchend", () => clearTimeout(pressTimer), { passive: true });
    btn.addEventListener("touchmove", () => clearTimeout(pressTimer), { passive: true });
    btn.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      e.stopPropagation();
      openAppMenu(app, packSrc);
    });

    return btn;
  }

  function matchAppList(preferredTokens, pool, usedSet, maxCount) {
    const picked = [];
    for (const token of preferredTokens) {
      if (picked.length >= maxCount) break;
      const t = token.toLowerCase();
      const found = pool.find((a) =>
        !usedSet.has(a.packageName) &&
        (a.packageName.toLowerCase().includes(t) || a.label.toLowerCase().includes(t))
      );
      if (found) {
        usedSet.add(found.packageName);
        picked.push(found);
      }
    }
    // Fill remaining slots from pool
    for (const app of pool) {
      if (picked.length >= maxCount) break;
      if (!usedSet.has(app.packageName)) {
        usedSet.add(app.packageName);
        picked.push(app);
      }
    }
    return picked;
  }

  function updateClock() {
    const now = new Date();
    const h = config.clock?.format24h !== false ? now.getHours() : (now.getHours() % 12 || 12);
    const m = now.getMinutes();
    const s = now.getSeconds();
    const hh = String(h).padStart(2, "0");
    const mm = String(m).padStart(2, "0");
    const ss = String(s).padStart(2, "0");
    const timeEl = document.getElementById("clock-time");
    if (timeEl) {
      timeEl.textContent = config.clock?.showSeconds ? `${hh}:${mm}:${ss}` : `${hh}:${mm}`;
    }
    const dateEl = document.getElementById("clock-date");
    if (dateEl && config.clock?.showDate !== false) {
      const days = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
      const months = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
      dateEl.textContent = `${days[now.getDay()]}, ${now.getDate()} ${months[now.getMonth()]}`;
    }
  }

  function renderHomescreen(withBloom) {
    const track = document.getElementById("pager-track");
    const dockContainer = document.getElementById("dock-icons");
    const dots = document.getElementById("page-dots");
    track.innerHTML = "";
    dockContainer.innerHTML = "";
    dots.innerHTML = "";

    const used = new Set();
    const dockCount = config.dock?.count || 4;
    const page1Count = config.homePage1?.iconCount || 8;
    const gridCap = (config.gridCols || 4) * (config.gridRows || 6);

    // 1. Pick 4 Dock apps
    const dockApps = matchAppList(config.preferredDockApps || [], allApps, used, dockCount);
    dockApps.forEach((app, i) => {
      dockContainer.appendChild(createIconElement(app, i, withBloom));
    });

    // 2. Pick 8 apps for Page 1 (bottom 2 rows: 4 bottom + 4 above)
    const page1Apps = matchAppList(config.homePage1?.preferredApps || [], allApps, used, page1Count);

    // Build Page 1
    const page1 = document.createElement("div");
    page1.className = "home-page";
    page1.dataset.page = "0";

    // 4x2 Large Clock Widget at top of Page 1
    if (config.clock?.enabled !== false) {
      const clockGlassOn = getPref("clock_glass", config.clock?.showGlassCard !== false ? "true" : "false") === "true";
      const clock = document.createElement("div");
      clock.className = clockGlassOn ? "clock-widget glass-surface glass-native" : "clock-widget plain";
      clock.dataset.glassId = "clock-widget";
      clock.dataset.glassStyle = "PANEL";
      clock.innerHTML = `
        <div id="clock-time" class="clock-time">00:00</div>
        <div id="clock-date" class="clock-date">Senin, 1 Jan</div>
        <div id="clock-slot" class="clock-slot"></div>
      `;
      page1.appendChild(clock);
      clockSlotEl = clock.querySelector("#clock-slot");
    }

    // Place 8 icons explicitly in rows 5 and 6 (bottom 2 rows of 4x6 grid)
    page1Apps.forEach((app, idx) => {
      const el = createIconElement(app, idx, withBloom);
      const rowOffset = Math.floor(idx / 4); // 0 -> row 5, 1 -> row 6
      const col = (idx % 4) + 1;
      el.style.gridRow = String(5 + rowOffset);
      el.style.gridColumn = String(col);
      page1.appendChild(el);
    });

    track.appendChild(page1);

    // 3. Remaining apps go to Page 2, Page 3, ... in 4x6 grid
    const remaining = allApps.filter((a) => !used.has(a.packageName));
    for (let i = 0; i < remaining.length; i += gridCap) {
      const chunk = remaining.slice(i, i + gridCap);
      const pg = document.createElement("div");
      pg.className = "home-page";
      pg.dataset.page = String(track.children.length);
      chunk.forEach((app, idx) => {
        pg.appendChild(createIconElement(app, idx, false));
      });
      track.appendChild(pg);
    }

    totalPages = track.children.length;
    currentPage = Math.min(currentPage, totalPages - 1);

    // Page dots
    for (let i = 0; i < totalPages; i++) {
      const d = document.createElement("div");
      d.className = "dot" + (i === currentPage ? " active" : "");
      d.addEventListener("click", () => goToPage(i));
      dots.appendChild(d);
    }

    goToPage(currentPage, false);
    updateClock();
    scheduleGlassSync();
  }

  function goToPage(idx, animate = true) {
    currentPage = Math.max(0, Math.min(totalPages - 1, idx));
    const track = document.getElementById("pager-track");
    track.style.transition = animate ? `transform ${config.animations?.pageTransitionMs || 280}ms cubic-bezier(0.22, 1, 0.36, 1)` : "none";
    track.style.transform = `translate3d(-${currentPage * 100}%, 0, 0)`;

    document.querySelectorAll("#page-dots .dot").forEach((d, i) => {
      d.classList.toggle("active", i === currentPage);
    });
    setTimeout(scheduleGlassSync, 310);
  }

  // Sync exact screen coordinates of .glass-native elements to Kotlin AGSL shader layer
  function scheduleGlassSync() {
    clearTimeout(nativeSyncTimer);
    nativeSyncTimer = setTimeout(syncNativeGlassRects, 40);
  }

  function syncNativeGlassRects() {
    if (!isAndroid || !config.glass?.nativeAgslSync) return;
    const drawerOpen = document.getElementById("app-drawer").classList.contains("open");
    const rects = [];

    if (!drawerOpen) {
      document.querySelectorAll(".glass-native").forEach((el) => {
        const id = el.dataset.glassId;
        if (!id) return;
        const r = el.getBoundingClientRect();
        // Skip elements off-screen horizontally (e.g. clock when swiped to page 2)
        if (r.right <= 2 || r.left >= window.innerWidth - 2 || r.width < 4 || r.height < 4) return;
        const cs = getComputedStyle(el);
        const radius = parseFloat(cs.borderTopLeftRadius) || -1;
        rects.push({
          id,
          x: r.left,
          y: r.top,
          w: r.width,
          h: r.height,
          r: radius,
          style: el.dataset.glassStyle || "PANEL"
        });
      });
    }

    try {
      bridge.syncGlassRects(JSON.stringify(rects));
    } catch (_) {}
  }

  // App Drawer
  function renderDrawer(filter = "") {
    const grid = document.getElementById("drawer-grid");
    const webAction = document.getElementById("drawer-web-action");
    grid.innerHTML = "";
    const q = filter.trim().toLowerCase();
    const list = q
      ? allApps.filter((a) => a.label.toLowerCase().includes(q) || a.packageName.toLowerCase().includes(q))
      : allApps;

    if (q) {
      webAction.classList.remove("hidden");
      webAction.textContent = `🔍 Cari "${filter.trim()}" di web`;
      webAction.onclick = () => {
        if (isAndroid) bridge.openSearch(filter.trim());
        else window.open("https://www.google.com/search?q=" + encodeURIComponent(filter.trim()), "_blank");
      };
    } else {
      webAction.classList.add("hidden");
    }

    list.forEach((app, i) => {
      grid.appendChild(createIconElement(app, i, false));
    });
  }

  function openDrawer(focusSearch = false) {
    const drawer = document.getElementById("app-drawer");
    drawer.classList.add("open");
    drawer.setAttribute("aria-hidden", "false");
    renderDrawer(document.getElementById("drawer-search-input").value || "");
    syncNativeGlassRects();
    if (focusSearch) {
      setTimeout(() => document.getElementById("drawer-search-input").focus(), 180);
    }
  }

  function closeDrawer() {
    const drawer = document.getElementById("app-drawer");
    drawer.classList.remove("open");
    drawer.setAttribute("aria-hidden", "true");
    const input = document.getElementById("drawer-search-input");
    input.value = "";
    input.blur();
    scheduleGlassSync();
  }

  // Context Menu
  function openAppMenu(app, packSrc) {
    selectedApp = app;
    document.getElementById("app-menu-label").textContent = app.label;
    document.getElementById("app-menu-pkg").textContent = app.packageName;
    const iconEl = document.getElementById("app-menu-icon");
    if (packSrc) {
      iconEl.src = packSrc;
    } else if (isAndroid) {
      iconEl.src = bridge.getAppIcon(app.packageName) || "";
    }
    document.getElementById("app-menu-modal").classList.remove("hidden");
  }

  function closeAllModals() {
    document.getElementById("settings-modal").classList.add("hidden");
    document.getElementById("app-menu-modal").classList.add("hidden");
    scheduleGlassSync();
  }

  // Gestures: horizontal page swipe + swipe up for app drawer + long press empty space for settings
  function setupGestures() {
    const viewport = document.getElementById("pager-viewport");
    let startX = 0, startY = 0, moving = false, lpTimer = null;

    viewport.addEventListener("touchstart", (e) => {
      if (e.touches.length !== 1) return;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      moving = false;
      if (e.target.closest(".app-item") === null) {
        lpTimer = setTimeout(() => {
          if (!moving) {
            if (isAndroid) bridge.vibrate(25);
            document.getElementById("settings-modal").classList.remove("hidden");
          }
        }, 560);
      }
    }, { passive: true });

    viewport.addEventListener("touchmove", (e) => {
      if (e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - startX;
      const dy = e.touches[0].clientY - startY;
      if (Math.hypot(dx, dy) > 10) {
        moving = true;
        clearTimeout(lpTimer);
      }
    }, { passive: true });

    viewport.addEventListener("touchend", (e) => {
      clearTimeout(lpTimer);
      if (!e.changedTouches.length) return;
      const dx = e.changedTouches[0].clientX - startX;
      const dy = e.changedTouches[0].clientY - startY;
      if (Math.abs(dy) > 68 && Math.abs(dy) > Math.abs(dx)) {
        if (dy < 0) openDrawer(false);
      } else if (Math.abs(dx) > 52 && Math.abs(dx) > Math.abs(dy)) {
        if (dx < 0) goToPage(currentPage + 1);
        else goToPage(currentPage - 1);
      }
    }, { passive: true });

    // Swipe down inside drawer handle to close
    const drawerHandle = document.getElementById("drawer-close-handle");
    let dStartY = 0;
    drawerHandle.addEventListener("click", closeDrawer);
    drawerHandle.addEventListener("touchstart", (e) => { dStartY = e.touches[0].clientY; }, { passive: true });
    drawerHandle.addEventListener("touchend", (e) => {
      if (e.changedTouches[0].clientY - dStartY > 36) closeDrawer();
    }, { passive: true });
  }

  // Bind UI buttons
  function bindEvents() {
    document.getElementById("search-pill").addEventListener("click", () => openDrawer(true));
    document.getElementById("drawer-search-input").addEventListener("input", (e) => renderDrawer(e.target.value));
    document.getElementById("drawer-search-input").addEventListener("keydown", (e) => {
      if (e.key === "Enter" && e.target.value.trim()) {
        if (isAndroid) bridge.openSearch(e.target.value.trim());
      }
    });

    document.getElementById("drawer-settings-btn").addEventListener("click", () => {
      document.getElementById("settings-modal").classList.remove("hidden");
    });

    document.getElementById("settings-close-btn").addEventListener("click", closeAllModals);
    document.getElementById("settings-modal").addEventListener("click", (e) => {
      if (e.target.id === "settings-modal") closeAllModals();
    });
    document.getElementById("app-menu-modal").addEventListener("click", (e) => {
      if (e.target.id === "app-menu-modal") closeAllModals();
    });

    document.getElementById("btn-native-glass-dialog").addEventListener("click", () => {
      closeAllModals();
      if (isAndroid) bridge.openGlassSettings();
      else alert("Slider AGSL Liquid Glass aktif di perangkat Android 13+.");
    });

    document.getElementById("btn-toggle-labels").addEventListener("click", () => {
      const cur = getPref("show_labels", config.icon?.showLabels !== false ? "true" : "false") === "true";
      savePref("show_labels", !cur);
      applyVisualVars();
    });

    document.getElementById("btn-toggle-clock-glass").addEventListener("click", () => {
      const cur = getPref("clock_glass", config.clock?.showGlassCard !== false ? "true" : "false") === "true";
      savePref("clock_glass", !cur);
      applyVisualVars();
      renderHomescreen(false);
    });

    document.getElementById("btn-cycle-shape").addEventListener("click", () => {
      const presets = [60, 75, 100, 40, 20];
      const cur = Number(getPref("icon_shape", config.icon?.shapePercent ?? 60));
      const next = presets[(presets.indexOf(cur) + 1) % presets.length];
      savePref("icon_shape", next);
      applyVisualVars();
    });

    document.getElementById("btn-toggle-wallpaper").addEventListener("click", () => {
      const cur = getPref("use_system_wallpaper", "false") === "true";
      if (!isAndroid) {
        savePref("use_system_wallpaper", !cur);
        applyVisualVars();
        return;
      }
      if (!cur) {
        bridge.useSystemWallpaper();
        savePref("use_system_wallpaper", "true");
      } else {
        bridge.useBundledWallpaper();
        savePref("use_system_wallpaper", "false");
      }
      applyVisualVars();
      scheduleGlassSync();
    });

    document.getElementById("btn-sys-settings").addEventListener("click", () => {
      closeAllModals();
      if (isAndroid) bridge.openSystemSettings();
    });

    document.getElementById("btn-reset-layout").addEventListener("click", () => {
      savePref("show_labels", config.icon?.showLabels !== false ? "true" : "false");
      savePref("clock_glass", config.clock?.showGlassCard !== false ? "true" : "false");
      savePref("icon_shape", config.icon?.shapePercent ?? 60);
      applyVisualVars();
      renderHomescreen(true);
      closeAllModals();
    });

    document.getElementById("btn-app-launch").addEventListener("click", () => {
      if (selectedApp && isAndroid) bridge.launchApp(selectedApp.packageName);
      closeAllModals();
    });

    document.getElementById("btn-app-info").addEventListener("click", () => {
      if (selectedApp && isAndroid) bridge.openAppInfo(selectedApp.packageName);
      closeAllModals();
    });

    window.addEventListener("resize", scheduleGlassSync);
  }

  // Dynamic Plugin Loader (reads assets/www/plugins/index.json)
  async function loadPlugins() {
    const reg = await readAssetJson("www/plugins/index.json", { enabled: [] });
    if (!reg || !Array.isArray(reg.enabled)) return;
    for (const file of reg.enabled) {
      if (!file || typeof file !== "string") continue;
      const script = document.createElement("script");
      script.src = "plugins/" + file;
      script.defer = true;
      document.body.appendChild(script);
    }
  }

  // Global Hooks called from Kotlin MainActivity
  window.onNativeGlassConfigChanged = function () {
    scheduleGlassSync();
  };

  window.onLauncherResume = function () {
    updateClock();
    scheduleGlassSync();
  };

  window.onLauncherBack = function () {
    const settingsOpen = !document.getElementById("settings-modal").classList.contains("hidden");
    const menuOpen = !document.getElementById("app-menu-modal").classList.contains("hidden");
    const drawerOpen = document.getElementById("app-drawer").classList.contains("open");
    if (settingsOpen || menuOpen) {
      closeAllModals();
      return true;
    }
    if (drawerOpen) {
      closeDrawer();
      return true;
    }
    if (currentPage !== 0) {
      goToPage(0);
      return true;
    }
    return false;
  };

  // Bootstrap
  async function init() {
    config = await readAssetJson("www/config.json", DEFAULT_CONFIG);
    iconMap = await readAssetJson("icons/icon_map.json", { byPackage: {}, byKeyword: {} });

    if (isAndroid) {
      try {
        allApps = JSON.parse(bridge.getInstalledApps()) || [];
      } catch (_) {
        allApps = [];
      }
    } else {
      allApps = MOCK_APPS;
    }

    applyVisualVars();
    bindEvents();
    setupGestures();
    renderHomescreen(!!config.animations?.unlockBloom);

    setInterval(updateClock, 15000);

    // Expose clean API for AI-generated plugins
    window.LiquidOS = {
      ready: true,
      config,
      apps: allApps,
      bridge,
      pluginLayer: document.getElementById("plugin-layer"),
      get clockSlot() { return clockSlotEl; },
      openDrawer,
      closeDrawer,
      syncGlass: scheduleGlassSync,
      getStatus: getStatusInfo
    };
    document.dispatchEvent(new CustomEvent("liquidos:ready"));

    await loadPlugins();
    setTimeout(scheduleGlassSync, 150);
  }

  document.addEventListener("DOMContentLoaded", init);
})();
