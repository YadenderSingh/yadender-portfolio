// Yadender CRT XP Desktop Overlay (embeds the real yadender-xp computer screen on port 7500)
(function () {
  let xpRunning = true;

  function detectXpServer(cb) {
    const urls = ["http://127.0.0.1:7500/", "http://127.0.0.1:8081/"];
    let idx = 0;
    function tryNext() {
      if (idx >= urls.length) { cb(null); return; }
      const url = urls[idx++];
      const img = new Image();
      let done = false;
      const t = setTimeout(() => { if (!done) { done = true; tryNext(); } }, 800);
      img.onload = () => { if (!done) { done = true; clearTimeout(t); cb(url); } };
      img.onerror = () => { if (!done) { done = true; clearTimeout(t); tryNext(); } };
      img.src = url + "favicon.ico?_=" + Date.now();
    }
    tryNext();
  }

  function mountOverlay() {
    if (document.getElementById("crt-xp-overlay")) return;
    const wrap = document.createElement("div");
    wrap.id = "crt-xp-overlay";
    wrap.innerHTML = `
      <div class="crt-xp-frame">
        <button class="crt-xp-close" id="crt-xp-close">✕ CLOSE XP SCREEN</button>
        <iframe id="crt-xp-iframe" src="about:blank" title="Yadender XP Computer Screen"></iframe>
        <div class="crt-xp-scanlines"></div>
      </div>
    `;
    document.body.appendChild(wrap);

    const iframe = wrap.querySelector("#crt-xp-iframe");
    const closeBtn = wrap.querySelector("#crt-xp-close");

    function openXp(appId) {
      const id = String(appId || "home").toLowerCase();
      document.body.classList.add("xp-crt-open");
      wrap.classList.add("visible");
      try { if (window.__yadenderZoomToCRT) window.__yadenderZoomToCRT(); } catch (e) {}
      try { if (window.__yadenderMusic && window.__yadenderMusic.stop) window.__yadenderMusic.stop(); } catch (e) {}

      const base = window.__yadenderXpBase || "http://127.0.0.1:7500/";
      const query = "?desktop" + (id && id !== "home" && id !== "desktop" ? "&open=" + encodeURIComponent(id) : "");
      const target = base + query;
      if (iframe.dataset.loadedBase !== base) {
        iframe.dataset.loadedBase = base;
        iframe.src = target;
      } else {
        // reload with new open app param
        iframe.src = target;
      }
    }

    window.__yadenderOpenXpApp = openXp;

    closeBtn.addEventListener("click", () => {
      wrap.classList.remove("visible");
      document.body.classList.remove("xp-crt-open");
      try { if (window.__yadenderZoomOut) window.__yadenderZoomOut(); } catch (e) {}
    });

    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && wrap.classList.contains("visible")) {
        wrap.classList.remove("visible");
        document.body.classList.remove("xp-crt-open");
      }
    });

    // Capture-phase intercept on dock links so old modal doesn't open; opens XP overlay instead
    document.addEventListener("click", (e) => {
      const btn = e.target.closest(".dock-link");
      if (!btn) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const sec = (btn.getAttribute("data-section") || "home").toLowerCase();
      document.querySelectorAll(".dock-link").forEach((b) => b.classList.toggle("active", b === btn));
      openXp(sec);
    }, true);

    // Double-click on 3D canvas opens XP Desktop overlay
    const sceneContainer = document.getElementById("scene-container");
    if (sceneContainer) {
      sceneContainer.addEventListener("dblclick", () => openXp("home"));
    }

    const fbBtn = document.getElementById("btn-xp-fallback");
    if (fbBtn) {
      fbBtn.addEventListener("click", () => {
        fbBtn.style.display = "none";
        openXp("home");
      });
    }

    // Detect which local XP server is alive
    detectXpServer((base) => {
      if (base) {
        window.__yadenderXpBase = base;
        xpRunning = true;
      } else {
        xpRunning = false;
        const note = document.createElement("div");
        note.id = "xp-server-note";
        note.style.cssText = "position:fixed;left:16px;bottom:82px;z-index:150;background:#3b1d1d;color:#ffd0d0;border:1px solid #ff8a8a;padding:8px 12px;border-radius:8px;font:700 12px ui-monospace,monospace;display:none;";
        note.textContent = "Start yadender-xp on port 7500 or 8081 to load full XP computer screen apps.";
        document.body.appendChild(note);
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountOverlay);
  } else {
    mountOverlay();
  }
})();
