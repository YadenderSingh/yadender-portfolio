// Yadender Singh — Portfolio Controller (HUD, CRT Sync, Lab Drawer, Modals, Keyboard & WebGL Fallback)
import {
  PROFILE,
  EDUCATION,
  SKILLS,
  EXPERIENCE,
  PROJECTS,
  CERTIFICATIONS,
  ACHIEVEMENTS,
  CHANNELS,
  RBAC_ROLES,
  NLP_SAMPLE_QUERIES,
  RECSYS_TAGS,
  BIRD_TIPS,
  CAT_TIPS,
  DOG_BADGES
} from "./data.js";
import { evaluateRbac } from "./demos.js";
import { CrtScreen } from "./screen.js";
import { initMusicPlayer } from "./music.js";
import "./landing.js";
import { isWebGLAvailable, createPortfolioScene } from "./scene.js";

// DOM references
const sceneContainer = document.getElementById("scene-container");
const fallbackStage = document.getElementById("fallback-stage");
const fallbackCanvas = document.getElementById("fallback-crt-canvas");
const proofChipsEl = document.getElementById("proof-chips");
const channelButtonsEl = document.getElementById("channel-buttons");
const hoverTooltipEl = document.getElementById("hover-tooltip");
const toastContainerEl = document.getElementById("toast-container");

const labDrawer = document.getElementById("lab-drawer");
const modalBackdrop = document.getElementById("modal-backdrop");
const modalEyebrow = document.getElementById("modal-eyebrow");
const modalTitle = document.getElementById("modal-title");
const modalBody = document.getElementById("modal-body");

let sceneApi = null;
function zoomToCRT() {
  if (sceneApi && typeof sceneApi.zoomToScreen === "function") sceneApi.zoomToScreen();
}
function zoomOutCRT() {
  if (sceneApi && typeof sceneApi.zoomOut === "function") sceneApi.zoomOut();
}
let fallbackRaf = null;

function showToast(message, kind = "info") {
  const el = document.createElement("div");
  el.className = "toast";
  const prefix =
    kind === "bird"
      ? "🐦 "
      : kind === "cat"
      ? "🐱 "
      : kind === "dog"
      ? "🐶 "
      : kind === "ok"
      ? "✓ "
      : "";
  el.textContent = `${prefix}${message}`;
  toastContainerEl.appendChild(el);
  setTimeout(() => {
    el.style.transition = "opacity 0.25s ease, transform 0.25s ease";
    el.style.opacity = "0";
    el.style.transform = "translateY(-8px)";
    setTimeout(() => el.remove(), 260);
  }, 3400);
}

function openResume() {
  window.open(PROFILE.resumeUrl, "_blank", "noopener,noreferrer");
}

function downloadResume() {
  const a = document.createElement("a");
  a.href = PROFILE.resumeUrl;
  a.download = "Yadender_Singh_CV.pdf";
  document.body.appendChild(a);
  a.click();
  a.remove();
  showToast("Downloading Yadender_Singh_CV.pdf", "ok");
}

async function copyEmail() {
  try {
    await navigator.clipboard.writeText(PROFILE.email);
    showToast(`Copied email: ${PROFILE.email}`, "ok");
  } catch {
    const temp = document.createElement("input");
    temp.value = PROFILE.email;
    document.body.appendChild(temp);
    temp.select();
    document.execCommand("copy");
    temp.remove();
    showToast(`Copied email: ${PROFILE.email}`, "ok");
  }
}

// Create shared CRT screen renderer
const offscreenCanvas = document.createElement("canvas");
const crtScreen = new CrtScreen(offscreenCanvas, {
  onStateChange: () => {
    syncChannelButtons();
    syncLabDrawer();
  },
  onOpenModal: (section, focusId) => {
    openModal(section, focusId);
  },
  onOpenResume: openResume,
  onDownloadResume: downloadResume,
  onCopyEmail: copyEmail
});
window.__yadenderCrtScreen = crtScreen;
initMusicPlayer(crtScreen);
// YM_POINTER_FALLBACK: try both normal and inverted Y so CRT music buttons & rows always click
(function () {
  const _oc = crtScreen.handlePointerClick.bind(crtScreen);
  crtScreen.handlePointerClick = function (u, v) {
    try { _oc(u, v); } catch(e) {}
    try { _oc(u, 1 - v); } catch(e) {}
  };
  const _om = crtScreen.handlePointerMove.bind(crtScreen);
  crtScreen.handlePointerMove = function (u, v) {
    let res = null;
    try { res = _om(u, v); } catch(e) {}
    if (!res) { try { res = _om(u, 1 - v); } catch(e) {} }
    return res;
  };
})();
// YM_FIXED_POINTER_CLICK: try normal Y, fallback inverted Y for TV screen buttons
(function () {
  const _oc = crtScreen.handlePointerClick.bind(crtScreen);
  crtScreen.handlePointerClick = function (u, v) {
    return _oc(u, v) || _oc(u, 1 - v);
  };
  const _om = crtScreen.handlePointerMove.bind(crtScreen);
  crtScreen.handlePointerMove = function (u, v) {
    return _om(u, v) || _om(u, 1 - v);
  };
})();
(function () {
  const _origSetChannel = crtScreen.setChannel.bind(crtScreen);
  crtScreen.setChannel = function (id, opts) {
    const _bad = ['rbac','nlp','recsys','experience'];
    if (_bad.includes(String(id || '').toLowerCase())) id = 'projects'; // YADENDER_CHANNEL_REDIRECT
    const res = _origSetChannel(id, opts);
    if (String(id || "").toLowerCase() === "music" && window.__yadenderMusic) {
      if (window.__yadenderOpenXpApp) window.__yadenderOpenXpApp("music");
      const lcd = document.getElementById("yadender-music-lcd");
      if (lcd) lcd.classList.add("visible");
    }
    return res;
  };
})();


// Build proof chips
PROFILE.heroProofChips.forEach((chip) => {
  const span = document.createElement("span");
  span.className = "proof-chip";
  span.textContent = chip;
  proofChipsEl.appendChild(span);
});

// Build CRT remote channel strip
CHANNELS.forEach((ch, idx) => {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "ch-btn";
  btn.dataset.channel = ch.id;
  btn.title = `Switch to ${ch.label} (Key ${idx + 1})`;
  btn.textContent = ch.label;
  btn.addEventListener("click", () => {
    crtScreen.setChannel(ch.id);
    zoomToCRT();
    if (sceneApi) sceneApi.triggerDialSpin();
  });
  channelButtonsEl.appendChild(btn);
});

function syncChannelButtons() {
  const current = crtScreen.state.channel;
  channelButtonsEl.querySelectorAll(".ch-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.channel === current);
  });
}

// Interactive Lab Drawer setup
function switchLabTab(labId) {
  document.querySelectorAll(".lab-tab").forEach((t) => {
    t.classList.toggle("active", t.dataset.lab === labId);
  });
  ["nlp", "rbac", "recsys"].forEach((id) => {
    const panel = document.getElementById(`lab-panel-${id}`);
    panel.classList.toggle("hidden", id !== labId);
  });
  crtScreen.setChannel(labId);
    zoomToCRT();
}

function renderLabControlsOnce() {
  const nlpSamples = document.getElementById("nlp-sample-chips");
  NLP_SAMPLE_QUERIES.forEach((q) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "mini-chip";
    b.textContent = q;
    b.addEventListener("click", () => {
      document.getElementById("nlp-input").value = q;
      crtScreen.setChannel("nlp", { noStatic: true });
      crtScreen.setNlpQuery(q);
    });
    nlpSamples.appendChild(b);
  });

  document.getElementById("nlp-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const val = document.getElementById("nlp-input").value.trim();
    crtScreen.setChannel("nlp", { noStatic: true });
    crtScreen.setNlpQuery(val);
  });

  const rbacBtns = document.getElementById("rbac-role-buttons");
  RBAC_ROLES.forEach((role) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "mini-chip";
    b.dataset.role = role;
    b.textContent = role;
    b.addEventListener("click", () => {
      crtScreen.setChannel("rbac", { noStatic: true });
      crtScreen.setRbacRole(role);
    });
    rbacBtns.appendChild(b);
  });

  const recChips = document.getElementById("recsys-tag-chips");
  RECSYS_TAGS.forEach((tag) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "mini-chip";
    b.dataset.tag = tag;
    b.textContent = tag;
    b.addEventListener("click", () => {
      crtScreen.setChannel("recsys", { noStatic: true });
      crtScreen.toggleRecsysTag(tag);
    });
    recChips.appendChild(b);
  });

  document.querySelectorAll(".lab-tab").forEach((btn) => {
    btn.addEventListener("click", () => switchLabTab(btn.dataset.lab));
  });
}

function syncLabDrawer() {
  // NLP output
  const nlp = crtScreen.state.nlpResult;
  const nlpOut = document.getElementById("nlp-output-card");
  nlpOut.innerHTML = `
    <div class="lab-output-meta">INTENT: ${nlp.intent} · CONF: ${Math.round(nlp.confidence * 100)}% · FAQ BENCHMARK: 90%</div>
    <div><strong>Tokens:</strong> ${nlp.tokens.length ? nlp.tokens.join(", ") : "none"}</div>
    <div style="margin-top:4px">${nlp.response}</div>
  `;

  // RBAC output
  const rbac = evaluateRbac(crtScreen.state.rbacRole);
  document.querySelectorAll("#rbac-role-buttons .mini-chip").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.role === rbac.role);
  });
  const rbacList = document.getElementById("rbac-output-list");
  rbacList.innerHTML = rbac.rows
    .map(
      (r) => `
      <div class="rbac-row">
        <span>${r.action}</span>
        <span class="${r.allowed ? "badge-allow" : "badge-deny"}">${r.allowed ? "ALLOW" : "DENY"}</span>
      </div>
    `
    )
    .join("");

  // RecSys output
  const activeSet = new Set(crtScreen.state.recsysTags);
  document.querySelectorAll("#recsys-tag-chips .mini-chip").forEach((btn) => {
    btn.classList.toggle("active", activeSet.has(btn.dataset.tag));
  });
  const recList = document.getElementById("recsys-output-list");
  recList.innerHTML = crtScreen.state.recsysOutput.ranked
    .slice(0, 4)
    .map(
      (item, idx) => `
      <div class="rec-row">
        <span>#${idx + 1} ${item.title}</span>
        <span class="rec-score">${item.score.toFixed(2)}</span>
      </div>
    `
    )
    .join("");
}

function toggleLabDrawer() {
  // YADENDER_SAFE_LABDRAWER
  const _d = document.getElementById("lab-drawer"); if (!_d) return;

  const shouldOpen = typeof forceOpen === "boolean" ? forceOpen : labDrawer.classList.contains("hidden");
  labDrawer.classList.toggle("hidden", !shouldOpen);
  if (shouldOpen) syncLabDrawer();
}

// Modal content generator
function openModal(section, focusId = null) {
  let eyebrow = "PORTFOLIO";
  let title = "Yadender Singh";
  let html = "";

  if (section === "about") {
    eyebrow = "ABOUT ME";
    title = `${PROFILE.name} — ${PROFILE.role}`;
    crtScreen.setChannel("home");
    html = `
      <div class="modal-section">
        <h3>Professional Summary</h3>
        <p style="margin:0">${PROFILE.summary}</p>
        <div class="tag-row">
          ${PROFILE.heroProofChips.map((c) => `<span class="tag-pill">${c}</span>`).join("")}
        </div>
      </div>
      <div class="modal-section">
        <h3>Education — ${EDUCATION.institution}</h3>
        <p class="modal-sub">${EDUCATION.degree} · ${EDUCATION.period} · ${EDUCATION.location}</p>
        <div class="tag-row">
          ${EDUCATION.coursework.map((c) => `<span class="tag-pill">${c}</span>`).join("")}
        </div>
      </div>
      <div class="modal-section">
        <h3>Achievements & Leadership</h3>
        <ul class="modal-list">
          ${ACHIEVEMENTS.map((a) => `<li><strong>${a.badge}</strong> — ${a.title}: ${a.detail}</li>`).join("")}
        </ul>
      </div>
    `;
  } else if (section === "projects") {
    eyebrow = "ENGINEERING CASE STUDIES";
    title = "Featured Software Engineering Projects";
    const focusedIdx = focusId ? PROJECTS.findIndex((p) => p.id === focusId) : -1;
    crtScreen.setChannel("projects", focusedIdx >= 0 ? { projectIndex: focusedIdx } : {});
    html = PROJECTS.map(
      (p, idx) => `
      <div class="modal-section" style="${focusId === p.id ? "border-color:#c9f05e" : ""}">
        <h3>${idx + 1}. ${p.title}</h3>
        <p class="modal-sub">${p.date} · ${p.metrics.join(" · ")}</p>
        <p style="margin:0 0 8px">${p.summary}</p>
        <ul class="modal-list">
          ${p.highlights.map((h) => `<li>${h}</li>`).join("")}
        </ul>
        <div class="tag-row">
          ${p.stack.map((s) => `<span class="tag-pill">${s}</span>`).join("")}
        </div>
        <div style="margin-top:12px; display:flex; gap:8px; flex-wrap:wrap">
          <button type="button" class="btn-primary modal-launch-lab" data-lab="${p.demoChannel}">Launch ${p.demoChannel.toUpperCase()} Lab on CRT</button>
          <a href="${p.repoHint}" target="_blank" rel="noopener noreferrer" class="qa-chip">GitHub Profile ↗</a>
        </div>
      </div>
    `
    ).join("");
  } else if (section === "experience") {
    eyebrow = "EXPERIENCE & CREDENTIALS";
    title = "Work Experience, Education & Certifications";
    crtScreen.setChannel("experience");
    const exp = EXPERIENCE[0];
    html = `
      <div class="modal-section">
        <h3>${exp.company}</h3>
        <p class="modal-sub">${exp.role} · ${exp.period} · ${exp.location}</p>
        <ul class="modal-list">
          ${exp.highlights.map((h) => `<li>${h}</li>`).join("")}
        </ul>
      </div>
      <div class="modal-section">
        <h3>${EDUCATION.institution}</h3>
        <p class="modal-sub">${EDUCATION.degree} · ${EDUCATION.period} · ${EDUCATION.location}</p>
        <p style="margin:0"><strong>Relevant Coursework:</strong> ${EDUCATION.coursework.join(", ")}.</p>
      </div>
      <div class="modal-section">
        <h3>Certifications</h3>
        <ul class="modal-list">
          ${CERTIFICATIONS.map((c) => `<li><strong>${c.title}</strong> (${c.issuer}) — ${c.focus}</li>`).join("")}
        </ul>
      </div>
      <div class="modal-section">
        <h3>Achievements & Leadership</h3>
        <ul class="modal-list">
          ${ACHIEVEMENTS.map((a) => `<li><strong>${a.badge}:</strong> ${a.title} — ${a.detail}</li>`).join("")}
        </ul>
      </div>
    `;
  } else if (section === "skills") {
    eyebrow = "TECHNICAL CAPABILITIES";
    title = "Core Stack & Engineering Skills";
    html = `
      <div class="skill-grid">
        ${SKILLS.map(
          (g) => `
          <div class="modal-section" style="margin-bottom:0; border-top:3px solid ${g.accent}">
            <h3>${g.group}</h3>
            <div class="tag-row">
              ${g.items.map((item) => `<span class="tag-pill">${item}</span>`).join("")}
            </div>
          </div>
        `
        ).join("")}
      </div>
    `;
  } else if (section === "contact") {
    eyebrow = "GET IN TOUCH";
    title = "Let's Build Reliable Software Together";
    crtScreen.setChannel("resume");
    html = `
      <div class="modal-section">
        <p style="margin:0">Open to Software Engineering roles across backend, full-stack, data/SQL automation, Linux operations, and NLP/ML engineering.</p>
        <div class="contact-grid">
          <button type="button" class="contact-card" id="modal-copy-email">
            <span class="contact-label">Email (click to copy)</span>
            <strong>${PROFILE.email}</strong>
          </button>
          <a href="tel:${PROFILE.phone.replace(/[^+\d]/g, "")}" class="contact-card">
            <span class="contact-label">Phone</span>
            <strong>${PROFILE.phone}</strong>
          </a>
          <div class="contact-card" style="cursor:default">
            <span class="contact-label">Location</span>
            <strong>${PROFILE.location}</strong>
          </div>
          <a href="${PROFILE.github}" target="_blank" rel="noopener noreferrer" class="contact-card">
            <span class="contact-label">GitHub</span>
            <strong>github.com/YadenderSingh ↗</strong>
          </a>
          <a href="${PROFILE.linkedin}" target="_blank" rel="noopener noreferrer" class="contact-card">
            <span class="contact-label">LinkedIn</span>
            <strong>linkedin.com/in/ ↗</strong>
          </a>
          <a href="${PROFILE.resumeUrl}" target="_blank" rel="noopener noreferrer" class="contact-card">
            <span class="contact-label">Resume PDF</span>
            <strong>Open Yadender_Singh_CV.pdf ↗</strong>
          </a>
        </div>
        <div style="margin-top:14px; display:flex; gap:10px; flex-wrap:wrap">
          <a href="${PROFILE.resumeUrl}" download="Yadender_Singh_CV.pdf" class="btn-primary" style="text-decoration:none">Download CV</a>
          <button type="button" class="qa-chip" id="modal-open-labs">Try Interactive RBAC / NLP / RecSys Labs</button>
        </div>
      </div>
    `;
  }

  modalEyebrow.textContent = eyebrow;
  modalTitle.textContent = title;
  modalBody.innerHTML = html;
  modalBackdrop.classList.remove("hidden");

  modalBody.querySelectorAll(".modal-launch-lab").forEach((btn) => {
    btn.addEventListener("click", () => {
      const lab = btn.dataset.lab;
      closeModal();
      switchLabTab(lab);
      toggleLabDrawer(true);
    });
  });

  const modalCopyBtn = document.getElementById("modal-copy-email");
  if (modalCopyBtn) modalCopyBtn.addEventListener("click", copyEmail);

  const modalLabsBtn = document.getElementById("modal-open-labs");
  if (modalLabsBtn) {
    modalLabsBtn.addEventListener("click", () => {
      closeModal();
      toggleLabDrawer(true);
    });
  }
}

function closeModal() {
  modalBackdrop.classList.add("hidden");
}

// Wire HUD events
document.getElementById("btn-copy-email").addEventListener("click", copyEmail);
document.getElementById("btn-power").addEventListener("click", () => {
  const on = crtScreen.togglePower();
  if (sceneApi) sceneApi.triggerRedPress();
  showToast(on ? "CRT Monitor Powered ON" : "CRT Monitor Powered OFF (Standby)");
});
const _btnLabDrawer = document.getElementById("btn-lab-drawer"); if (_btnLabDrawer) _btnLabDrawer.addEventListener("click", () => toggleLabDrawer());
const _closeLabDrawer = document.getElementById("close-lab-drawer"); if (_closeLabDrawer) _closeLabDrawer.addEventListener("click", () => toggleLabDrawer(false));
document.getElementById("btn-reset-cam").addEventListener("click", () => {
  if (sceneApi && typeof sceneApi.zoomOut === "function") sceneApi.zoomOut();
  else if (sceneApi) sceneApi.resetCamera();
  showToast("Camera reset to hill overview");
});
document.getElementById("modal-close").addEventListener("click", closeModal);
modalBackdrop.addEventListener("click", (e) => {
  if (e.target === modalBackdrop) closeModal();
});

document.querySelectorAll(".dock-link").forEach((btn) => {
  btn.addEventListener("click", () => openModal(btn.dataset.section));
});

// Keyboard shortcuts
window.addEventListener("keydown", (e) => {
  const tag = (e.target && e.target.tagName) || "";
  if (tag === "INPUT" || tag === "TEXTAREA") return;

  if (e.key === "Escape") {
    closeModal();
    toggleLabDrawer(false);
    zoomOutCRT();
    return;
  }
  const num = Number(e.key);
  if (num >= 1 && num <= CHANNELS.length) {
    crtScreen.setChannel(CHANNELS[num - 1].id);
    if (sceneApi) sceneApi.triggerDialSpin();
    return;
  }
  if (e.key.toLowerCase() === "m") {
    if (window.__yadenderMusic) window.__yadenderMusic.toggle();
    return;
  }
  if (e.key.toLowerCase() === "p") {
    crtScreen.togglePower();
    if (sceneApi) sceneApi.triggerRedPress();
  } else if (e.key.toLowerCase() === "l") {
    toggleLabDrawer();
  } else if (e.key.toLowerCase() === "r") {
    if (sceneApi) sceneApi.resetCamera();
  }
});

// 2D Interactive Studio Fallback
function activateFallback() {
  sceneContainer.classList.add("hidden");
  fallbackStage.classList.remove("hidden");
  const bgType = document.getElementById("bg-type-layer");
  if (bgType) bgType.classList.remove("hidden");

  const fbCtx = fallbackCanvas.getContext("2d");
  const fbDismiss = document.getElementById("fallback-dismiss");
  if (fbDismiss) {
    fbDismiss.addEventListener("click", () => {
      fbDismiss.closest(".fallback-banner").classList.add("hidden");
    });
  }

  document.getElementById("fb-power-btn").addEventListener("click", () => {
    const on = crtScreen.togglePower();
    showToast(on ? "CRT Powered ON" : "CRT Standby");
  });
  document.getElementById("fb-dial-btn").addEventListener("click", () => {
    const ch = crtScreen.cycleChannel(1);
    showToast(`Switched to ${ch.code} · ${ch.label}`);
  });

  let bIdx = 0;
  let cIdx = 0;
  let dIdx = 0;
  document.querySelectorAll(".fb-critter-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      const type = chip.dataset.critter;
      if (type === "bird") showToast(BIRD_TIPS[bIdx++ % BIRD_TIPS.length], "bird");
      if (type === "cat") showToast(CAT_TIPS[cIdx++ % CAT_TIPS.length], "cat");
      if (type === "dog") showToast(DOG_BADGES[dIdx++ % DOG_BADGES.length], "dog");
    });
  });

  fallbackCanvas.addEventListener("click", (e) => {
    const rect = fallbackCanvas.getBoundingClientRect();
    const u = (e.clientX - rect.left) / rect.width;
    const v = (e.clientY - rect.top) / rect.height;
    crtScreen.handlePointerClick(u, v);
  });

  fallbackCanvas.addEventListener("pointermove", (e) => {
    const rect = fallbackCanvas.getBoundingClientRect();
    const u = (e.clientX - rect.left) / rect.width;
    const v = (e.clientY - rect.top) / rect.height;
    const hit = crtScreen.handlePointerMove(u, v);
    fallbackCanvas.style.cursor = hit ? "pointer" : "default";
  });

  let last = performance.now();
  function tickFallback(now) {
    if (!document.hidden) {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      if (crtScreen.renderFrame(dt)) {
        fbCtx.clearRect(0, 0, 1024, 768);
        fbCtx.drawImage(crtScreen.canvas, 0, 0);
      }
    }
    fallbackRaf = requestAnimationFrame(tickFallback);
  }
  fbCtx.drawImage(crtScreen.canvas, 0, 0);
  fallbackRaf = requestAnimationFrame(tickFallback);
}

// Initialize app
renderLabControlsOnce();
syncChannelButtons();
syncLabDrawer();

async function boot() {
  if (!isWebGLAvailable()) {
    activateFallback();
    return;
  }

  try {
    sceneApi = await createPortfolioScene({
      container: sceneContainer,
      crtScreen,
      onToast: showToast,
      onHoverChange: (label, x, y) => {
        if (!label) {
          hoverTooltipEl.classList.add("hidden");
          return;
        }
        hoverTooltipEl.textContent = label;
        hoverTooltipEl.style.left = `${x}px`;
        hoverTooltipEl.style.top = `${y}px`;
        hoverTooltipEl.classList.remove("hidden");
      },
      onSelectChannel: (chId, toastMsg) => {
        crtScreen.setChannel(chId);
        if (toastMsg) showToast(toastMsg, "ok");
      },
      onPowerToggle: () => {
        const on = crtScreen.togglePower();
        showToast(on ? "CRT Monitor Powered ON" : "CRT Monitor Powered OFF (Standby)");
      },
      onCycleChannel: (step) => {
        const next = crtScreen.cycleChannel(step);
        showToast(`Switched to ${next.code} // ${next.label}`);
      }
    });
  } catch (err) {
    console.warn("WebGL scene initialization failed; activating 2D fallback:", err);
    activateFallback();
  }
}

boot();

window.addEventListener("beforeunload", () => {
  if (sceneApi) sceneApi.dispose();
  if (fallbackRaf) cancelAnimationFrame(fallbackRaf);
});


// Yadender music/TV globals
window.__yadenderZoomToCRT = () => {
  try {
    if (typeof zoomToCRT === "function") zoomToCRT();
    else if (sceneApi && typeof sceneApi.zoomToScreen === "function") sceneApi.zoomToScreen();
  } catch (e) {}
};
window.__yadenderToast = (msg) => {
  try {
    if (typeof showToast === "function") showToast(msg);
  } catch (e) {}
};

window.__yadenderPlayMusic = () => {
  if (window.__yadenderMusic) {
    window.__yadenderMusic.play();
    const lcd = document.getElementById("yadender-music-lcd");
    if (lcd) lcd.classList.add("visible");
  }
};

window.__yadenderZoomOut = () => { try { if (typeof zoomOutCRT === "function") zoomOutCRT(); else if (sceneApi && sceneApi.zoomOut) sceneApi.zoomOut(); } catch(e){} };


// YADENDER_HUD_CLEANUP_V2 — safe runtime HUD cleanup (keeps 3D scene intact)
(function () {
  function cleanupHud() {
    // 1. Trim role/subtitle line to just "Software Engineer"
    document.querySelectorAll("div, span, p, h1, h2, h3").forEach((el) => {
      if (el.closest("#yadender-landing-v2") || el.closest("#crt-xp-overlay") || el.closest(".bottom-dock")) return;
      const t = (el.textContent || "").trim();
      if (el.children.length === 0 && (/^Software Engineer\s*[·•|/-]\s*Java/i.test(t) || /Java\s*·\s*Python\s*·\s*SQL\s*·\s*Linux/i.test(t))) {
        el.textContent = "Software Engineer";
      }
    });

    // 2. Keep only B.E. CSE 2025 chip; remove the other 4
    const keepPat = /B\.E\.\s*CSE\s*2025/i;
    const removePat = /^(90%\s*NLP\s*Accuracy|300\+\s*RBAC\s*Records|IJSRET\s*Published|Top\s*10\s*Finalist)$/i;
    let kept = null;
    document.querySelectorAll("span, div, li, p, button").forEach((el) => {
      if (el.closest("#yadender-landing-v2") || el.closest("#crt-xp-overlay") || el.closest(".bottom-dock")) return;
      const t = (el.textContent || "").trim();
      if (el.children.length === 0 && removePat.test(t)) {
        el.style.setProperty("display", "none", "important");
        el.remove();
      } else if (el.children.length === 0 && keepPat.test(t)) {
        kept = el;
      }
    });

    // 3. Ensure B.E. CSE 2025 chip exists and is visible
    if (kept) {
      kept.classList.add("keep-be-chip");
      kept.style.setProperty("display", "inline-flex", "important");
      kept.style.setProperty("visibility", "visible", "important");
      kept.style.setProperty("opacity", "1", "important");
    } else {
      const nameEl = Array.from(document.querySelectorAll("div, span, h1, h2")).find((el) => (el.textContent || "").trim() === "YADENDER SINGH");
      const box = nameEl ? nameEl.parentElement : null;
      if (box && !box.querySelector(".keep-be-chip")) {
        const chip = document.createElement("span");
        chip.className = "keep-be-chip";
        chip.textContent = "B.E. CSE 2025";
        box.appendChild(chip);
      }
    }
  }
  cleanupHud();
  setTimeout(cleanupHud, 250);
  setTimeout(cleanupHud, 900);
  setTimeout(cleanupHud, 1800);
})();

// YADENDER_ENSURE_ROLE_LINE — make sure "Software Engineer" shows under YADENDER SINGH cleanly
(function () {
  function ensureRoleLine() {
    const skip = (el) => el.closest("#yadender-landing-v2") || el.closest("#crt-xp-overlay") || el.closest(".bottom-dock") || el.closest("#yadender-music-lcd");

    // Find the name element "YADENDER SINGH" in the top-left HUD
    const all = Array.from(document.querySelectorAll("div, span, h1, h2, h3, p"));
    const nameEl = all.find((el) => {
      if (skip(el)) return false;
      const t = (el.textContent || "").trim();
      return /^YADENDER\s+SINGH$/i.test(t);
    });
    if (!nameEl) return;

    const hud = nameEl.parentElement;
    if (!hud) return;

    // Check if a visible "Software Engineer" role element already exists in the HUD
    const existing = Array.from(hud.querySelectorAll("div, span, p")).find((el) => {
      if (el === nameEl) return false;
      const t = (el.textContent || "").trim();
      return /^Software Engineer$/i.test(t) || /^Software Engineer\b/i.test(t) && t.length < 40;
    });

    if (existing) {
      existing.classList.add("hud-role");
      existing.style.setProperty("display", "block", "important");
      existing.style.setProperty("visibility", "visible", "important");
      existing.style.setProperty("opacity", "1", "important");
      existing.style.setProperty("font-size", "13px", "important");
      existing.style.setProperty("font-weight", "700", "important");
      existing.style.setProperty("color", "#dbeafe", "important");
    } else {
      const role = document.createElement("div");
      role.className = "hud-role";
      role.textContent = "Software Engineer";
      role.style.cssText = "display:block !important;visibility:visible !important;opacity:1 !important;font-size:13px !important;font-weight:700 !important;color:#dbeafe !important;line-height:1.3 !important;margin-top:2px !important;";
      nameEl.insertAdjacentElement("afterend", role);
    }

    // Remove empty gap elements inside HUD
    Array.from(hud.children).forEach((ch) => {
      if (ch === nameEl) return;
      const t = (ch.textContent || "").trim();
      if (!t && ch.children.length === 0) {
        ch.style.setProperty("display", "none", "important");
      }
    });
  }

  ensureRoleLine();
  setTimeout(ensureRoleLine, 200);
  setTimeout(ensureRoleLine, 600);
  setTimeout(ensureRoleLine, 1200);
})();
