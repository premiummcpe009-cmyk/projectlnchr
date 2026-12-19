/**
 * Contoh plugin ringan LiquidOS Launcher:
 * Menampilkan status baterai kecil di sudut kanan atas area widget jam.
 * Untuk menonaktifkan, hapus "greeting-badge.js" dari plugins/index.json.
 */
(function () {
  function initBadge() {
    if (!window.LiquidOS || !window.LiquidOS.clockSlot) return;
    if (document.getElementById("plugin-battery-badge")) return;

    const badge = document.createElement("div");
    badge.id = "plugin-battery-badge";
    badge.style.cssText = [
      "display:inline-flex",
      "align-items:center",
      "gap:6px",
      "padding:5px 12px",
      "margin-top:8px",
      "border-radius:999px",
      "font-size:12px",
      "font-weight:500",
      "letter-spacing:0.2px",
      "color:rgba(255,255,255,0.9)",
      "background:rgba(255,255,255,0.12)",
      "border:1px solid rgba(255,255,255,0.22)",
      "backdrop-filter:blur(12px)",
      "-webkit-backdrop-filter:blur(12px)"
    ].join(";");

    function update() {
      const s = window.LiquidOS.getStatus();
      if (s && typeof s.battery === "number" && s.battery >= 0) {
        badge.textContent = (s.charging ? "⚡ " : "🔋 ") + s.battery + "%";
        badge.style.display = "inline-flex";
      } else {
        badge.style.display = "none";
      }
    }

    window.LiquidOS.clockSlot.appendChild(badge);
    update();
    setInterval(update, 30000);
  }

  if (window.LiquidOS && window.LiquidOS.ready) {
    initBadge();
  } else {
    document.addEventListener("liquidos:ready", initBadge, { once: true });
  }
})();
