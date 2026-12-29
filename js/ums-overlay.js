
(function () {
  function injectCSS() {
    if (document.getElementById("crt-ums-style")) return;
    const s = document.createElement("style");
    s.id = "crt-ums-style";
    s.textContent = `
      #crt-ums-overlay { position: fixed; inset: 0; z-index: 150; display: none; align-items: center; justify-content: center; background: rgba(4,10,24,.8); backdrop-filter: blur(6px); }
      #crt-ums-overlay.visible { display: flex; }
      .crt-ums-frame { position: relative; width: min(1180px, 95vw); height: min(780px, 88vh); border-radius: 24px; border: 12px solid #d9d4c5; background: #071b16; box-shadow: 0 0 0 6px #173454, 0 28px 80px rgba(0,0,0,.8); overflow: hidden; }
      .crt-ums-frame iframe { width: 100%; height: 100%; border: 0; background: #f4efe4; }
      .crt-ums-close { position: absolute; top: 12px; right: 14px; z-index: 5; background: #7a1f1f; color: #fff; border: 1px solid #ff9a9a; border-radius: 8px; padding: 7px 12px; font: 800 12px ui-monospace, monospace; cursor: pointer; }
      .crt-ums-close:hover { background: #a52828; }
      .crt-ums-scanlines { position: absolute; inset: 0; pointer-events: none; background: repeating-linear-gradient(to bottom, rgba(0,0,0,.08) 0px, rgba(0,0,0,.08) 1px, transparent 2px, transparent 4px); opacity: .25; }
      #btn-ums-dock { background: #1f4ed8; color: #fff; border: 1px solid #fff; border-radius: 8px; padding: 6px 10px; font: 800 11px ui-monospace, monospace; cursor: pointer; }
    `;
    document.head.appendChild(s);
  }

  function mount() {
    if (document.getElementById("crt-ums-overlay")) return;
    injectCSS();
    const w = document.createElement("div");
    w.id = "crt-ums-overlay";
    w.innerHTML = `
      <div class="crt-ums-frame">
        <button class="crt-ums-close" id="crt-ums-close">✕ CLOSE UMS PORTAL</button>
        <iframe id="crt-ums-iframe" src="about:blank" title="University Management System & Master Data Portal"></iframe>
        <div class="crt-ums-scanlines"></div>
      </div>`;
    document.body.appendChild(w);

    const iframe = w.querySelector("#crt-ums-iframe");
    const closeBtn = w.querySelector("#crt-ums-close");

    window.__yadenderOpenUmsProject = function () {
      document.body.classList.add("ums-crt-open");
      w.classList.add("visible");
      iframe.src = window.__yadenderUmsBase || (window.location.origin + "/ums/");
      if (window.__yadenderZoomToCRT) window.__yadenderZoomToCRT();
      const xp = document.getElementById("crt-xp-overlay");
      if (xp) xp.classList.remove("visible");
    };

    closeBtn.addEventListener("click", () => {
      w.classList.remove("visible");
      document.body.classList.remove("ums-crt-open");
      if (window.__yadenderZoomOut) window.__yadenderZoomOut();
    });

    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") w.classList.remove("visible");
    });

    // Add UMS PORTAL button to bottom dock if present
    const dock = document.querySelector(".bottom-dock");
    if (dock && !document.getElementById("btn-ums-dock")) {
      const b = document.createElement("button");
      b.id = "btn-ums-dock";
      b.textContent = "UMS PORTAL";
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        window.__yadenderOpenUmsProject();
      });
      dock.appendChild(b);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mount);
  } else {
    mount();
  }
})();
